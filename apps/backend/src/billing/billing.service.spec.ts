import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DbService } from "../db/db.service";
import { BillingService } from "./billing.service";
import type { StripeCheckout } from "./stripe.client";

function fakeStripe(overrides: Partial<Stripe.Checkout.Session> = {}) {
  const created: Stripe.Checkout.SessionCreateParams[] = [];
  const session = {
    id: "cs_test_1",
    url: "https://checkout.stripe.test/cs_test_1",
    payment_status: "paid",
    metadata: { userId: "user-1", packKey: "starter", credits: "5" },
    ...overrides,
  } as unknown as Stripe.Checkout.Session;
  return {
    created,
    client: {
      checkout: {
        sessions: {
          create: async (params: Stripe.Checkout.SessionCreateParams) => {
            created.push(params);
            return session;
          },
          retrieve: async () => session,
        },
      },
    } satisfies StripeCheckout,
  };
}

describe("BillingService", () => {
  const dirs: string[] = [];
  let db: DbService;
  let fake: ReturnType<typeof fakeStripe>;
  let service: BillingService;

  beforeEach(async () => {
    const dir = mkdtempSync(join(tmpdir(), "framekey-billing-"));
    dirs.push(dir);
    db = new DbService(dir);
    await db.init();
    fake = fakeStripe();
    service = new BillingService(db, fake.client);
  });

  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
    delete process.env.STRIPE_PRICE_STARTER;
    delete process.env.STRIPE_PRICE_STANDARD;
    delete process.env.STRIPE_PRICE_AGENCY;
  });

  it("lazily creates an account with the signup bonus", () => {
    expect(service.getAccount("user-1").credits).toBe(2);
    expect(db.state.accounts).toHaveLength(1);
  });

  it("creates a checkout session for the pack's price with metadata", async () => {
    process.env.STRIPE_PRICE_STARTER = "price_starter_test";
    const { url } = await service.createCheckout("user-1", "starter");
    expect(url).toBe("https://checkout.stripe.test/cs_test_1");
    const params = fake.created[0];
    expect(params.line_items).toEqual([{ price: "price_starter_test", quantity: 1 }]);
    expect(params.metadata).toMatchObject({ userId: "user-1", packKey: "starter", credits: "5" });
    expect(params.mode).toBe("payment");
  });

  it("rejects an unknown pack", async () => {
    await expect(service.createCheckout("user-1", "mega")).rejects.toMatchObject({ status: 400 });
  });

  it("sends the buyer back to the localhost origin they bought from", async () => {
    process.env.STRIPE_PRICE_STARTER = "price_starter_test";
    await service.createCheckout("user-1", "starter", "http://localhost:5174");
    expect(fake.created[0].success_url).toBe(
      "http://localhost:5174/billing/success?session_id={CHECKOUT_SESSION_ID}",
    );
    expect(fake.created[0].cancel_url).toBe("http://localhost:5174/billing");
  });

  it("falls back to the configured frontend for a non-localhost origin", async () => {
    process.env.STRIPE_PRICE_STARTER = "price_starter_test";
    await service.createCheckout("user-1", "starter", "https://evil.example.com");
    expect(fake.created[0].success_url).toContain("http://localhost:5173/billing/success");
  });

  it("confirm grants credits exactly once per session", async () => {
    expect((await service.confirm("user-1", "cs_test_1")).credits).toBe(7);
    const again = await service.confirm("user-1", "cs_test_1");
    expect(again.credits).toBe(7);
    expect(again.purchases).toHaveLength(1);
    expect(again.purchases[0]).toMatchObject({
      sessionId: "cs_test_1",
      packKey: "starter",
      credits: 5,
    });
  });

  it("confirm rejects an unpaid session", async () => {
    const unpaid = fakeStripe({ payment_status: "unpaid" });
    service = new BillingService(db, unpaid.client);
    await expect(service.confirm("user-1", "cs_test_1")).rejects.toMatchObject({ status: 400 });
  });

  it("confirm rejects another user's session", async () => {
    await expect(service.confirm("user-2", "cs_test_1")).rejects.toMatchObject({ status: 403 });
  });

  it("confirm maps an unknown Stripe session to 400", async () => {
    service = new BillingService(db, {
      checkout: {
        sessions: {
          create: async () => {
            throw new Error("not used");
          },
          retrieve: async () => {
            throw {
              type: "StripeInvalidRequestError",
              code: "resource_missing",
              message: "No such checkout.session: 'cs_missing'",
            };
          },
        },
      },
    });
    await expect(service.confirm("user-1", "cs_missing")).rejects.toMatchObject({ status: 400 });
  });

  it("confirm maps a Stripe API failure to 502", async () => {
    service = new BillingService(db, {
      checkout: {
        sessions: {
          create: async () => {
            throw new Error("not used");
          },
          retrieve: async () => {
            throw { type: "StripeAPIError", message: "Stripe is having issues" };
          },
        },
      },
    });
    await expect(service.confirm("user-1", "cs_test_1")).rejects.toMatchObject({ status: 502 });
  });

  it("consumeCredit decrements and 402s at zero", () => {
    service.consumeCredit("user-1");
    service.consumeCredit("user-1");
    expect(() => service.consumeCredit("user-1")).toThrowError(
      expect.objectContaining({ status: 402 }),
    );
    expect(service.getAccount("user-1").credits).toBe(0);
  });
});
