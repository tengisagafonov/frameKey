import { Module } from "@nestjs/common";
import { GeoService } from "./geo.service";
import { ProjectsController } from "./projects.controller";
import { ProjectsService } from "./projects.service";

@Module({
  controllers: [ProjectsController],
  providers: [ProjectsService, GeoService],
  exports: [ProjectsService, GeoService],
})
export class ProjectsModule {}
