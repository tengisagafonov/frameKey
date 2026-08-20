import { Controller, Param, Post } from "@nestjs/common";
import { GenerationService } from "./generation.service";

@Controller("projects/:id/generation")
export class GenerationController {
  constructor(private readonly generation: GenerationService) {}

  @Post()
  start(@Param("id") projectId: string) {
    return { state: this.generation.start(projectId) };
  }
}
