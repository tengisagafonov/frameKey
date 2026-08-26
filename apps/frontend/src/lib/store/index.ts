import { create } from "zustand";
import { toast } from "sonner";
import type {
  AiEditModule,
  BrandKit,
  BrochureDoc,
  CopyAsset,
  CopyKind,
  CopyVariantLabel,
  EditKind,
  ExportFormat,
  ExportJob,
  ExportSelectionKey,
  GenerationJob,
  NewProjectInput,
  Photo,
  PhotoCategory,
  PhotoUploadMeta,
  Project,
  ProjectStatus,
  SocialAsset,
  Tone,
} from "@/lib/shared";
import { apiGet, apiSend, apiUpload, ApiError } from "@/lib/api";

export type { NewProjectInput };

export interface DraftPhotoInput {
  /** The picked file itself — uploaded to the backend as-is. */
  file: File;
  /** Local preview only; never sent over the wire. */
  dataUrl: string;
  category: PhotoCategory;
  width: number;
  height: number;
  name: string;
  rotation?: 0 | 90 | 180 | 270;
}

interface Snapshot {
  projects: Project[];
  photos: Photo[];
  copyAssets: CopyAsset[];
  socialAssets: SocialAsset[];
  brochures: BrochureDoc[];
  exports: ExportJob[];
  jobs: GenerationJob[];
  brandKit: BrandKit;
}

interface FrameKeyState extends Snapshot {
  hydrated: boolean;

  /* Billing */
  credits: number | null;
  setCredits: (credits: number | null) => void;

  /* Projects */
  createProject: (
    input: NewProjectInput,
    photos: DraftPhotoInput[],
  ) => Promise<string>;
  updateProject: (id: string, patch: Partial<Project>) => void;
  setProjectStatus: (id: string, status: ProjectStatus) => void;
  archiveProject: (id: string) => void;
  deleteProject: (id: string) => void;

  /* Photos */
  addPhotos: (projectId: string, photos: DraftPhotoInput[]) => void;
  removePhoto: (photoId: string) => void;
  setCoverPhoto: (photoId: string) => void;
  setPhotoCategory: (photoId: string, category: PhotoCategory) => void;
  rotatePhoto: (photoId: string) => void;
  setPhotoFavorite: (photoId: string, favorite: boolean) => void;
  setPhotoHidden: (photoId: string, hidden: boolean) => void;
  renamePhoto: (photoId: string, name: string) => void;
  reorderPhotos: (projectId: string, order: string[]) => void;
  bulkPhotos: (
    projectId: string,
    ids: string[],
    action: "favorite" | "unfavorite" | "hide" | "show" | "delete",
  ) => void;
  autoCategorise: (projectId: string) => Promise<number>;
  geocodeProject: (projectId: string) => void;
  applyAiEdit: (photoId: string, module: AiEditModule) => void;
  applyPhotoEdit: (photoId: string, kind: EditKind, label: string) => void;
  revertPhotoEdits: (photoId: string) => void;

  /* Generation */
  startGeneration: (projectId: string) => void;
  reconcileJobs: () => void;

  /* Copy */
  selectCopyVariant: (assetId: string, variantId: string) => void;
  updateCopyText: (assetId: string, text: string, reason: string) => void;
  restoreCopyVersion: (assetId: string, index: number) => void;
  regenerateCopy: (assetId: string) => Promise<void>;

  /* Social */
  reorderSlides: (assetId: string, from: number, to: number) => void;
  removeSlide: (assetId: string, slideId: string) => void;
  updateSlide: (
    assetId: string,
    slideId: string,
    patch: { headline?: string; subline?: string; photoId?: string },
  ) => void;
  retrySocialAsset: (assetId: string) => void;

  /* Brochure */
  toggleBrochurePage: (projectId: string, pageId: string) => void;
  regenerateBrochurePage: (
    projectId: string,
    pageId: string,
  ) => Promise<boolean>;
  setBrochureTemplate: (
    projectId: string,
    template: BrochureDoc["template"],
  ) => void;

  /* Export */
  createExport: (
    projectId: string,
    selection: ExportSelectionKey[],
    formats: ExportFormat[],
  ) => Promise<ExportJob>;

  /* Brand */
  updateBrandKit: (patch: Partial<BrandKit>) => void;

  resetDemo: () => void;
}

