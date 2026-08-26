import { Module } from "@nestjs/common";
import { DbModule } from "../db/db.module";
import { BillingService } from "./billing.service";
import { STRIPE_CLIENT, stripeFromEnv } from "./stripe.client";

@Module({
  imports: [DbModule],
  providers: [
    BillingService,
    { provide: STRIPE_CLIENT, useFactory: stripeFromEnv },
  ],
  exports: [BillingService],
})
export class BillingModule {}
