import { Module } from "@nestjs/common";
import { BrochureController, BrochureService } from "./brochure.controller";

@Module({
  controllers: [BrochureController],
  providers: [BrochureService],
})
export class BrochureModule {}
