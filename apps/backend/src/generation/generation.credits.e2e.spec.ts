import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module";
import { DbService } from "../db/db.service";
import { AUTH_OPTIONS } from "../auth/auth.options";

const ISSUER = "https://example.supabase.co/auth/v1";

describe("API generation credits (e2e)", () => {
  let app: INestApplication;
  let dataDir: string;
  let privateKey: CryptoKey;
  let jwk: Record<string, unknown> & { kid: string };

  async function tokenFor(subject: string): Promise<string> {
    return new SignJWT({ email: `${subject}@example.com` })
      .setProtectedHeader({ alg: "ES256", kid: jwk.kid })
      .setIssuer(ISSUER)
      .setSubject(subject)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
  }

  beforeAll(async () => {
    const keyPair = await generateKeyPair("ES256");
    privateKey = keyPair.privateKey;
    const publicJwk = await exportJWK(keyPair.publicKey);
    jwk = { ...publicJwk, kid: "test-key" };

    dataDir = mkdtempSync(join(tmpdir(), "framekey-generation-credits-e2e-"));
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_OPTIONS)
      .useValue({ issuer: ISSUER, getKey: createLocalJWKSet({ keys: [jwk] }) })
      .overrideProvider(DbService)
      .useValue(new DbService(dataDir))
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  it("consumes one credit per generation and 402s at zero", async () => {
    const token = await tokenFor("user-gen-1");

    const state = await request(app.getHttpServer())
      .get("/api/state")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    const projectId = state.body.projects[0].id;

    const start = () =>
      request(app.getHttpServer())
        .post(`/api/projects/${projectId}/generation`)
        .set("Authorization", `Bearer ${token}`);

    await start().expect(201); // credit 2 → 1
    await start().expect(201); // credit 1 → 0
    const blocked = await start().expect(402);
    expect(blocked.body.code).toBe("NO_CREDITS");

    const billing = await request(app.getHttpServer())
      .get("/api/billing")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(billing.body.credits).toBe(0);
  });

  it("does not burn a credit on an unknown project", async () => {
    const token = await tokenFor("user-gen-2");

    await request(app.getHttpServer())
      .post("/api/projects/nope/generation")
      .set("Authorization", `Bearer ${token}`)
      .expect(404);
    const billing = await request(app.getHttpServer())
      .get("/api/billing")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(billing.body.credits).toBe(2);
  });
});
