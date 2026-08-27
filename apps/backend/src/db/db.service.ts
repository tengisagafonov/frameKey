import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  UserApiKeys,
  BillingAccount,
  BrandKit,
  BrochureDoc,
  CopyAsset,
  ExportJob,
  FlowGraph,
  GenerationJob,
  Photo,
  Project,
  SocialAsset,
} from "../shared";
import { buildSeed } from "../domain/seed";
import { RequestContext } from "./request-context";
import {
  brandKitToRow,
  brochureToRow,
  collectIds,
  copyToRow,
  exportToRow,
  flowToRow,
  jobToRow,
  photoToRow,
  projectToRow,
  rowToBrandKit,
  rowToBrochure,
  rowToCopy,
  rowToExport,
  rowToFlow,
  rowToJob,
  rowToPhoto,
  rowToProject,
  rowToSocial,
  socialToRow,
  type TableIds,
} from "./state-mapper";
import {
  restAvailable,
  restDelete,
  restSelect,
  restUpsert,
} from "./supabase-rest";

export interface DbState {
  projects: Project[];
  photos: Photo[];
  copyAssets: CopyAsset[];
  socialAssets: SocialAsset[];
  brochures: BrochureDoc[];
  exports: ExportJob[];
  jobs: GenerationJob[];
  flows: FlowGraph[];
  brandKit: BrandKit;
  accounts: BillingAccount[];
  userKeys: UserApiKeys[];
}

const SAVE_DEBOUNCE_MS = 300;
const RETRY_MS = 5_000;

/**
 * Backfills fields added to the photo model after a db.json was written, so
 * an existing dev database keeps loading across schema growth.
 */
function normalize(state: DbState): DbState {
  return {
    ...state,
    flows: state.flows ?? [],
    photos: (state.photos ?? []).map((p, i) => ({
      ...p,
      name: p.name ?? p.originalUrl?.split("/").pop() ?? `photo-${i + 1}`,
      favorite: p.favorite ?? false,
      hidden: p.hidden ?? false,
      sortOrder: p.sortOrder ?? i,
      status: p.status ?? ("ready" as const),
    })),
  };
}

/**
 * The demo seed uses fixed ids; every user gets their own namespaced copy so
 * two accounts loading the demo never collide on primary keys or share tokens.
 */
function namespaceSeed(s: DbState, ns: string): DbState {
  const m = (id: string) => `${id}-${ns}`;
  return {
    brandKit: { ...s.brandKit, id: m(s.brandKit.id) },
    projects: s.projects.map((p) => ({
      ...p,
      id: m(p.id),
      settings: { ...p.settings, brandKitId: m(p.settings.brandKitId) },
    })),
    photos: s.photos.map((p) => ({
      ...p,
      id: m(p.id),
      projectId: m(p.projectId),
    })),
    copyAssets: s.copyAssets.map((c) => ({
      ...c,
      id: m(c.id),
      projectId: m(c.projectId),
    })),
    socialAssets: s.socialAssets.map((a) => ({
      ...a,
      id: m(a.id),
      projectId: m(a.projectId),
      photoId: a.photoId ? m(a.photoId) : undefined,
      slides: a.slides?.map((sl) => ({ ...sl, photoId: m(sl.photoId) })),
    })),
    brochures: s.brochures.map((b) => ({
      ...b,
      projectId: m(b.projectId),
      pages: b.pages.map((pg) => ({
        ...pg,
        photoIds: pg.photoIds.map(m),
      })),
    })),
    exports: s.exports.map((e) => ({
      ...e,
      id: m(e.id),
      projectId: m(e.projectId),
      shareToken: m(e.shareToken),
    })),
    jobs: s.jobs.map((j) => ({ ...j, id: m(j.id), projectId: m(j.projectId) })),
    flows: s.flows.map((f) => ({ ...f, id: m(f.id) })),
    // Billing accounts are keyed by userId already; no namespacing needed.
    accounts: s.accounts,
    userKeys: s.userKeys,
  };
}

function blankState(ns: string): DbState {
  return {
    projects: [],
    photos: [],
    copyAssets: [],
    socialAssets: [],
    brochures: [],
    exports: [],
    jobs: [],
    flows: [],
    accounts: [],
    userKeys: [],
    brandKit: {
      id: `bk-${ns}`,
      companyName: "",
      logoText: "",
      primaryColor: "#20211F",
      secondaryColor: "#D9F45B",
      fontPreference: "",
      website: "",
      phone: "",
      email: "",
      agentName: "",
      agentInitials: "",
      legalDisclaimer: "",
    },
  };
}

interface UserEntry {
  state: DbState;
  /** Rows known to exist in Postgres, per table — the delete diff base. */
  savedIds: TableIds;
  /** Latest verified JWT; debounced saves run with it. */
  token: string;
  timer?: NodeJS.Timeout;
  saving: boolean;
  dirty: boolean;
}

