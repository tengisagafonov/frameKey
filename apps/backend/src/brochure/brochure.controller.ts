import {
  Body,
  Controller,
  Get,
  Injectable,
  NotFoundException,
  Param,
  Patch,
  Post,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import type { BrochureDoc } from "../shared";
import { DbService, DbState } from "../db/db.service";
import { BrochurePdfService } from "./pdf.service";

@Injectable()
export class BrochureService {
  constructor(private readonly db: DbService) {}

  togglePage(projectId: string, pageId: string): DbState {
    return this.db.mutate((s) => ({
      ...s,
      brochures: s.brochures.map((b) =>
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
  }

  setTemplate(projectId: string, template: BrochureDoc["template"]): DbState {
    return this.db.mutate((s) => ({
      ...s,
      brochures: s.brochures.map((b) =>
        b.projectId === projectId ? { ...b, template } : b,
      ),
    }));
  }

  /**
   * Re-lays a page out with the next photos from the project's pool, so each
   * click visibly changes the page. Pages without photos have nothing to
   * vary — the caller is told so instead of pretending.
   */
  regeneratePage(
    projectId: string,
    pageId: string,
  ): { state: DbState; changed: boolean } {
    const brochure = this.db.state.brochures.find(
      (b) => b.projectId === projectId,
    );
    const page = brochure?.pages.find((p) => p.id === pageId);
    if (!brochure || !page) {
      throw new NotFoundException(`No brochure page ${pageId}`);
    }

    const wants =
      page.kind === "gallery" ? 4 : page.kind === "cover" || page.kind === "overview" ? 1 : 0;
    const pool = this.db.state.photos
      .filter(
        (p) =>
          p.projectId === projectId &&
          !p.hidden &&
          p.category !== "floor-plan",
      )
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => p.id);

    if (wants === 0 || pool.length === 0) {
      return { state: this.db.state, changed: false };
    }

    // Rotate: start right after the first photo currently on the page.
    const anchor = pool.indexOf(page.photoIds[0] ?? "");
    const start = anchor === -1 ? 0 : (anchor + wants) % pool.length;
    const next = Array.from(
      { length: Math.min(wants, pool.length) },
      (_, i) => pool[(start + i) % pool.length],
    );

    const changed = next.join() !== page.photoIds.join();
    const state = this.db.mutate((s) => ({
      ...s,
      brochures: s.brochures.map((b) =>
        b.projectId === projectId
          ? {
              ...b,
              pages: b.pages.map((p) =>
                p.id === pageId ? { ...p, photoIds: next } : p,
              ),
            }
          : b,
      ),
    }));
    return { state, changed };
  }
}

@Controller("projects/:id/brochure")
export class BrochureController {
  constructor(
    private readonly brochure: BrochureService,
    private readonly pdf: BrochurePdfService,
  ) {}

  @Get("pdf")
  async download(@Param("id") projectId: string, @Res() res: Response) {
    const { name, pdf } = await this.pdf.render(projectId);
    res
      .set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}"`,
      })
      .send(pdf);
  }

  @Post("pages/:pageId/toggle")
  toggle(@Param("id") projectId: string, @Param("pageId") pageId: string) {
    return { state: this.brochure.togglePage(projectId, pageId) };
  }

  @Post("pages/:pageId/regenerate")
  regenerate(@Param("id") projectId: string, @Param("pageId") pageId: string) {
    return this.brochure.regeneratePage(projectId, pageId);
  }

  @Patch()
  setTemplate(
    @Param("id") projectId: string,
    @Body() body: { template: BrochureDoc["template"] },
  ) {
    return { state: this.brochure.setTemplate(projectId, body.template) };
  }
}
