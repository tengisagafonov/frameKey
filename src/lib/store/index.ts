"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { buildSeed } from "@/lib/mock/seed";
import {
  composeBrochure,
  composeCopyAssets,
  composeSocialAssets,
  enhancePhoto,
} from "@/lib/generation/compose";
import { computeProgress } from "@/lib/generation/stages";
import type {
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
  Photo,
  PhotoCategory,
  Project,
  ProjectStatus,
  SocialAsset,
  Tone,
} from "@/lib/types";

/* -------------------------------------------------------------------------- */

export interface NewProjectInput {
  name: string;
  address: string;
  propertyType: Project["propertyType"];
  listingType: Project["listingType"];
  price: number;
  bedrooms: number;
  bathrooms: number;
  floorAreaSqFt: number;
  keyFeatures: string[];
  notes: string;
  package: Project["package"];
  outputs: Project["outputs"];
  settings: Partial<Project["settings"]>;
}

export interface DraftPhotoInput {
  dataUrl: string;
  category: PhotoCategory;
  width: number;
  height: number;
  name: string;
  rotation?: 0 | 90 | 180 | 270;
}

interface FrameKeyState {
  projects: Project[];
  photos: Photo[];
  copyAssets: CopyAsset[];
  socialAssets: SocialAsset[];
  brochures: BrochureDoc[];
  exports: ExportJob[];
  jobs: GenerationJob[];
  brandKit: BrandKit;

  /* Projects */
  createProject: (input: NewProjectInput, photos: DraftPhotoInput[]) => string;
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
  applyPhotoEdit: (photoId: string, kind: EditKind, label: string) => void;
  revertPhotoEdits: (photoId: string) => void;

  /* Generation */
  startGeneration: (projectId: string) => void;
  reconcileJobs: () => void;

  /* Copy */
  selectCopyVariant: (assetId: string, variantId: string) => void;
  updateCopyText: (assetId: string, text: string, reason: string) => void;
  restoreCopyVersion: (assetId: string, index: number) => void;
  regenerateCopy: (assetId: string) => void;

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
  setBrochureTemplate: (
    projectId: string,
    template: BrochureDoc["template"],
  ) => void;

  /* Export */
  createExport: (
    projectId: string,
    selection: ExportSelectionKey[],
    formats: ExportFormat[],
  ) => string;

  /* Brand */
  updateBrandKit: (patch: Partial<BrandKit>) => void;

  resetDemo: () => void;
}

/* -------------------------------------------------------------------------- */

let idCounter = 0;
function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function draftToPhoto(
  projectId: string,
  draft: DraftPhotoInput,
  isCover: boolean,
): Photo {
  return {
    id: uid(`${projectId}-ph`),
    projectId,
    originalUrl: draft.dataUrl,
    category: draft.category,
    isCover,
    rotation: draft.rotation ?? 0,
    quality: {
      width: draft.width,
      height: draft.height,
      warning:
        draft.width < 1080
          ? "This photo may be too small for high-quality output."
          : undefined,
    },
    edits: [],
    createdAt: nowIso(),
  };
}

const seed = () => {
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
  };
};

/* -------------------------------------------------------------------------- */

