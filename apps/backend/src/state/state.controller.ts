import { Controller, Get } from "@nestjs/common";
import { GenerationService } from "../generation/generation.service";

@Controller("state")
export class StateController {
  constructor(private readonly generation: GenerationService) {}

  /**
   * The whole prototype state in one read. Finished generation runs are
   * settled first, so the snapshot is always truthful.
   */
  @Get()
  state() {
    return this.generation.reconcile();
  }
}
