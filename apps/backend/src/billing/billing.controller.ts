import { Body, Controller, Get, Headers, Post } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.options";
import { BillingService } from "./billing.service";

@Controller("billing")
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser) {
    const account = this.billing.getAccount(user.userId);
    return {
      credits: account.credits,
      purchases: account.purchases,
      packs: this.billing.packs(),
    };
  }

  @Post("checkout")
  checkout(
    @CurrentUser() user: AuthUser,
    @Body() body: { pack: string },
    @Headers("origin") origin?: string,
  ) {
    return this.billing.createCheckout(user.userId, body.pack, origin);
  }

  @Post("confirm")
  async confirm(@CurrentUser() user: AuthUser, @Body() body: { sessionId: string }) {
    const account = await this.billing.confirm(user.userId, body.sessionId);
    return { credits: account.credits };
  }
}
