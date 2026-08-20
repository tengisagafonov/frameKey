import { Body, Controller, Injectable, Param, Patch, Post } from "@nestjs/common";
import type { BrochureDoc } from "@framekey/shared";
import { DbService, DbState } from "../db/db.service";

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
  constructor(private readonly brochure: BrochureService) {}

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
