import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DbService } from "../db/db.service";
import { PhotoClassifyService } from "./classify.service";
import { PhotosService } from "./photos.service";
import { StorageService } from "./storage.service";

async function makeService(): Promise<{
  db: DbService;
  photos: PhotosService;
  dir: string;
}> {
  const dir = mkdtempSync(join(tmpdir(), "framekey-photos-"));
  const db = new DbService(dir);
  await db.init();
  return {
    db,
    photos: new PhotosService(db, new StorageService(), new PhotoClassifyService()),
    dir,
  };
}

describe("PhotosService", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0))
      rmSync(dir, { recursive: true, force: true });
  });

  async function setup() {
    const made = await makeService();
    dirs.push(made.dir);
    const projectId = made.db.state.projects[0].id;
    const ids = made.db.state.photos
      .filter((p) => p.projectId === projectId)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => p.id);
    return { ...made, projectId, ids };
  }

  it("seeds photos with grid-mechanics defaults", async () => {
    const { db } = await setup();
    const photo = db.state.photos[0];
    expect(photo.favorite).toBe(false);
    expect(photo.hidden).toBe(false);
    expect(photo.status).toBe("ready");
    expect(photo.name).toBeTruthy();
    expect(typeof photo.sortOrder).toBe("number");
  });

  it("patches favorite, hidden and name", async () => {
    const { photos, db, ids } = await setup();
    photos.patch(ids[0], { favorite: true, hidden: true, name: "Hero shot" });
    const photo = db.state.photos.find((p) => p.id === ids[0])!;
    expect(photo.favorite).toBe(true);
    expect(photo.hidden).toBe(true);
    expect(photo.name).toBe("Hero shot");
  });

  it("reorders a project's photos by explicit order", async () => {
    const { photos, db, projectId, ids } = await setup();
    const reversed = [...ids].reverse();
    photos.reorder(projectId, reversed);
    const after = db.state.photos
      .filter((p) => p.projectId === projectId)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => p.id);
    expect(after).toEqual(reversed);
  });

  it("rejects a reorder that misses photos", async () => {
    const { photos, projectId, ids } = await setup();
    expect(() => photos.reorder(projectId, ids.slice(1))).toThrow(
      /every photo/,
    );
  });

  it("bulk favorites and bulk hides", async () => {
    const { photos, db, projectId, ids } = await setup();
    await photos.bulk(projectId, ids.slice(0, 2), "favorite");
    await photos.bulk(projectId, ids.slice(0, 1), "hide");
    const byId = new Map(db.state.photos.map((p) => [p.id, p]));
    expect(byId.get(ids[0])!.favorite).toBe(true);
    expect(byId.get(ids[1])!.favorite).toBe(true);
    expect(byId.get(ids[0])!.hidden).toBe(true);
    expect(byId.get(ids[1])!.hidden).toBe(false);
  });

  it("bulk delete removes photos and promotes a new cover", async () => {
    const { photos, db, projectId, ids } = await setup();
    await photos.bulk(projectId, ids.slice(0, 1), "delete");
    const rest = db.state.photos.filter((p) => p.projectId === projectId);
    expect(rest.map((p) => p.id)).not.toContain(ids[0]);
    expect(rest.some((p) => p.isCover)).toBe(true);
  });

  it("revert clears edits and resets status", async () => {
    const { photos, db, ids } = await setup();
    photos.applyEdit(ids[0], "cleanup", "Remove clutter");
    await photos.revertEdits(ids[0]);
    const photo = db.state.photos.find((p) => p.id === ids[0])!;
    expect(photo.edits).toHaveLength(0);
    expect(photo.enhancedUrl).toBeUndefined();
    expect(photo.status).toBe("ready");
  });
});
