import { Module } from "@nestjs/common";
import { BillingModule } from "../billing/billing.module";
import { KeysModule } from "../keys/keys.module";
import { GenerationController } from "./generation.controller";
import { GenerationService } from "./generation.service";

@Module({
  imports: [BillingModule, KeysModule],
  controllers: [GenerationController],
  providers: [GenerationService],
  exports: [GenerationService],
})
export class GenerationModule {}
