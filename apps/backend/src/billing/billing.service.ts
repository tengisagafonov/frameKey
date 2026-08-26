import {
  BadGatewayException,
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
import { nowIso } from "../domain/time";
import { CREDIT_PACKS, packByKey, priceIdFor } from "./packs";
import { STRIPE_CLIENT } from "./stripe.client";
import type { StripeCheckout } from "./stripe.client";

export const SIGNUP_BONUS = 2;

/** Structural check: the Stripe SDK throws plain objects, not a class we import here. */
function isStripeError(error: unknown): error is { type: string; code?: string; message?: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    typeof (error as { type: unknown }).type === "string" &&
    String((error as { type: unknown }).type).startsWith("Stripe")
  );
}

/** Maps a thrown Stripe SDK error onto the spec's 400/502 contract. */
function mapStripeError(error: unknown): never {
  if (isStripeError(error)) {
    if (error.code === "resource_missing") {
      throw new BadRequestException("Unknown checkout session");
    }
    throw new BadGatewayException(error.message ?? "Stripe request failed");
  }
  throw error;
}

@Injectable()
export class BillingService {
  constructor(
    private readonly db: DbService,
    @Optional() @Inject(STRIPE_CLIENT) private readonly stripe: StripeCheckout | null,
  ) {}

  getAccount(userId: string): BillingAccount {
    const existing = this.db.globalState.accounts.find((a) => a.userId === userId);
    if (existing) return existing;
    const account: BillingAccount = {
      userId,
      credits: SIGNUP_BONUS,
      fulfilledSessionIds: [],
      purchases: [],
    };
    this.db.mutateGlobal((s) => ({ ...s, accounts: [...s.accounts, account] }));
    return account;
  }

  packs() {
    return CREDIT_PACKS;
  }

  async createCheckout(
    userId: string,
    packKey: string,
    requestOrigin?: string,
  ): Promise<{ url: string }> {
    const stripe = this.requireStripe();
    const pack = packByKey(packKey);
    if (!pack) throw new BadRequestException(`Unknown pack ${packKey}`);
    const price = priceIdFor(pack.key);
    if (!price) throw new ServiceUnavailableException("Billing is not configured");
    // Send the buyer back to the origin they bought from (the app may be
    // served on several local ports); anything unrecognised falls back to
    // the configured frontend.
    const origin =
      requestOrigin && /^https?:\/\/localhost:\d+$/.test(requestOrigin)
        ? requestOrigin
        : (process.env.FRONTEND_URL ?? "http://localhost:5173");
    let session: Awaited<ReturnType<typeof stripe.checkout.sessions.create>>;
    try {
      session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [{ price, quantity: 1 }],
        metadata: { userId, packKey: pack.key, credits: String(pack.credits) },
        success_url: `${origin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/billing`,
      });
    } catch (error) {
      mapStripeError(error);
    }
    if (!session.url) throw new ServiceUnavailableException("Stripe returned no checkout URL");
    return { url: session.url };
  }

  /** Idempotent: a session grants its credits at most once, ever. */
  async confirm(userId: string, sessionId: string): Promise<BillingAccount> {
    const stripe = this.requireStripe();
    let session: Awaited<ReturnType<typeof stripe.checkout.sessions.retrieve>>;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId);
    } catch (error) {
      mapStripeError(error);
    }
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
    // Idempotency depends on no `await` between this check and the mutate
    // below: this window must stay synchronous, or two concurrent confirms
    // for the same session could both pass the check and double-fulfill.
    if (account.fulfilledSessionIds.includes(sessionId)) return account;
    const next = this.db.mutateGlobal((s) => ({
      ...s,
      accounts: s.accounts.map((a) =>
        a.userId === userId
          ? {
              ...a,
              credits: a.credits + credits,
              fulfilledSessionIds: [...a.fulfilledSessionIds, sessionId],
              purchases: [
                ...a.purchases,
                {
                  sessionId,
                  packKey: session.metadata?.packKey ?? "unknown",
                  credits,
                  at: nowIso(),
                },
              ],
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
    this.db.mutateGlobal((s) => ({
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
