import { Module } from "@nestjs/common";
import { BillingModule } from "../billing/billing.module";
import { GeoService } from "./geo.service";
import { ProjectsController } from "./projects.controller";
import { ProjectsService } from "./projects.service";

@Module({
  imports: [BillingModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, GeoService],
  exports: [ProjectsService, GeoService],
})
export class ProjectsModule {}
