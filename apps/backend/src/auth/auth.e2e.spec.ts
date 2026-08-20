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
import { AUTH_OPTIONS } from "./auth.options";

const ISSUER = "https://example.supabase.co/auth/v1";

describe("API auth (e2e)", () => {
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

    dataDir = mkdtempSync(join(tmpdir(), "framekey-auth-e2e-"));
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_OPTIONS)
      .useValue({ issuer: ISSUER, getKey: createLocalJWKSet({ keys: [jwk] }) })
      .overrideProvider(DbService)
      .useValue(new DbService(dataDir))
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  it("rejects a request without a token", async () => {
    await request(app.getHttpServer()).get("/state").expect(401);
  });

  it("rejects the health endpoint too — no public routes", async () => {
    await request(app.getHttpServer()).get("/health").expect(401);
  });

  it("accepts a request with a valid token", async () => {
    const res = await request(app.getHttpServer())
      .get("/state")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.projects).toBeDefined();
  });
});
