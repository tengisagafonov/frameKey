import { Injectable, Logger } from "@nestjs/common";
import type { Photo, PhotoCategory } from "../shared";
import { photoDataUrl } from "../generation/media";

/**
 * Auto-categorises property photos (room type, exterior, floor plan…) with
 * the same vision model that writes the copy. Best-effort by design: any
 * failure simply leaves photos as they were.
 */

const BATCH_SIZE = 8;
const TIMEOUT_MS = 45_000;

const CATEGORIES: PhotoCategory[] = [
  "exterior",
  "living-room",
  "kitchen",
  "bedroom",
  "bathroom",
  "garden",
  "view",
  "floor-plan",
  "other",
];

const PROMPT = `You are labelling real-estate photos. For each numbered photo, pick exactly one category from this list:
${CATEGORIES.join(", ")}

Guidance: "exterior" is the building from outside; "garden" is outdoor space belonging to the property (patio, terrace, lawn); "view" is scenery shot from the property; "floor-plan" is a drawn floor plan or layout diagram; use "other" only when nothing fits (hallway, storage, garage interior).

Reply with ONLY a JSON array of category strings, one per photo, in the same order. Example: ["kitchen","bathroom"]`;

@Injectable()
export class PhotoClassifyService {
  private readonly logger = new Logger(PhotoClassifyService.name);

  get available(): boolean {
    return Boolean(process.env.OPENROUTER_API_KEY);
  }

  /** The photo as something the vision model can fetch: data URL or https. */
  private imageUrl(photo: Photo): string | null {
    const local = photoDataUrl(photo.originalUrl);
    if (local) return local;
    return photo.originalUrl.startsWith("http") ? photo.originalUrl : null;
  }

  /** Categories per photo id. Photos the model can't answer for are omitted. */
  async classify(photos: Photo[]): Promise<Map<string, PhotoCategory>> {
    const result = new Map<string, PhotoCategory>();
    if (!this.available || photos.length === 0) return result;

    const batches: Photo[][] = [];
    for (let i = 0; i < photos.length; i += BATCH_SIZE) {
      batches.push(photos.slice(i, i + BATCH_SIZE));
    }

    await Promise.all(
      batches.map(async (batch) => {
        const labelled = await this.classifyBatch(batch);
        for (const [id, category] of labelled) result.set(id, category);
      }),
    );
    return result;
  }

  private async classifyBatch(
    batch: Photo[],
  ): Promise<Map<string, PhotoCategory>> {
    const out = new Map<string, PhotoCategory>();
    const withUrls = batch
      .map((p) => ({ photo: p, url: this.imageUrl(p) }))
      .filter((x): x is { photo: Photo; url: string } => x.url !== null);
    if (withUrls.length === 0) return out;

    const content: Array<Record<string, unknown>> = [
      { type: "text", text: `${withUrls.length} photos follow.` },
      ...withUrls.map(({ url }) => ({
        type: "image_url",
        image_url: { url },
      })),
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL ?? "anthropic/claude-sonnet-4.5",
          messages: [
            { role: "system", content: PROMPT },
            { role: "user", content },
          ],
          temperature: 0,
        }),
      });
      if (!res.ok) return out;
      const body = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = body.choices?.[0]?.message?.content ?? "";
      const start = text.indexOf("[");
      const end = text.lastIndexOf("]");
      if (start === -1 || end <= start) return out;
      const parsed: unknown = JSON.parse(text.slice(start, end + 1));
      if (!Array.isArray(parsed)) return out;
      parsed.forEach((value, i) => {
        const photo = withUrls[i]?.photo;
        if (photo && CATEGORIES.includes(value as PhotoCategory)) {
          out.set(photo.id, value as PhotoCategory);
        }
      });
      return out;
    } catch (error) {
      this.logger.warn(`classify batch: ${(error as Error).message}`);
      return out;
    } finally {
      clearTimeout(timer);
    }
  }
}
