import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import type { NewProjectInput, Project } from "../shared";
import { DbService } from "../db/db.service";
import { GeoService } from "./geo.service";
import { ProjectsService } from "./projects.service";

@Controller("projects")
export class ProjectsController {
  constructor(
    private readonly projects: ProjectsService,
    private readonly db: DbService,
    private readonly geo: GeoService,
  ) {}

  @Post(":id/geocode")
  async geocode(@Param("id") id: string) {
    return { state: await this.geo.ensureCoords(id) };
  }

  @Get()
  list() {
    return this.db.state.projects;
  }

  @Get(":id")
  one(@Param("id") id: string) {
    const project = this.db.state.projects.find((p) => p.id === id);
    if (!project) throw new NotFoundException(`No project ${id}`);
    return project;
  }

  @Post()
  create(@Body() body: { input: NewProjectInput }) {
    return this.projects.create(body.input);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() patch: Partial<Project>) {
    return { state: this.projects.update(id, patch) };
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return { state: this.projects.delete(id) };
  }
}
