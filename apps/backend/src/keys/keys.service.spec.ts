import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DbService } from "../db/db.service";
import { KeysService } from "./keys.service";

describe("KeysService", () => {
  let dir: string;
  let db: DbService;
  let service: KeysService;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "framekey-keys-"));
    db = new DbService(dir);
    await db.init();
    service = new KeysService(db);
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.FAL_KEY;
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.FAL_KEY;
  });

  it("resolves to the env default when the user has no custom key", () => {
    process.env.OPENROUTER_API_KEY = "env-or";
    expect(service.resolve("u1", "openrouter")).toBe("env-or");
    expect(service.resolve(undefined, "openrouter")).toBe("env-or");
  });

  it("prefers the user's own key over the env default", () => {
    process.env.FAL_KEY = "env-fal";
    service.set("u1", { falKey: "my-fal-123" });
    expect(service.resolve("u1", "fal")).toBe("my-fal-123");
    expect(service.resolve("u2", "fal")).toBe("env-fal");
  });

  it("clears a key with an empty string and falls back to env", () => {
    process.env.FAL_KEY = "env-fal";
    service.set("u1", { falKey: "my-fal-123" });
    service.set("u1", { falKey: "" });
    expect(service.resolve("u1", "fal")).toBe("env-fal");
  });

  it("returns a masked status, never the key itself", () => {
    service.set("u1", { openrouterKey: "sk-or-verysecret9876" });
    const status = service.status("u1");
    expect(status.openrouter.custom).toBe(true);
    expect(status.openrouter.last4).toBe("9876");
    expect(JSON.stringify(status)).not.toContain("verysecret");
    expect(status.fal.custom).toBe(false);
  });

  it("persists keys in the global store keyed by user", () => {
    service.set("u1", { openrouterKey: "a1", falKey: "b2" });
    service.set("u1", { openrouterKey: "a3" });
    expect(db.globalState.userKeys).toEqual([
      { userId: "u1", openrouterKey: "a3", falKey: "b2" },
    ]);
  });
});
