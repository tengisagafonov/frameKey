import {
  Body,
  Controller,
  Get,
  Injectable,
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

  @Patch()
  setTemplate(
    @Param("id") projectId: string,
    @Body() body: { template: BrochureDoc["template"] },
  ) {
    return { state: this.brochure.setTemplate(projectId, body.template) };
  }
}
