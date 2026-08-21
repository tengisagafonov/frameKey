import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DbService } from "../db/db.service";
import { BrochurePdfService } from "./pdf.service";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const hasChrome =
  existsSync(CHROME) || Boolean(process.env.PDF_CHROME_PATH);

describe("BrochurePdfService", () => {
  let db: DbService;
  let dataDir: string;

  beforeAll(async () => {
    dataDir = mkdtempSync(join(tmpdir(), "framekey-pdf-"));
    db = new DbService(dataDir);
    await db.init();
  });

  afterAll(() => {
    rmSync(dataDir, { recursive: true, force: true });
  });

  it("refuses an unknown project", async () => {
    const svc = new BrochurePdfService(db);
    await expect(svc.render("prj-nope")).rejects.toThrow("No project");
  });

  it.runIf(hasChrome)(
    "renders a seeded project to a real PDF",
    async () => {
      const svc = new BrochurePdfService(db);
      const project = db.state.projects[0];
      const { name, pdf } = await svc.render(project.id);
      expect(name.endsWith(".pdf")).toBe(true);
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(pdf.length).toBeGreaterThan(10_000);
    },
    60_000,
  );
});
