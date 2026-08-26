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

  /**
   * The PDF mirrors the brochure the user configured: one A4 page per
   * included page of the brochure document, using that page's photos. A
   * project without a brochure gets the default cover/overview/gallery/agent
   * flow so the endpoint never 404s on older projects.
   */
  private buildHtml(project: Project): string {
    const state = this.db.state;
    const brochure = state.brochures.find((b) => b.projectId === project.id);
    const photosById = new Map(
      state.photos
        .filter((p) => p.projectId === project.id && !p.hidden)
        .map((p) => [p.id, p]),
    );
    const allPhotos = [...photosById.values()].filter(
      (p) => p.category !== "floor-plan",
    );
    const coverPhoto = allPhotos.find((p) => p.isCover) ?? allPhotos[0] ?? null;

    const pagePhotos = (page: { photoIds: string[] }): Photo[] =>
      page.photoIds
        .map((id) => photosById.get(id))
        .filter((p): p is Photo => Boolean(p));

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

    const factsRow = `<div class="facts">${facts
      .map(([v, l]) => `<div class="fact"><b>${esc(v)}</b><span>${l}</span></div>`)
      .join("")}</div>`;
    const footer = `<div class="footer"><span>${esc(project.name)}</span><span>${esc(brand.companyName)}</span></div>`;

    const renderCover = (photo: Photo | null): string => `
      <div class="page">
        ${photo ? `<img class="cover-img" src="${src(photo)}">` : ""}
        <div class="cover-band" style="${photo ? "" : "height:100%"}">
          <div>
            <div class="overline">${esc(brand.companyName || "Property brochure")}</div>
            <h1>${esc(project.name)}</h1>
            <div class="addr">${esc(project.address)}</div>
          </div>
          <div class="cover-foot">
            <span class="price">${esc(formatProjectPrice(project))}</span>
            <span class="addr">${esc(LISTING_TYPE_LABELS[project.listingType])}</span>
          </div>
        </div>
      </div>`;

    const renderOverview = (title: string, photo: Photo | null): string => `
      <div class="page body-page">
        <h2>${esc(title)}</h2>
        ${factsRow}
        ${photo ? `<img class="overview-img" src="${src(photo)}">` : ""}
        <div class="copy grow">${paragraphs(
          description ||
            "Description will appear here once the campaign has been generated.",
        )}</div>
        ${footer}
      </div>`;

    const renderGallery = (title: string, photos: Photo[]): string => {
      const shots = (photos.length ? photos : allPhotos).slice(0, 6);
      if (shots.length === 0) return "";
      return `
      <div class="page body-page">
        <h2>${esc(title)}</h2>
        <div class="gallery rows-${Math.ceil(shots.length / 2)}">
          ${shots.map((p) => `<img src="${src(p)}">`).join("")}
        </div>
        ${footer}
      </div>`;
    };

    const renderFeatures = (title: string): string => `
      <div class="page body-page">
        <h2>${esc(title)}</h2>
        <div class="copy features grow">${paragraphs(
          highlights || "Feature highlights will appear here after generation.",
        )}</div>
        ${footer}
      </div>`;

    // The neighbourhood map: OSM tiles positioned around the exact point.
    const osmMap = (lat: number, lon: number): string => {
      const zoom = 15;
      const n = 2 ** zoom;
      const xt = ((lon + 180) / 360) * n;
      const rad = (lat * Math.PI) / 180;
      const yt =
        ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
      const cx = Math.floor(xt);
      const cy = Math.floor(yt);
      let tiles = "";
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = -2; dy <= 2; dy++) {
          const tx = cx + dx;
          const ty = cy + dy;
          tiles += `<img src="https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png" style="position:absolute;width:256px;height:256px;max-width:none;left:calc(50% + ${((tx - xt) * 256).toFixed(1)}px);top:calc(50% + ${((ty - yt) * 256).toFixed(1)}px)">`;
        }
      }
      return `<div class="map">${tiles}<span class="pin"></span><span class="map-attr">© OpenStreetMap contributors</span></div>`;
    };

    const renderLocation = (title: string, text?: string): string => `
      <div class="page body-page">
        <h2>${esc(title)}</h2>
        <p class="location-addr">${esc(project.address || project.name)}</p>
        <div class="copy"><p>${esc(
          text ||
            "The immediate area offers local amenities and transport connections — ask the agent for a detailed area guide.",
        )}</p></div>
        ${
          project.latitude !== undefined && project.longitude !== undefined
            ? osmMap(project.latitude, project.longitude)
            : ""
        }
        <div class="panel" style="margin-top:6mm">
          ${facts
            .map(([v, l]) => `<div class="panel-row"><span>${l}</span><b>${esc(v)}</b></div>`)
            .join("")}
        </div>
        ${footer}
      </div>`;

    const renderAgent = (title: string): string => `
      <div class="page body-page">
        <h2>${esc(title)}</h2>
        <div class="copy agent grow">
          <p class="agent-name">${esc(brand.agentName)}</p>
          <p>${esc(brand.companyName)}</p>
          <p style="margin-top:6mm">${esc(brand.phone)}<br>${esc(brand.email)}<br>${esc(brand.website)}</p>
          ${brand.legalDisclaimer ? `<div class="legal">${esc(brand.legalDisclaimer)}</div>` : ""}
        </div>
        ${footer}
      </div>`;

    // One PDF page per included brochure page, in the user's order.
    const included = (brochure?.pages ?? []).filter((p) => p.included);
    const pages = included.length
      ? included
          .map((page) => {
            const photos = pagePhotos(page);
            switch (page.kind) {
              case "cover":
                return renderCover(photos[0] ?? coverPhoto);
              case "overview":
                return renderOverview(page.title, photos[0] ?? coverPhoto);
              case "gallery":
                return renderGallery(page.title, photos);
              case "features":
                return renderFeatures(page.title);
              case "location":
                return renderLocation(page.title, page.text);
              case "agent":
                return renderAgent(page.title);
            }
          })
          .join("")
      : [
          renderCover(coverPhoto),
          renderOverview("Property overview", coverPhoto),
          renderGallery("Gallery", allPhotos.filter((p) => p !== coverPhoto)),
          renderAgent("Arrange a viewing"),
        ].join("");

    return `<!doctype html><html><head><meta charset="utf-8"><style>
      * { margin: 0; box-sizing: border-box; }
      body { font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; color: #171717; }
      .page { width: 210mm; height: 296mm; page-break-after: always; overflow: hidden; position: relative; display: flex; flex-direction: column; }
      .cover-img { width: 100%; height: 66%; object-fit: cover; display: block; }
      .cover-band { background: #20211f; color: #fff; flex: 1; padding: 12mm 16mm; display: flex; flex-direction: column; justify-content: space-between; }
      .cover-foot { display: flex; justify-content: space-between; align-items: baseline; }
      .overline { font-size: 9px; letter-spacing: 0.14em; text-transform: uppercase; color: #d9f45b; }
      h1 { font-size: 34px; font-weight: 800; text-transform: uppercase; margin: 4mm 0 2mm; line-height: 1.05; }
      .addr { color: rgba(255,255,255,0.72); font-size: 13px; }
      .price { font-size: 24px; font-weight: 700; }
      .body-page { padding: 14mm 16mm 24mm; }
      .grow { flex: 1; min-height: 0; }
      .facts { display: flex; gap: 9mm; border-bottom: 1px solid #dddcd6; padding-bottom: 5mm; margin-bottom: 7mm; flex-wrap: wrap; }
      .fact b { display: block; font-size: 15px; }
      .fact span { font-size: 9px; letter-spacing: 0.12em; text-transform: uppercase; color: #6b6b67; }
      .overview-img { width: 100%; height: 88mm; object-fit: cover; display: block; border-radius: 2mm; margin-bottom: 7mm; }
      .copy p { font-size: 12px; line-height: 1.7; margin-bottom: 4mm; max-width: 158mm; }
      .copy.features p { font-size: 14px; line-height: 2.1; }
      h2 { font-size: 17px; text-transform: uppercase; margin-bottom: 6mm; }
      .gallery { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; flex: 1; min-height: 0; }
      .gallery.rows-1 { grid-template-rows: 1fr; }
      .gallery.rows-2 { grid-template-rows: 1fr 1fr; }
      .gallery.rows-3 { grid-template-rows: 1fr 1fr 1fr; }
      .gallery img { width: 100%; height: 100%; object-fit: cover; display: block; border-radius: 2mm; }
      .location-addr { font-size: 16px; font-weight: 600; margin-bottom: 5mm; }
      .map { position: relative; overflow: hidden; flex: 1; min-height: 70mm; border-radius: 2mm; border: 1px solid #dddcd6; }
      .pin { position: absolute; left: 50%; top: 50%; width: 14px; height: 14px; margin: -7px; border-radius: 50%; background: #e5484d; border: 3px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,0.4); }
      .map-attr { position: absolute; right: 2mm; bottom: 1mm; font-size: 7px; color: #444; background: rgba(255,255,255,0.75); padding: 0 3px; border-radius: 2px; }
      .panel { border: 1px solid #dddcd6; border-radius: 2mm; padding: 8mm 10mm; background: #faf9f5; }
      .panel-row { display: flex; justify-content: space-between; padding: 3.5mm 0; border-bottom: 1px solid #eceae3; font-size: 12px; }
      .panel-row:last-child { border-bottom: none; }
      .panel-row span { color: #6b6b67; text-transform: uppercase; font-size: 9px; letter-spacing: 0.12em; align-self: center; }
      .agent-name { font-size: 16px; font-weight: 700; }
      .footer { position: absolute; bottom: 10mm; left: 16mm; right: 16mm; border-top: 1px solid #dddcd6; padding-top: 4mm; font-size: 9px; color: #6b6b67; display: flex; justify-content: space-between; }
      .legal { font-size: 8px; color: #6b6b67; margin-top: 8mm; max-width: 160mm; }
    </style></head><body>${pages}</body></html>`;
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
      // Local photos are inlined as data URLs, but Storage photos are remote
      // signed URLs — explicitly wait for every image to decode so none
      // render blank in the PDF.
      await page.setContent(this.buildHtml(project), {
        waitUntil: "load",
        timeout: 30_000,
      });
      await page.evaluate(() =>
        Promise.all(
          Array.from(document.images).map((img) =>
            img.decode().catch(() => undefined),
          ),
        ),
      );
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
