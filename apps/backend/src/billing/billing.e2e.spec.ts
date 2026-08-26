import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import type Stripe from "stripe";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module";
import { DbService } from "../db/db.service";
import { AUTH_OPTIONS } from "../auth/auth.options";
import { STRIPE_CLIENT } from "./stripe.client";
import type { StripeCheckout } from "./stripe.client";

const ISSUER = "https://example.supabase.co/auth/v1";

function fakeStripe(overrides: Partial<Stripe.Checkout.Session> = {}) {
  const session = {
    id: "cs_test_1",
    url: "https://checkout.stripe.test/cs_test_1",
    payment_status: "paid",
    metadata: { userId: "user-1", packKey: "starter", credits: "5" },
    ...overrides,
  } as unknown as Stripe.Checkout.Session;
  return {
    client: {
      checkout: {
        sessions: {
          create: async () => session,
          retrieve: async () => session,
        },
      },
    } satisfies StripeCheckout,
  };
}

describe("API billing (e2e)", () => {
  let app: INestApplication;
  let dataDir: string;
  let token: string;

  beforeAll(async () => {
    const { publicKey, privateKey } = await generateKeyPair("ES256");
    const jwk = await exportJWK(publicKey);
    jwk.kid = "test-key";
    token = await new SignJWT({ email: "agent@example.com" })
      .setProtectedHeader({ alg: "ES256", kid: "test-key" })
      .setIssuer(ISSUER)
      .setSubject("user-1")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);

    dataDir = mkdtempSync(join(tmpdir(), "framekey-billing-e2e-"));
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_OPTIONS)
      .useValue({ issuer: ISSUER, getKey: createLocalJWKSet({ keys: [jwk] }) })
      .overrideProvider(DbService)
      .useValue(new DbService(dataDir))
      .overrideProvider(STRIPE_CLIENT)
      .useValue(fakeStripe().client)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  afterEach(() => {
    delete process.env.STRIPE_PRICE_STARTER;
    delete process.env.STRIPE_PRICE_STANDARD;
    delete process.env.STRIPE_PRICE_AGENCY;
  });

  it("rejects unauthenticated billing reads", async () => {
    await request(app.getHttpServer()).get("/api/billing").expect(401);
  });

  it("returns balance and packs for a fresh user", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/billing")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.credits).toBe(2);
    expect(res.body.packs.map((p: { key: string }) => p.key)).toEqual([
      "starter",
      "standard",
      "agency",
    ]);
  });

  it("creates a checkout and confirms it", async () => {
    process.env.STRIPE_PRICE_STARTER = "price_starter_test";
    const checkout = await request(app.getHttpServer())
      .post("/api/billing/checkout")
      .set("Authorization", `Bearer ${token}`)
      .send({ pack: "starter" })
      .expect(201);
    expect(checkout.body.url).toContain("checkout.stripe.test");

    const confirm = await request(app.getHttpServer())
      .post("/api/billing/confirm")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: "cs_test_1" })
      .expect(201);
    expect(confirm.body.credits).toBe(7);
  });
});