export const useFrameKey = create<FrameKeyState>()(
  persist(
    (set, get) => ({
      ...seed(),

      /* --- Projects ------------------------------------------------------ */

      createProject(input, draftPhotos) {
        const id = uid("prj");
        const at = nowIso();
        const project: Project = {
          id,
          name: input.name,
          address: input.address,
          propertyType: input.propertyType,
          listingType: input.listingType,
          price: input.price,
          currency: "GBP",
          bedrooms: input.bedrooms,
          bathrooms: input.bathrooms,
          floorAreaSqFt: input.floorAreaSqFt,
          keyFeatures: input.keyFeatures,
          notes: input.notes,
          status: "draft",
          package: input.package,
          outputs: input.outputs,
          settings: {
            language: input.settings.language ?? "English (UK)",
            tone: input.settings.tone ?? "professional",
            visualStyle: input.settings.visualStyle ?? "minimal",
            imageRatio: input.settings.imageRatio ?? "4:5",
            includeLogo: input.settings.includeLogo ?? true,
            includeAgentDetails: input.settings.includeAgentDetails ?? true,
            brandKitId: get().brandKit.id,
          },
          createdAt: at,
          updatedAt: at,
        };

        const photos = draftPhotos.map((d, i) => draftToPhoto(id, d, i === 0));

        set((state) => ({
          projects: [project, ...state.projects],
          photos: [...state.photos, ...photos],
        }));

        return id;
      },

      updateProject(id, patch) {
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: nowIso() } : p,
          ),
        }));
      },

      setProjectStatus(id, status) {
        get().updateProject(id, { status });
      },

      archiveProject(id) {
        get().updateProject(id, { status: "archived" });
      },

      deleteProject(id) {
        set((state) => ({
          projects: state.projects.filter((p) => p.id !== id),
          photos: state.photos.filter((p) => p.projectId !== id),
          copyAssets: state.copyAssets.filter((c) => c.projectId !== id),
          socialAssets: state.socialAssets.filter((s) => s.projectId !== id),
          brochures: state.brochures.filter((b) => b.projectId !== id),
          exports: state.exports.filter((e) => e.projectId !== id),
          jobs: state.jobs.filter((j) => j.projectId !== id),
        }));
      },

      /* --- Photos -------------------------------------------------------- */

      addPhotos(projectId, drafts) {
        const existing = get().photos.filter((p) => p.projectId === projectId);
        const photos = drafts.map((d, i) =>
          draftToPhoto(projectId, d, existing.length === 0 && i === 0),
        );
        set((state) => ({ photos: [...state.photos, ...photos] }));
        get().updateProject(projectId, {});
      },

      removePhoto(photoId) {
        const photo = get().photos.find((p) => p.id === photoId);
        set((state) => ({
          photos: state.photos.filter((p) => p.id !== photoId),
        }));
        // If the cover was removed, promote the next photo so the card and
        // brochure never end up without an image.
        if (photo?.isCover) {
          const next = get().photos.find((p) => p.projectId === photo.projectId);
          if (next) get().setCoverPhoto(next.id);
        }
      },

      setCoverPhoto(photoId) {
        const photo = get().photos.find((p) => p.id === photoId);
        if (!photo) return;
        set((state) => ({
          photos: state.photos.map((p) =>
            p.projectId === photo.projectId
              ? { ...p, isCover: p.id === photoId }
              : p,
          ),
        }));
      },

      setPhotoCategory(photoId, category) {
        set((state) => ({
          photos: state.photos.map((p) =>
            p.id === photoId ? { ...p, category } : p,
          ),
        }));
      },

      rotatePhoto(photoId) {
        set((state) => ({
          photos: state.photos.map((p) =>
            p.id === photoId
              ? { ...p, rotation: (((p.rotation + 90) % 360) as Photo["rotation"]) }
              : p,
          ),
        }));
      },

      applyPhotoEdit(photoId, kind, label) {
        const at = nowIso();
        set((state) => ({
          photos: state.photos.map((p) =>
            p.id === photoId
              ? {
                  ...p,
                  // The original is never overwritten — only the processed
                  // variant is (re)pointed and the edit recorded.
                  enhancedUrl: p.originalUrl,
                  edits: [
                    ...p.edits,
                    { id: uid("edit"), kind, label, appliedAt: at },
                  ],
                }
              : p,
          ),
        }));
      },

      revertPhotoEdits(photoId) {
        set((state) => ({
          photos: state.photos.map((p) =>
            p.id === photoId ? { ...p, enhancedUrl: undefined, edits: [] } : p,
          ),
        }));
      },

      /* --- Generation ---------------------------------------------------- */

      startGeneration(projectId) {
        const job: GenerationJob = {
          id: uid("job"),
          projectId,
          startedAt: nowIso(),
        };
        set((state) => ({
          jobs: [...state.jobs.filter((j) => j.projectId !== projectId), job],
        }));
        get().updateProject(projectId, { status: "generating" });
      },

      /**
       * Settles any run whose time has elapsed.
       *
       * Called on mount and on a timer. Because progress is derived from the
       * start time, a run that finished while the user was away is applied the
       * moment they come back rather than being lost.
       */
      reconcileJobs() {
        const state = get();
        const finished = state.jobs.filter(
          (job) => !job.settledAt && computeProgress(job).done,
        );
        if (finished.length === 0) return;

        const at = nowIso();
        let photos = [...state.photos];
        let copyAssets = [...state.copyAssets];
        let socialAssets = [...state.socialAssets];
        let brochures = [...state.brochures];
        let projects = [...state.projects];

        for (const job of finished) {
          const project = projects.find((p) => p.id === job.projectId);
          if (!project) continue;

          const projectPhotos = photos.filter(
            (p) => p.projectId === project.id,
          );

          if (project.outputs.includes("enhanced-photos")) {
            const enhanced = projectPhotos.map((p) => enhancePhoto(p, at));
            photos = photos.map(
              (p) => enhanced.find((e) => e.id === p.id) ?? p,
            );
          }

          const nextPhotos = photos.filter((p) => p.projectId === project.id);

          copyAssets = [
            ...copyAssets.filter((c) => c.projectId !== project.id),
            ...composeCopyAssets(project, at),
          ];

          socialAssets = [
            ...socialAssets.filter((s) => s.projectId !== project.id),
            ...composeSocialAssets(project, nextPhotos, at),
          ];

          if (project.outputs.includes("brochure")) {
            brochures = [
              ...brochures.filter((b) => b.projectId !== project.id),
              composeBrochure(project, nextPhotos),
            ];
          }

          // Anything that failed means the campaign wants a human look.
          const failed = socialAssets.some(
            (s) => s.projectId === project.id && s.status === "failed",
          );
          const lowQuality = nextPhotos.some((p) => p.quality.warning);

          projects = projects.map((p) =>
            p.id === project.id
              ? {
                  ...p,
                  status: failed || lowQuality ? "needs-review" : "ready",
                  updatedAt: at,
                }
              : p,
          );
        }

        set({
          photos,
          copyAssets,
          socialAssets,
          brochures,
          projects,
          jobs: state.jobs.map((j) =>
            finished.some((f) => f.id === j.id) ? { ...j, settledAt: at } : j,
          ),
        });
      },

      /* --- Copy ---------------------------------------------------------- */

      selectCopyVariant(assetId, variantId) {
        set((state) => ({
          copyAssets: state.copyAssets.map((a) =>
            a.id === assetId
              ? { ...a, selectedVariantId: variantId, updatedAt: nowIso() }
              : a,
          ),
        }));
      },

      updateCopyText(assetId, text, reason) {
        set((state) => ({
          copyAssets: state.copyAssets.map((a) => {
            if (a.id !== assetId) return a;
            const current = a.variants.find(
              (v) => v.id === a.selectedVariantId,
            );
            if (!current || current.text === text) return a;
            return {
              ...a,
              variants: a.variants.map((v) =>
                v.id === a.selectedVariantId ? { ...v, text } : v,
              ),
              history: [
                { text: current.text, savedAt: nowIso(), reason },
                ...a.history,
              ].slice(0, 10),
              updatedAt: nowIso(),
            };
          }),
        }));
      },

      restoreCopyVersion(assetId, index) {
        const asset = get().copyAssets.find((a) => a.id === assetId);
        const revision = asset?.history[index];
        if (!asset || !revision) return;
        get().updateCopyText(assetId, revision.text, "Restored a version");
      },

      regenerateCopy(assetId) {
        const state = get();
        const asset = state.copyAssets.find((a) => a.id === assetId);
        if (!asset) return;
        const project = state.projects.find((p) => p.id === asset.projectId);
        if (!project) return;

        const fresh = composeCopyAssets(project, nowIso()).find(
          (a) => a.kind === asset.kind,
        );
        if (!fresh) return;

        const current = asset.variants.find(
          (v) => v.id === asset.selectedVariantId,
        );
        const replacement =
          fresh.variants.find((v) => v.label === current?.label) ??
          fresh.variants[0];

        get().updateCopyText(assetId, replacement.text, "Regenerated");
      },

      /* --- Social -------------------------------------------------------- */

      reorderSlides(assetId, from, to) {
        set((state) => ({
          socialAssets: state.socialAssets.map((a) => {
            if (a.id !== assetId || !a.slides) return a;
            const next = [...a.slides];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return { ...a, slides: next, updatedAt: nowIso() };
          }),
        }));
      },

      removeSlide(assetId, slideId) {
        set((state) => ({
          socialAssets: state.socialAssets.map((a) =>
            a.id === assetId && a.slides
              ? {
                  ...a,
                  slides: a.slides.filter((s) => s.id !== slideId),
                  updatedAt: nowIso(),
                }
              : a,
          ),
        }));
      },

      updateSlide(assetId, slideId, patch) {
        set((state) => ({
          socialAssets: state.socialAssets.map((a) =>
            a.id === assetId && a.slides
              ? {
                  ...a,
                  slides: a.slides.map((s) =>
                    s.id === slideId ? { ...s, ...patch } : s,
                  ),
                  updatedAt: nowIso(),
                }
              : a,
          ),
        }));
      },

      /**
       * Retrying only succeeds if the underlying reason is gone — a story that
       * failed because its photo is too small keeps failing until a bigger
       * photo is chosen. Pretending otherwise would teach the wrong thing.
       */
      retrySocialAsset(assetId) {
        const state = get();
        const asset = state.socialAssets.find((a) => a.id === assetId);
        if (!asset) return;
        const photo = state.photos.find((p) => p.id === asset.photoId);
        const stillTooSmall = !!photo && photo.quality.width < 1080;

        set((s) => ({
          socialAssets: s.socialAssets.map((a) =>
            a.id === assetId
              ? {
                  ...a,
                  status: stillTooSmall ? "failed" : "complete",
                  error: stillTooSmall ? a.error : undefined,
                  updatedAt: nowIso(),
                }
              : a,
          ),
        }));
      },

      /* --- Brochure ------------------------------------------------------ */

      toggleBrochurePage(projectId, pageId) {
        set((state) => ({
          brochures: state.brochures.map((b) =>
            b.projectId === projectId
              ? {
                  ...b,
                  pages: b.pages.map((p) =>
                    p.id === pageId ? { ...p, included: !p.included } : p,
                  ),
                }
              : b,
          ),
        }));
      },

      setBrochureTemplate(projectId, template) {
        set((state) => ({
          brochures: state.brochures.map((b) =>
            b.projectId === projectId ? { ...b, template } : b,
          ),
        }));
      },

      /* --- Export -------------------------------------------------------- */

      createExport(projectId, selection, formats) {
        const state = get();
        const photos = state.photos.filter((p) => p.projectId === projectId);
        const social = state.socialAssets.filter(
          (s) => s.projectId === projectId && s.status === "complete",
        );

        let fileCount = 0;
        if (selection.includes("enhanced-photos"))
          fileCount += photos.filter((p) => p.enhancedUrl).length;
        if (selection.includes("original-photos")) fileCount += photos.length;
        if (selection.includes("listing-copy")) fileCount += 1;
        if (selection.includes("social-posts"))
          fileCount += social.filter((s) => s.format === "post").length;
        if (selection.includes("carousel"))
          fileCount += social
            .filter((s) => s.format === "carousel")
            .reduce((n, s) => n + (s.slides?.length ?? 0), 0);
        if (selection.includes("stories"))
          fileCount += social.filter((s) => s.format === "story").length;
        if (selection.includes("brochure")) fileCount += 1;

        const id = uid("exp");
        const job: ExportJob = {
          id,
          projectId,
          selection,
          formats,
          status: "ready",
          createdAt: nowIso(),
          shareToken: `fk-${Math.random().toString(16).slice(2, 10)}`,
          sizeLabel: `${(fileCount * 2.7 + 1.4).toFixed(1)} MB`,
          fileCount,
        };

        set((s) => ({ exports: [job, ...s.exports] }));
        get().updateProject(projectId, { status: "exported" });
        return id;
      },

      /* --- Brand --------------------------------------------------------- */

      updateBrandKit(patch) {
        set((state) => ({ brandKit: { ...state.brandKit, ...patch } }));
      },

      resetDemo() {
        set({ ...seed() });
      },
    }),
    {
      name: "framekey-prototype-v1",
      version: 1,
      // The photos a user uploads become data URLs; keeping them in storage is
      // what makes a reload feel like a real product rather than a demo reset.
      partialize: (state) => ({
        projects: state.projects,
        photos: state.photos,
        copyAssets: state.copyAssets,
        socialAssets: state.socialAssets,
        brochures: state.brochures,
        exports: state.exports,
        jobs: state.jobs,
        brandKit: state.brandKit,
      }),
    },
  ),
);

/* -------------------------------------------------------------------------- */
/* Selectors                                                                   */
/* -------------------------------------------------------------------------- */

export function projectPhotos(state: FrameKeyState, projectId: string): Photo[] {
  return state.photos.filter((p) => p.projectId === projectId);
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
