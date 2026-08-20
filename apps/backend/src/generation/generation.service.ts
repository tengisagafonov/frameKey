import {
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { computeProgress } from "@framekey/shared";
import type { GenerationJob } from "@framekey/shared";
import { DbService, DbState } from "../db/db.service";
import {
  composeBrochure,
  composeCopyAssets,
  composeSocialAssets,
  enhancePhoto,
} from "../domain/compose";
import { nowIso } from "../domain/time";

@Injectable()
export class GenerationService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(private readonly db: DbService) {}

  onModuleInit(): void {
    // A run that finishes while nobody is looking still settles, so the next
    // read — from any browser — sees the truth immediately.
    this.timer = setInterval(() => this.reconcile(), 1000);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  start(projectId: string): DbState {
    if (!this.db.state.projects.some((p) => p.id === projectId)) {
      throw new NotFoundException(`No project ${projectId}`);
    }
    const job: GenerationJob = {
      id: this.db.uid("job"),
      projectId,
      startedAt: nowIso(),
    };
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
      (job) => !job.settledAt && computeProgress(job).done,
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

        const nextPhotos = photos.filter((p) => p.projectId === project.id);

        copyAssets = [
          ...copyAssets.filter((c) => c.projectId !== project.id),
          ...composeCopyAssets(project, at),
        ];

        socialAssets = [
          ...socialAssets.filter((a) => a.projectId !== project.id),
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
