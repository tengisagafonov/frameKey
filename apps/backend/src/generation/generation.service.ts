import {
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { computeProgress } from "../shared";
import type { GenerationJob } from "../shared";
import type { SeedCopy } from "../domain/copywriting";
import { DbService, DbState } from "../db/db.service";
import { KeysService } from "../keys/keys.service";
import {
  composeBrochure,
  composeCopyAssets,
  composeSocialAssets,
  enhancePhoto,
} from "../domain/compose";
import { nowIso } from "../domain/time";
import { generateSeedCopy } from "./llm-content";

interface LlmRun {
  done: boolean;
  copy: SeedCopy | null;
}

@Injectable()
export class GenerationService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  /**
   * The real copywriting runs alongside the staged progress, keyed by job.
   * A job with no entry (server restarted, no API key) settles on the
   * template composer as before.
   */
  private readonly llmRuns = new Map<string, LlmRun>();

  constructor(
    private readonly db: DbService,
    private readonly keys: KeysService,
  ) {}

  onModuleInit(): void {
    // A run that finishes while nobody is looking still settles, so the next
    // read — from any browser — sees the truth immediately.
    this.timer = setInterval(() => this.reconcile(), 1000);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  start(projectId: string, userId?: string): DbState {
    if (!this.db.state.projects.some((p) => p.id === projectId)) {
      throw new NotFoundException(`No project ${projectId}`);
    }
    const job: GenerationJob = {
      id: this.db.uid("job"),
      projectId,
      startedAt: nowIso(),
    };

    const apiKey = this.keys.resolve(userId, "openrouter");
    if (apiKey) {
      this.llmRuns.set(job.id, { done: false, copy: null });
      const project = this.db.state.projects.find((p) => p.id === projectId)!;
      const photos = this.db.state.photos.filter(
        (p) => p.projectId === projectId && !p.hidden,
      );
      void generateSeedCopy(project, photos, apiKey)
        .catch(() => null)
        .then((copy) => this.llmRuns.set(job.id, { done: true, copy }));
    }

    return this.db.mutate((s) => ({
      ...s,
      jobs: [...s.jobs.filter((j) => j.projectId !== projectId), job],
      projects: s.projects.map((p) =>
        p.id === projectId
          ? { ...p, status: "generating", updatedAt: job.startedAt }
          : p,
      ),
    }));
  }

  /**
   * Settles any run whose time has elapsed. Progress is derived from the
   * job's start time, so a run that finished while the user was away is
   * applied the moment anything reads the state.
   */
  reconcile(): DbState {
    const state = this.db.state;
    const finished = state.jobs.filter(
      (job) =>
        !job.settledAt &&
        computeProgress(job).done &&
        // Hold the final stage until the real copywriting call resolves.
        (this.llmRuns.get(job.id)?.done ?? true),
    );
    if (finished.length === 0) return state;

    const at = nowIso();
    return this.db.mutate((s) => {
      let photos = [...s.photos];
      let copyAssets = [...s.copyAssets];
      let socialAssets = [...s.socialAssets];
      let brochures = [...s.brochures];
      let projects = [...s.projects];

      for (const job of finished) {
        const project = projects.find((p) => p.id === job.projectId);
        if (!project) continue;

        const projectPhotos = photos.filter((p) => p.projectId === project.id);

        if (project.outputs.includes("enhanced-photos")) {
          const enhanced = projectPhotos.map((p) => enhancePhoto(p, at));
          photos = photos.map((p) => enhanced.find((e) => e.id === p.id) ?? p);
        }

        // Hidden photos stay in the library but never reach the outputs.
        const nextPhotos = photos.filter(
          (p) => p.projectId === project.id && !p.hidden,
        );
        const llmCopy = this.llmRuns.get(job.id)?.copy ?? undefined;

        copyAssets = [
          ...copyAssets.filter((c) => c.projectId !== project.id),
          ...composeCopyAssets(project, at, llmCopy),
        ];

        socialAssets = [
          ...socialAssets.filter((a) => a.projectId !== project.id),
          ...composeSocialAssets(project, nextPhotos, at, llmCopy),
        ];

        if (project.outputs.includes("brochure")) {
          brochures = [
            ...brochures.filter((b) => b.projectId !== project.id),
            composeBrochure(project, nextPhotos, llmCopy),
          ];
        }

        // Anything that failed means the campaign wants a human look.
        const failed = socialAssets.some(
          (a) => a.projectId === project.id && a.status === "failed",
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

      for (const job of finished) this.llmRuns.delete(job.id);

      return {
        ...s,
        photos,
        copyAssets,
        socialAssets,
        brochures,
        projects,
        jobs: s.jobs.map((j) =>
          finished.some((f) => f.id === j.id) ? { ...j, settledAt: at } : j,
        ),
      };
    });
  }
}
