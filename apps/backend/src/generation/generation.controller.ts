import { Controller, NotFoundException, Param, Post } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.options";
import { BillingService } from "../billing/billing.service";
import { DbService } from "../db/db.service";
import { GenerationService } from "./generation.service";

@Controller("projects/:id/generation")
export class GenerationController {
  constructor(
    private readonly generation: GenerationService,
    private readonly billing: BillingService,
    private readonly db: DbService,
  ) {}

  @Post()
  start(@CurrentUser() user: AuthUser, @Param("id") projectId: string) {
    // 404 before 402 so a bad id never burns a credit.
    if (!this.db.state.projects.some((p) => p.id === projectId)) {
      throw new NotFoundException(`No project ${projectId}`);
    }
    this.billing.consumeCredit(user.userId);
    return { state: this.generation.start(projectId, user.userId) };
  }
}
