import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  Optional,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { BillingAccount } from "../shared";
import { DbService } from "../db/db.service";
import { CREDIT_PACKS, packByKey, priceIdFor } from "./packs";
import { STRIPE_CLIENT } from "./stripe.client";
import type { StripeCheckout } from "./stripe.client";

export const SIGNUP_BONUS = 2;

@Injectable()
export class BillingService {
  constructor(
    private readonly db: DbService,
    @Optional() @Inject(STRIPE_CLIENT) private readonly stripe: StripeCheckout | null,
  ) {}

  getAccount(userId: string): BillingAccount {
    const existing = this.db.state.accounts.find((a) => a.userId === userId);
    if (existing) return existing;
    const account: BillingAccount = {
      userId,
      credits: SIGNUP_BONUS,
      fulfilledSessionIds: [],
    };
    this.db.mutate((s) => ({ ...s, accounts: [...s.accounts, account] }));
    return account;
  }

  packs() {
    return CREDIT_PACKS;
  }

  async createCheckout(userId: string, packKey: string): Promise<{ url: string }> {
    const stripe = this.requireStripe();
    const pack = packByKey(packKey);
    if (!pack) throw new BadRequestException(`Unknown pack ${packKey}`);
    const price = priceIdFor(pack.key);
    if (!price) throw new ServiceUnavailableException("Billing is not configured");
    const origin = process.env.FRONTEND_URL ?? "http://localhost:5173";
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price, quantity: 1 }],
      metadata: { userId, packKey: pack.key, credits: String(pack.credits) },
      success_url: `${origin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/billing`,
    });
    if (!session.url) throw new ServiceUnavailableException("Stripe returned no checkout URL");
    return { url: session.url };
  }

  /** Idempotent: a session grants its credits at most once, ever. */
  async confirm(userId: string, sessionId: string): Promise<BillingAccount> {
    const stripe = this.requireStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.userId !== userId) {
      throw new ForbiddenException("This purchase belongs to a different account");
    }
    if (session.payment_status !== "paid") {
      throw new BadRequestException("Payment has not completed");
    }
    const credits = Number(session.metadata?.credits);
    if (!Number.isFinite(credits) || credits <= 0) {
      throw new BadRequestException("Session carries no credit amount");
    }
    const account = this.getAccount(userId);
    if (account.fulfilledSessionIds.includes(sessionId)) return account;
    const next = this.db.mutate((s) => ({
      ...s,
      accounts: s.accounts.map((a) =>
        a.userId === userId
          ? {
              ...a,
              credits: a.credits + credits,
              fulfilledSessionIds: [...a.fulfilledSessionIds, sessionId],
            }
          : a,
      ),
    }));
    return next.accounts.find((a) => a.userId === userId)!;
  }

  consumeCredit(userId: string): void {
    const account = this.getAccount(userId);
    if (account.credits < 1) {
      throw new HttpException(
        { code: "NO_CREDITS", message: "You're out of credits — buy a pack to keep generating." },
        402,
      );
    }
    this.db.mutate((s) => ({
      ...s,
      accounts: s.accounts.map((a) =>
        a.userId === userId ? { ...a, credits: a.credits - 1 } : a,
      ),
    }));
  }

  private requireStripe(): StripeCheckout {
    if (!this.stripe) throw new ServiceUnavailableException("Billing is not configured");
    return this.stripe;
  }
}