/**
 * The application state, per user, persisted to Supabase Postgres through
 * PostgREST with the caller's own JWT (RLS scopes every row). Controllers
 * keep the same synchronous `state`/`mutate` API: the state middleware loads
 * the caller's snapshot before the handler runs and opens a request context.
 *
 * Without Supabase configuration — or outside a request (tests, tooling) —
 * the service falls back to the original single-state db.json file mode.
 */
@Injectable()
export class DbService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DbService.name);
  private current!: DbState;
  private saveTimer?: NodeJS.Timeout;
  private idCounter = 0;
  private readonly dataDir: string;
  private readonly users = new Map<string, UserEntry>();

  constructor(dataDir: string = join(process.cwd(), "data")) {
    this.dataDir = dataDir;
  }

  private get dbFile(): string {
    return join(this.dataDir, "db.json");
  }

  get uploadsDir(): string {
    return join(this.dataDir, "uploads");
  }

  usersEnabled(): boolean {
    return restAvailable();
  }

  async onModuleInit(): Promise<void> {
    await this.init();
  }

  async init(): Promise<void> {
    await mkdir(this.uploadsDir, { recursive: true });
    try {
      const raw = await readFile(this.dbFile, "utf8");
      const parsed = JSON.parse(raw) as DbState;
      this.current = normalize({
        ...parsed,
        accounts: (parsed.accounts ?? []).map((a) => ({
          ...a,
          purchases: a.purchases ?? [],
        })),
        userKeys: parsed.userKeys ?? [],
      });
    } catch {
      this.current = this.seed();
      await this.flushFile();
    }
  }

  private seed(): DbState {
    const s = buildSeed();
    return {
      projects: s.projects,
      photos: s.photos,
      copyAssets: s.copyAssets,
      socialAssets: s.socialAssets,
      brochures: s.brochures,
      exports: s.exports,
      jobs: s.jobs,
      flows: [],
      brandKit: s.brandKit,
      accounts: [],
      userKeys: [],
    };
  }

  /* ------------------------------------------------------------------ */
  /* Per-user snapshots                                                  */
  /* ------------------------------------------------------------------ */

  /** Loads the user's rows into memory once; later requests reuse the cache. */
  async ensureUser(userId: string, token: string): Promise<void> {
    const cached = this.users.get(userId);
    if (cached) {
      cached.token = token;
      return;
    }
    try {
      await this.loadUser(userId, token);
    } catch (error) {
      // A cold-start burst of eight parallel selects occasionally drops one;
      // a single retry beats bouncing the whole request with a 503.
      this.logger.warn(
        `load ${userId} failed once, retrying: ${(error as Error).message}`,
      );
      await this.loadUser(userId, token);
    }
  }

  private async loadUser(userId: string, token: string): Promise<void> {
    const [projects, photos, copyAssets, socialAssets, brochures, exports_, jobs, kits, flows] =
      await Promise.all([
        restSelect<Record<string, unknown>>(token, "projects"),
        restSelect<Record<string, unknown>>(token, "photos"),
        restSelect<Record<string, unknown>>(token, "copy_assets"),
        restSelect<Record<string, unknown>>(token, "social_assets"),
        restSelect<Record<string, unknown>>(token, "brochures"),
        restSelect<Record<string, unknown>>(token, "export_jobs"),
        restSelect<Record<string, unknown>>(token, "generation_jobs"),
        restSelect<Record<string, unknown>>(token, "brand_kits"),
        restSelect<Record<string, unknown>>(token, "flows"),
      ]);

    const ns = userId.slice(0, 8);
    const state: DbState = {
      projects: projects.map(rowToProject),
      photos: photos.map(rowToPhoto),
      copyAssets: copyAssets.map(rowToCopy),
      socialAssets: socialAssets.map(rowToSocial),
      brochures: brochures.map(rowToBrochure),
      exports: exports_.map(rowToExport),
      jobs: jobs.map(rowToJob),
      flows: flows.map(rowToFlow),
      brandKit: kits.length > 0 ? rowToBrandKit(kits[0]) : blankState(ns).brandKit,
      // Billing accounts live in the process-global file store (globalState),
      // not in per-user Supabase rows — see BillingService.
      accounts: [],
      userKeys: [],
    };

    this.users.set(userId, {
      state: normalize(state),
      savedIds: collectIds(state),
      token,
      saving: false,
      dirty: false,
    });
  }

  private userEntry(): { userId: string; entry: UserEntry } | null {
    const ctx = RequestContext.current();
    if (!ctx) return null;
    const entry = this.users.get(ctx.userId);
    return entry ? { userId: ctx.userId, entry } : null;
  }

  get state(): DbState {
    const user = this.userEntry();
    return user ? user.entry.state : this.current;
  }

  /**
   * The process-global snapshot, ignoring any per-user request context.
   * Billing accounts live here: they are keyed by userId and must survive
   * restarts, and the per-user Supabase rows have no accounts table.
   */
  get globalState(): DbState {
    return this.current;
  }

  mutateGlobal(fn: (s: DbState) => DbState): DbState {
    this.current = fn(this.current);
    this.scheduleFileSave();
    return this.current;
  }

  mutate(fn: (s: DbState) => DbState): DbState {
    const user = this.userEntry();
    if (user) {
      user.entry.state = fn(user.entry.state);
      this.scheduleUserSave(user.userId);
      return user.entry.state;
    }
    this.current = fn(this.current);
    this.scheduleFileSave();
    return this.current;
  }

  reset(): DbState {
    const user = this.userEntry();
    if (user) {
      const ns = user.userId.slice(0, 8);
      user.entry.state = namespaceSeed(this.seed(), ns);
      this.scheduleUserSave(user.userId);
      return user.entry.state;
    }
    this.current = this.seed();
    this.scheduleFileSave();
    return this.current;
  }

  uid(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${Date.now().toString(36)}-${this.idCounter}`;
  }

  /* ------------------------------------------------------------------ */
  /* Persistence: Supabase (per user)                                    */
  /* ------------------------------------------------------------------ */

  private scheduleUserSave(userId: string): void {
    const entry = this.users.get(userId);
    if (!entry) return;
    entry.dirty = true;
    if (entry.timer) clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      void this.saveUser(userId);
    }, SAVE_DEBOUNCE_MS);
  }

  private async saveUser(userId: string): Promise<void> {
    const entry = this.users.get(userId);
    if (!entry || entry.saving) return;
    if (entry.timer) {
      clearTimeout(entry.timer);
      entry.timer = undefined;
    }
    entry.saving = true;
    entry.dirty = false;
    const { state, token, savedIds } = entry;
    const ids = collectIds(state);

    try {
      // Parents before children so foreign keys always resolve.
      await restUpsert(token, "projects", state.projects.map((p) => projectToRow(p, userId)));
      await restUpsert(token, "photos", state.photos.map(photoToRow));
      await restUpsert(token, "copy_assets", state.copyAssets.map(copyToRow));
      await restUpsert(token, "social_assets", state.socialAssets.map(socialToRow));
      await restUpsert(token, "brochures", state.brochures.map(brochureToRow), "project_id");
      await restUpsert(token, "export_jobs", state.exports.map(exportToRow));
      await restUpsert(token, "generation_jobs", state.jobs.map(jobToRow));
      await restUpsert(token, "brand_kits", [brandKitToRow(state.brandKit, userId)], "user_id");
      await restUpsert(token, "flows", state.flows.map((f) => flowToRow(f, userId)), "user_id");

      // Children before parents so nothing ever references a removed row.
      const gone = (prev: string[], now: string[]) =>
        prev.filter((id) => !now.includes(id));
      await restDelete(token, "flows", "id", gone(savedIds.flows, ids.flows));
      await restDelete(token, "generation_jobs", "id", gone(savedIds.jobs, ids.jobs));
      await restDelete(token, "export_jobs", "id", gone(savedIds.exports, ids.exports));
      await restDelete(token, "brochures", "project_id", gone(savedIds.brochures, ids.brochures));
      await restDelete(token, "social_assets", "id", gone(savedIds.socialAssets, ids.socialAssets));
      await restDelete(token, "copy_assets", "id", gone(savedIds.copyAssets, ids.copyAssets));
      await restDelete(token, "photos", "id", gone(savedIds.photos, ids.photos));
      await restDelete(token, "projects", "id", gone(savedIds.projects, ids.projects));

      entry.savedIds = ids;
    } catch (error) {
      entry.dirty = true;
      this.logger.warn(`save for ${userId}: ${(error as Error).message}`);
      entry.timer = setTimeout(() => void this.saveUser(userId), RETRY_MS);
    } finally {
      entry.saving = false;
      if (entry.dirty && !entry.timer) this.scheduleUserSave(userId);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Persistence: legacy db.json (tests, keyless dev)                    */
  /* ------------------------------------------------------------------ */

  private scheduleFileSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      void this.flushFile();
    }, SAVE_DEBOUNCE_MS);
  }

  /** Writes atomically: tmp file first, then rename over db.json. */
  private async flushFile(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = undefined;
    }
    const tmp = `${this.dbFile}.tmp`;
    await writeFile(tmp, JSON.stringify(this.current, null, 2), "utf8");
    await rename(tmp, this.dbFile);
  }

  /** Flushes the legacy file and every dirty user snapshot. */
  async flush(): Promise<void> {
    await this.flushFile();
    await Promise.all(
      [...this.users.keys()].map((userId) => this.saveUser(userId)),
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.flush();
  }
}
