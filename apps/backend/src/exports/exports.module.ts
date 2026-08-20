import { Module } from "@nestjs/common";
import { ExportsController, ExportsService } from "./exports.controller";

@Module({
  controllers: [ExportsController],
  providers: [ExportsService],
})
export class ExportsModule {}
