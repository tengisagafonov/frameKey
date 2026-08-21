import { Module } from "@nestjs/common";
import { BrochureController, BrochureService } from "./brochure.controller";
import { BrochurePdfService } from "./pdf.service";

@Module({
  controllers: [BrochureController],
  providers: [BrochureService, BrochurePdfService],
})
export class BrochureModule {}
