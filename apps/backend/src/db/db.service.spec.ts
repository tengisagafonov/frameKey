import { mkdtempSync, rmSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DbService } from "./db.service";

describe("DbService", () => {
  const dirs: string[] = [];

  function makeDir(): string {
    const dir = mkdtempSync(join(tmpdir(), "framekey-db-"));
    dirs.push(dir);
    return dir;
  }

  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("seeds the six demo projects on first boot", async () => {
    const db = new DbService(makeDir());
    await db.init();
    expect(db.state.projects).toHaveLength(6);
    expect(db.state.brandKit.companyName).toBe("Marlow & Finch");
  });

  it("persists mutations and reloads them in a new instance", async () => {
    const dir = makeDir();
    const db = new DbService(dir);
    await db.init();
    db.mutate((s) => ({
      ...s,
      projects: s.projects.map((p) => ({ ...p, name: `X ${p.name}` })),
    }));
    await db.flush();

    const reloaded = new DbService(dir);
    await reloaded.init();
    expect(reloaded.state.projects[0].name).toMatch(/^X /);
  });

  it("reset returns to seed data", async () => {
    const db = new DbService(makeDir());
    await db.init();
    db.mutate((s) => ({ ...s, projects: [] }));
    db.reset();
    expect(db.state.projects).toHaveLength(6);
  });

  it("uid produces unique prefixed ids", async () => {
    const db = new DbService(makeDir());
    await db.init();
    const a = db.uid("prj");
    const b = db.uid("prj");
    expect(a).toMatch(/^prj-/);
    expect(a).not.toBe(b);
  });

  it("defaults accounts to [] when loading a pre-billing db.json", async () => {
    const dir = mkdtempSync(join(tmpdir(), "framekey-db-accounts-"));
    const db1 = new DbService(dir);
    await db1.init();
    // Simulate an old snapshot: strip the accounts key and rewrite the file.
    const { accounts: _accounts, ...old } = db1.state;
    await writeFile(join(dir, "db.json"), JSON.stringify(old), "utf8");

    const db2 = new DbService(dir);
    await db2.init();
    expect(db2.state.accounts).toEqual([]);
    rmSync(dir, { recursive: true, force: true });
  });
});
