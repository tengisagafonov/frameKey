import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  BillingAccount,
  BrandKit,
  BrochureDoc,
  CopyAsset,
  ExportJob,
  GenerationJob,
  Photo,
  Project,
  SocialAsset,
} from "../shared";
import { buildSeed } from "../domain/seed";

export interface DbState {
  projects: Project[];
  photos: Photo[];
  copyAssets: CopyAsset[];
  socialAssets: SocialAsset[];
  brochures: BrochureDoc[];
  exports: ExportJob[];
  jobs: GenerationJob[];
  brandKit: BrandKit;
  accounts: BillingAccount[];
}

const SAVE_DEBOUNCE_MS = 300;

/**
 * The prototype's whole database: one in-memory state object snapshotted to
 * data/db.json. Controllers never touch the file — they go through `mutate`,
 * which is also the seam where Supabase will slot in later.
 */
@Injectable()
export class DbService implements OnModuleInit, OnModuleDestroy {
  private current!: DbState;
  private saveTimer?: NodeJS.Timeout;
  private idCounter = 0;
  private readonly dataDir: string;

  constructor(dataDir: string = join(process.cwd(), "data")) {
    this.dataDir = dataDir;
  }

  private get dbFile(): string {
    return join(this.dataDir, "db.json");
  }

  get uploadsDir(): string {
    return join(this.dataDir, "uploads");
  }

  async onModuleInit(): Promise<void> {
    await this.init();
  }

  async init(): Promise<void> {
    await mkdir(this.uploadsDir, { recursive: true });
    try {
      const raw = await readFile(this.dbFile, "utf8");
      const parsed = JSON.parse(raw) as DbState;
      this.current = { ...parsed, accounts: parsed.accounts ?? [] };
    } catch {
      this.current = this.seed();
      await this.flush();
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
      brandKit: s.brandKit,
      accounts: [],
    };
  }

  get state(): DbState {
    return this.current;
  }

  mutate(fn: (s: DbState) => DbState): DbState {
    this.current = fn(this.current);
    this.scheduleSave();
    return this.current;
  }

  reset(): DbState {
    this.current = this.seed();
    this.scheduleSave();
    return this.current;
  }

  uid(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${Date.now().toString(36)}-${this.idCounter}`;
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      void this.flush();
    }, SAVE_DEBOUNCE_MS);
  }

  /** Writes atomically: tmp file first, then rename over db.json. */
  async flush(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = undefined;
    }
    const tmp = `${this.dbFile}.tmp`;
    await writeFile(tmp, JSON.stringify(this.current, null, 2), "utf8");
    await rename(tmp, this.dbFile);
  }

  async onModuleDestroy(): Promise<void> {
    await this.flush();
  }
}
