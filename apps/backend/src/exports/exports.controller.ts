import {
  Body,
  Controller,
  Injectable,
  NotFoundException,
  Param,
  Post,
} from "@nestjs/common";
import type {
  ExportFormat,
  ExportJob,
  ExportSelectionKey,
} from "@framekey/shared";
import { DbService, DbState } from "../db/db.service";
import { nowIso } from "../domain/time";

@Injectable()
export class ExportsService {
  constructor(private readonly db: DbService) {}

  create(
    projectId: string,
    selection: ExportSelectionKey[],
    formats: ExportFormat[],
  ): { exportId: string; state: DbState } {
    const state = this.db.state;
    if (!state.projects.some((p) => p.id === projectId)) {
      throw new NotFoundException(`No project ${projectId}`);
    }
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

    const id = this.db.uid("exp");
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

    const next = this.db.mutate((s) => ({
      ...s,
      exports: [job, ...s.exports],
      projects: s.projects.map((p) =>
        p.id === projectId
          ? { ...p, status: "exported", updatedAt: job.createdAt }
          : p,
      ),
    }));
    return { exportId: id, state: next };
  }
}

@Controller("projects/:id/exports")
export class ExportsController {
  constructor(private readonly exportsService: ExportsService) {}

  @Post()
  create(
    @Param("id") projectId: string,
    @Body()
    body: { selection: ExportSelectionKey[]; formats: ExportFormat[] },
  ) {
    return this.exportsService.create(projectId, body.selection, body.formats);
  }
}
