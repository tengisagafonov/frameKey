import { Module } from "@nestjs/common";
import { DbModule } from "../db/db.module";
import { BillingController } from "./billing.controller";
import { BillingService } from "./billing.service";
import { STRIPE_CLIENT, stripeFromEnv } from "./stripe.client";

@Module({
  imports: [DbModule],
  controllers: [BillingController],
  providers: [
    BillingService,
    { provide: STRIPE_CLIENT, useFactory: stripeFromEnv },
  ],
  exports: [BillingService],
})
export class BillingModule {}