const EMPTY: Snapshot = {
  projects: [],
  photos: [],
  copyAssets: [],
  socialAssets: [],
  brochures: [],
  exports: [],
  jobs: [],
  brandKit: {
    id: "",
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

function uploadForm(drafts: DraftPhotoInput[]): FormData {
  const form = new FormData();
  const meta: PhotoUploadMeta[] = drafts.map((d) => ({
    category: d.category,
    width: d.width,
    height: d.height,
    name: d.name,
    rotation: d.rotation,
  }));
  form.append("meta", JSON.stringify(meta));
  for (const d of drafts) form.append("files", d.file, d.name);
  return form;
}

export const useFrameKey = create<FrameKeyState>()((set, get) => {
  /** Applies a server snapshot; every mutation endpoint returns one. */
  function apply(snapshot: Snapshot): void {
    set({ ...snapshot, hydrated: true });
  }

  /**
   * Fire-and-forget mutation. The UI keeps its optimistic tone (screens
   * already toast success themselves); a failed call surfaces as an error
   * toast and the state simply stays as the server last had it.
   */
  function run(promise: Promise<{ state: Snapshot }>): void {
    promise
      .then(({ state }) => apply(state))
      .catch((error: Error) => toast.error(error.message));
  }

  return {
    ...EMPTY,
    hydrated: false,

    /* --- Billing ----------------------------------------------------------- */

    credits: null,

    setCredits(credits) {
      set({ credits });
    },

    /* --- Projects -------------------------------------------------------- */

    async createProject(input, draftPhotos) {
      const { projectId, state } = await apiSend<{
        projectId: string;
        state: Snapshot;
      }>("POST", "/projects", { input });
      apply(state);

      if (draftPhotos.length > 0) {
        const res = await apiUpload<{ state: Snapshot }>(
          `/projects/${projectId}/photos`,
          uploadForm(draftPhotos),
        );
        apply(res.state);
      }
      return projectId;
    },

    updateProject(id, patch) {
      run(apiSend("PATCH", `/projects/${id}`, patch));
    },

    setProjectStatus(id, status) {
      get().updateProject(id, { status });
    },

    archiveProject(id) {
      get().updateProject(id, { status: "archived" });
    },

    deleteProject(id) {
      run(apiSend("DELETE", `/projects/${id}`));
    },

    /* --- Photos ---------------------------------------------------------- */

    addPhotos(projectId, drafts) {
      run(apiUpload(`/projects/${projectId}/photos`, uploadForm(drafts)));
    },

    removePhoto(photoId) {
      run(apiSend("DELETE", `/photos/${photoId}`));
    },

    setCoverPhoto(photoId) {
      run(apiSend("PATCH", `/photos/${photoId}`, { isCover: true }));
    },

    setPhotoCategory(photoId, category) {
      run(apiSend("PATCH", `/photos/${photoId}`, { category }));
    },

    rotatePhoto(photoId) {
      run(apiSend("PATCH", `/photos/${photoId}`, { rotate: true }));
    },

    setPhotoFavorite(photoId, favorite) {
      run(apiSend("PATCH", `/photos/${photoId}`, { favorite }));
    },

    setPhotoHidden(photoId, hidden) {
      run(apiSend("PATCH", `/photos/${photoId}`, { hidden }));
    },

    renamePhoto(photoId, name) {
      run(apiSend("PATCH", `/photos/${photoId}`, { name }));
    },

    reorderPhotos(projectId, order) {
      run(apiSend("POST", `/projects/${projectId}/photos/reorder`, { order }));
    },

    bulkPhotos(projectId, ids, action) {
      run(apiSend("POST", `/projects/${projectId}/photos/bulk`, { ids, action }));
    },

    applyAiEdit(photoId, module) {
      run(apiSend("POST", `/photos/${photoId}/ai`, { module }));
    },

    geocodeProject(projectId) {
      run(apiSend("POST", `/projects/${projectId}/geocode`));
    },

    async autoCategorise(projectId) {
      const { state, updated } = await apiSend<{
        state: Snapshot;
        updated: number;
      }>("POST", `/projects/${projectId}/photos/auto-categorise`);
      apply(state);
      return updated;
    },

    applyPhotoEdit(photoId, kind, label) {
      run(apiSend("POST", `/photos/${photoId}/edits`, { kind, label }));
    },

    revertPhotoEdits(photoId) {
      run(apiSend("DELETE", `/photos/${photoId}/edits`));
    },

    /* --- Generation ------------------------------------------------------ */

    startGeneration(projectId) {
      apiSend<{ state: Snapshot }>("POST", `/projects/${projectId}/generation`)
        .then(({ state }) => {
          apply(state);
          const current = get().credits;
          if (current !== null) set({ credits: current - 1 });
        })
        .catch((error: Error) => {
          if (error instanceof ApiError && error.code === "NO_CREDITS") {
            // The full-page navigation below wipes any toast fired now, so
            // the notice is rendered on the billing page itself instead.
            window.location.assign("/billing?reason=no-credits");
            return;
          }
          toast.error(error.message);
        });
    },

    /** Pulls the snapshot; the server settles finished runs before replying. */
    reconcileJobs() {
      apiGet<Snapshot>("/state")
        .then(apply)
        .catch(() => {
          // Poll failures are transient (server restarting); the next tick
          // will catch up. Don't toast a storm.
        });
    },

    /* --- Copy ------------------------------------------------------------ */

    selectCopyVariant(assetId, variantId) {
      run(apiSend("POST", `/copy/${assetId}/select`, { variantId }));
    },

    updateCopyText(assetId, text, reason) {
      run(apiSend("POST", `/copy/${assetId}/text`, { text, reason }));
    },

    restoreCopyVersion(assetId, index) {
      run(apiSend("POST", `/copy/${assetId}/restore`, { index }));
    },

    async regenerateCopy(assetId) {
      // The rewrite goes back to the LLM and takes a while — the caller
      // owns the loading feedback.
      const { state } = await apiSend<{ state: Snapshot }>(
        "POST",
        `/copy/${assetId}/regenerate`,
      );
      apply(state);
    },

    /* --- Social ---------------------------------------------------------- */

    reorderSlides(assetId, from, to) {
      run(apiSend("POST", `/social/${assetId}/reorder`, { from, to }));
    },

    removeSlide(assetId, slideId) {
      run(apiSend("DELETE", `/social/${assetId}/slides/${slideId}`));
    },

    updateSlide(assetId, slideId, patch) {
      run(apiSend("PATCH", `/social/${assetId}/slides/${slideId}`, patch));
    },

    retrySocialAsset(assetId) {
      run(apiSend("POST", `/social/${assetId}/retry`));
    },

    /* --- Brochure -------------------------------------------------------- */

    toggleBrochurePage(projectId, pageId) {
      run(
        apiSend("POST", `/projects/${projectId}/brochure/pages/${pageId}/toggle`),
      );
    },

    async regenerateBrochurePage(projectId, pageId) {
      const { state, changed } = await apiSend<{
        state: Snapshot;
        changed: boolean;
      }>("POST", `/projects/${projectId}/brochure/pages/${pageId}/regenerate`);
      apply(state);
      return changed;
    },

    setBrochureTemplate(projectId, template) {
      run(apiSend("PATCH", `/projects/${projectId}/brochure`, { template }));
    },

    /* --- Export ---------------------------------------------------------- */

    async createExport(projectId, selection, formats) {
      const { exportId, state } = await apiSend<{
        exportId: string;
        state: Snapshot;
      }>("POST", `/projects/${projectId}/exports`, { selection, formats });
      apply(state);
      return state.exports.find((e) => e.id === exportId)!;
    },

    /* --- Brand ----------------------------------------------------------- */

    updateBrandKit(patch) {
      run(apiSend("PATCH", "/brand-kit", patch));
    },

    resetDemo() {
      run(apiSend("POST", "/demo/reset"));
    },
  };
});

/* -------------------------------------------------------------------------- */
/* Selectors                                                                   */
/* -------------------------------------------------------------------------- */

export function projectPhotos(state: FrameKeyState, projectId: string): Photo[] {
  return state.photos
    .filter((p) => p.projectId === projectId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function coverPhoto(
  state: FrameKeyState,
  projectId: string,
): Photo | undefined {
  const photos = projectPhotos(state, projectId);
  return photos.find((p) => p.isCover) ?? photos[0];
}

export function projectCopy(
  state: FrameKeyState,
  projectId: string,
): CopyAsset[] {
  return state.copyAssets.filter((c) => c.projectId === projectId);
}

export function copyByKind(
  state: FrameKeyState,
  projectId: string,
  kind: CopyKind,
): CopyAsset | undefined {
  return state.copyAssets.find(
    (c) => c.projectId === projectId && c.kind === kind,
  );
}

export function projectSocial(
  state: FrameKeyState,
  projectId: string,
): SocialAsset[] {
  return state.socialAssets.filter((s) => s.projectId === projectId);
}

export function projectBrochure(
  state: FrameKeyState,
  projectId: string,
): BrochureDoc | undefined {
  return state.brochures.find((b) => b.projectId === projectId);
}

export function activeJob(
  state: FrameKeyState,
  projectId: string,
): GenerationJob | undefined {
  return state.jobs.find((j) => j.projectId === projectId && !j.settledAt);
}

/** Total number of finished, usable assets in a project. */
export function assetCount(state: FrameKeyState, projectId: string): number {
  const photos = projectPhotos(state, projectId).filter(
    (p) => p.enhancedUrl,
  ).length;
  const copy = projectCopy(state, projectId).length;
  const social = projectSocial(state, projectId).filter(
    (s) => s.status === "complete",
  ).length;
  const brochure = projectBrochure(state, projectId) ? 1 : 0;
  return photos + copy + social + brochure;
}

export const TONE_OPTIONS: Tone[] = [
  "professional",
  "premium",
  "friendly",
  "minimal",
  "lifestyle",
  "investment",
];

export const VARIANT_ORDER: CopyVariantLabel[] = [
  "standard",
  "premium",
  "lifestyle",
];
