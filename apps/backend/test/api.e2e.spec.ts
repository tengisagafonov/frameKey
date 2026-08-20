import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TOTAL_DURATION } from "@framekey/shared";
import { AppModule } from "../src/app.module";
import { AUTH_OPTIONS } from "../src/auth/auth.options";
import { DbService } from "../src/db/db.service";

// 1x1 transparent PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

describe("API e2e", () => {
  let app: INestApplication;
  let db: DbService;
  let dataDir: string;
  let token: string;

  const ISSUER = "https://example.supabase.co/auth/v1";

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

    dataDir = mkdtempSync(join(tmpdir(), "framekey-e2e-"));
    db = new DbService(dataDir);
    await db.init();

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AUTH_OPTIONS)
      .useValue({ issuer: ISSUER, getKey: createLocalJWKSet({ keys: [jwk] }) })
      .overrideProvider(DbService)
      .useValue(db)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  const input = {
    name: "1 Test Lane",
    address: "Test Lane, London N1",
    propertyType: "house",
    listingType: "sale",
    price: 500000,
    bedrooms: 3,
    bathrooms: 2,
    floorAreaSqFt: 1200,
    keyFeatures: ["Garden"],
    notes: "",
    package: "recommended",
    outputs: [
      "enhanced-photos",
      "main-description",
      "social-captions",
      "instagram-carousel",
      "instagram-stories",
      "social-posts",
      "brochure",
    ],
    settings: { tone: "professional", visualStyle: "minimal" },
  };

  let projectId: string;
  let photoId: string;

  it("GET /api/state returns the seeded snapshot", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/state")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.projects).toHaveLength(6);
    expect(res.body.brandKit.companyName).toBe("Marlow & Finch");
  });

  it("POST /api/projects creates a draft project", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/projects")
      .set("Authorization", `Bearer ${token}`)
      .send({ input })
      .expect(201);
    projectId = res.body.projectId;
    const project = res.body.state.projects.find((p: any) => p.id === projectId);
    expect(project.status).toBe("draft");
    expect(project.settings.language).toBe("English (UK)");
  });

  it("POST /api/projects/:id/photos uploads a photo which becomes cover", async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/projects/${projectId}/photos`)
      .set("Authorization", `Bearer ${token}`)
      .field(
        "meta",
        JSON.stringify([
          { category: "kitchen", width: 1400, height: 933, name: "kitchen-01.png" },
        ]),
      )
      .attach("files", PNG, "kitchen-01.png")
      .expect(201);

    const photos = res.body.state.photos.filter(
      (p: any) => p.projectId === projectId,
    );
    expect(photos).toHaveLength(1);
    photoId = photos[0].id;
    expect(photos[0].originalUrl).toMatch(/^\/uploads\//);
    expect(photos[0].isCover).toBe(true);
    expect(photos[0].category).toBe("kitchen");
  });

  it("PATCH /api/photos/:id updates category and rotation", async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/photos/${photoId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ category: "bedroom", rotate: true })
      .expect(200);
    const photo = res.body.state.photos.find((p: any) => p.id === photoId);
    expect(photo.category).toBe("bedroom");
    expect(photo.rotation).toBe(90);
  });

  it("photo edits can be applied and reverted", async () => {
    let res = await request(app.getHttpServer())
      .post(`/api/photos/${photoId}/edits`)
      .set("Authorization", `Bearer ${token}`)
      .send({ kind: "cleanup", label: "Remove clutter" })
      .expect(201);
    let photo = res.body.state.photos.find((p: any) => p.id === photoId);
    expect(photo.enhancedUrl).toBe(photo.originalUrl);
    expect(photo.edits).toHaveLength(1);

    res = await request(app.getHttpServer())
      .delete(`/api/photos/${photoId}/edits`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    photo = res.body.state.photos.find((p: any) => p.id === photoId);
    expect(photo.enhancedUrl).toBeUndefined();
    expect(photo.edits).toHaveLength(0);
  });

  it("generation runs and settles into assets", async () => {
    let res = await request(app.getHttpServer())
      .post(`/api/projects/${projectId}/generation`)
      .set("Authorization", `Bearer ${token}`)
      .expect(201);
    let project = res.body.state.projects.find((p: any) => p.id === projectId);
    expect(project.status).toBe("generating");

    // Rewind the job start so the run is already over, then read state.
    db.mutate((s) => ({
      ...s,
      jobs: s.jobs.map((j) =>
        j.projectId === projectId
          ? {
              ...j,
              startedAt: new Date(
                Date.now() - (TOTAL_DURATION + 5) * 1000,
              ).toISOString(),
            }
          : j,
      ),
    }));

    res = await request(app.getHttpServer())
      .get("/api/state")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    project = res.body.state?.projects?.find((p: any) => p.id === projectId) ??
      res.body.projects.find((p: any) => p.id === projectId);
    expect(["ready", "needs-review"]).toContain(project.status);
    const copy = (res.body.copyAssets ?? res.body.state.copyAssets).filter(
      (c: any) => c.projectId === projectId,
    );
    expect(copy.length).toBeGreaterThan(0);
    const job = (res.body.jobs ?? res.body.state.jobs).find(
      (j: any) => j.projectId === projectId,
    );
    expect(job.settledAt).toBeTruthy();
  });

  it("copy text edits keep history capped at 10", async () => {
    const state = db.state;
    const asset = state.copyAssets.find(
      (c) => c.projectId === projectId && c.kind === "main-description",
    )!;

    let last: any;
    for (let i = 1; i <= 12; i++) {
      last = await request(app.getHttpServer())
        .post(`/api/copy/${asset.id}/text`)
        .set("Authorization", `Bearer ${token}`)
        .send({ text: `Edited version ${i}`, reason: "Edited by you" })
        .expect(201);
    }
    const updated = last.body.state.copyAssets.find((c: any) => c.id === asset.id);
    expect(updated.history.length).toBeLessThanOrEqual(10);
    expect(updated.history[0].text).toBe("Edited version 11");
  });

  it("social story retry keeps failing while the photo is too small", async () => {
    const story = db.state.socialAssets.find(
      (s) => s.projectId === "prj-elmfield-road" && s.status === "failed",
    )!;
    const res = await request(app.getHttpServer())
      .post(`/api/social/${story.id}/retry`)
      .set("Authorization", `Bearer ${token}`)
      .expect(201);
    const after = res.body.state.socialAssets.find((s: any) => s.id === story.id);
    expect(after.status).toBe("failed");
  });

  it("exports are created with a file count and share token", async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/projects/${projectId}/exports`)
      .set("Authorization", `Bearer ${token}`)
      .send({ selection: ["enhanced-photos", "listing-copy"], formats: ["zip"] })
      .expect(201);
    const exp = res.body.state.exports.find(
      (e: any) => e.id === res.body.exportId,
    );
    expect(exp.shareToken).toMatch(/^fk-/);
    expect(exp.fileCount).toBeGreaterThan(0);
    const project = res.body.state.projects.find((p: any) => p.id === projectId);
    expect(project.status).toBe("exported");
  });

  it("brand kit can be patched and demo reset restores the seed", async () => {
    let res = await request(app.getHttpServer())
      .patch("/api/brand-kit")
      .set("Authorization", `Bearer ${token}`)
      .send({ companyName: "Acme Estates" })
      .expect(200);
    expect(res.body.state.brandKit.companyName).toBe("Acme Estates");

    res = await request(app.getHttpServer())
      .post("/api/demo/reset")
      .set("Authorization", `Bearer ${token}`)
      .expect(201);
    expect(res.body.state.brandKit.companyName).toBe("Marlow & Finch");
    expect(res.body.state.projects).toHaveLength(6);
  });
});
