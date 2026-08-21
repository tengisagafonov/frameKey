import { existsSync } from "node:fs";
import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { CopyAsset, Photo, Project } from "../shared";
import { formatArea, formatProjectPrice } from "../shared";
import { LISTING_TYPE_LABELS, PROPERTY_TYPE_LABELS } from "../shared";
import { DbService } from "../db/db.service";
import { photoDataUrl } from "../generation/media";

/**
 * Renders the brochure as a real A4 PDF: an HTML template printed through the
 * system's Chrome. No bundled browser — the machine's own install is used,
 * overridable with PDF_CHROME_PATH.
 */

const CHROME_CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
];

function chromePath(): string | null {
  const fromEnv = process.env.PDF_CHROME_PATH;
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  return CHROME_CANDIDATES.find((p) => existsSync(p)) ?? null;
}

function esc(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function paragraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${esc(p.trim()).replaceAll("\n", "<br>")}</p>`)
    .join("");
}

function selectedText(copy: CopyAsset | undefined): string {
  if (!copy) return "";
  const variant =
    copy.variants.find((v) => v.id === copy.selectedVariantId) ??
    copy.variants[0];
  return variant?.text ?? "";
}

function src(photo: Photo): string {
  const url = photo.enhancedUrl ?? photo.originalUrl;
  return photoDataUrl(url) ?? url;
}

@Injectable()
export class BrochurePdfService {
  constructor(private readonly db: DbService) {}

  private buildHtml(project: Project): string {
    const state = this.db.state;
    const brochure = state.brochures.find((b) => b.projectId === project.id);
    const photosById = new Map(
      state.photos
        .filter((p) => p.projectId === project.id)
        .map((p) => [p.id, p]),
    );

    const includedIds = (brochure?.pages ?? [])
      .filter((p) => p.included)
      .flatMap((p) => p.photoIds);
    const photos = [...new Set(includedIds)]
      .map((id) => photosById.get(id))
      .filter((p): p is Photo => Boolean(p));
    const gallery = photos.length
      ? photos
      : [...photosById.values()].filter((p) => p.category !== "floor-plan");

    const cover =
      gallery.find((p) => p.isCover) ?? gallery[0] ?? null;
    const rest = gallery.filter((p) => p !== cover).slice(0, 8);

    const description = selectedText(
      state.copyAssets.find(
        (c) => c.projectId === project.id && c.kind === "main-description",
      ),
    );
    const highlights = selectedText(
      state.copyAssets.find(
        (c) => c.projectId === project.id && c.kind === "highlights",
      ),
    );
    const brand = state.brandKit;

    const facts = [
      [PROPERTY_TYPE_LABELS[project.propertyType], "Type"],
      [LISTING_TYPE_LABELS[project.listingType], "Listing"],
      [formatProjectPrice(project), "Price"],
      project.bedrooms ? [String(project.bedrooms), "Bedrooms"] : null,
      project.bathrooms ? [String(project.bathrooms), "Bathrooms"] : null,
      project.floorAreaSqFt
        ? [formatArea(project.floorAreaSqFt), "Floor area"]
        : null,
    ].filter((f): f is [string, string] => f !== null);

    return `<!doctype html><html><head><meta charset="utf-8"><style>
      * { margin: 0; box-sizing: border-box; }
      body { font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; color: #171717; }
      .page { width: 210mm; height: 296mm; page-break-after: always; overflow: hidden; position: relative; }
      .cover-img { width: 100%; height: 60%; object-fit: cover; display: block; }
      .cover-band { background: #20211f; color: #fff; height: 40%; padding: 14mm 16mm; }
      .overline { font-size: 9px; letter-spacing: 0.14em; text-transform: uppercase; color: #d9f45b; }
      h1 { font-size: 30px; font-weight: 800; text-transform: uppercase; margin: 5mm 0 2mm; line-height: 1.05; }
      .addr { color: rgba(255,255,255,0.72); font-size: 13px; }
      .price { margin-top: 6mm; font-size: 22px; font-weight: 700; }
      .body-page { padding: 16mm; }
      .facts { display: flex; gap: 10mm; border-bottom: 1px solid #dddcd6; padding-bottom: 6mm; margin-bottom: 8mm; flex-wrap: wrap; }
      .fact b { display: block; font-size: 14px; }
      .fact span { font-size: 9px; letter-spacing: 0.12em; text-transform: uppercase; color: #6b6b67; }
      .copy p { font-size: 11.5px; line-height: 1.65; margin-bottom: 4mm; max-width: 150mm; }
      h2 { font-size: 16px; text-transform: uppercase; margin-bottom: 5mm; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
      .grid img { width: 100%; height: 62mm; object-fit: cover; display: block; border-radius: 2mm; }
      .footer { position: absolute; bottom: 10mm; left: 16mm; right: 16mm; border-top: 1px solid #dddcd6; padding-top: 4mm; font-size: 9px; color: #6b6b67; display: flex; justify-content: space-between; }
      .legal { font-size: 8px; color: #6b6b67; margin-top: 6mm; max-width: 160mm; }
    </style></head><body>

    <div class="page">
      ${cover ? `<img class="cover-img" src="${src(cover)}">` : ""}
      <div class="cover-band" style="${cover ? "" : "height:100%"}">
        <div class="overline">${esc(brand.companyName || "Property brochure")}</div>
        <h1>${esc(project.name)}</h1>
        <div class="addr">${esc(project.address)}</div>
        <div class="price">${esc(formatProjectPrice(project))}</div>
      </div>
    </div>

    <div class="page body-page">
      <div class="facts">${facts
        .map(([v, l]) => `<div class="fact"><b>${esc(v)}</b><span>${l}</span></div>`)
        .join("")}</div>
      <div class="copy">${paragraphs(description || "Description will appear here once the campaign has been generated.")}</div>
      ${highlights ? `<div class="copy" style="margin-top:6mm">${paragraphs(highlights)}</div>` : ""}
      <div class="footer"><span>${esc(project.name)}</span><span>${esc(brand.companyName)}</span></div>
    </div>

    ${
      rest.length
        ? `<div class="page body-page"><h2>Gallery</h2><div class="grid">${rest
            .map((p) => `<img src="${src(p)}">`)
            .join("")}</div>
           <div class="footer"><span>${esc(project.name)}</span><span>${esc(brand.companyName)}</span></div></div>`
        : ""
    }

    <div class="page body-page">
      <h2>Arrange a viewing</h2>
      <div class="copy">
        <p><b>${esc(brand.agentName)}</b><br>${esc(brand.companyName)}</p>
        <p>${esc(brand.phone)}<br>${esc(brand.email)}<br>${esc(brand.website)}</p>
      </div>
      ${brand.legalDisclaimer ? `<div class="legal">${esc(brand.legalDisclaimer)}</div>` : ""}
      <div class="footer"><span>${esc(project.address)}</span><span>${esc(formatProjectPrice(project))}</span></div>
    </div>

    </body></html>`;
  }

  async render(projectId: string): Promise<{ name: string; pdf: Buffer }> {
    const project = this.db.state.projects.find((p) => p.id === projectId);
    if (!project) throw new NotFoundException(`No project ${projectId}`);

    const executablePath = chromePath();
    if (!executablePath) {
      throw new ServiceUnavailableException(
        "No Chrome install found for PDF rendering. Set PDF_CHROME_PATH.",
      );
    }

    const { launch } = await import("puppeteer-core");
    const browser = await launch({
      executablePath,
      headless: true,
      args: ["--no-sandbox", "--disable-gpu"],
    });
    try {
      const page = await browser.newPage();
      // Images are inlined as data URLs, so "load" is already everything.
      await page.setContent(this.buildHtml(project), {
        waitUntil: "load",
        timeout: 30_000,
      });
      const pdf = Buffer.from(
        await page.pdf({ format: "A4", printBackground: true }),
      );
      const name = `${project.name.replace(/[^\p{L}\p{N} -]/gu, "").trim() || "brochure"}.pdf`;
      return { name, pdf };
    } finally {
      await browser.close();
    }
  }
}
