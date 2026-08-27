import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { AI_EDIT_MODULES, type AiEditModule, type Photo } from "../shared";
import { DbService, DbState } from "../db/db.service";
import { RequestContext } from "../db/request-context";
import { KeysService } from "../keys/keys.service";
import { nowIso } from "../domain/time";
import { photoDataUrl } from "../generation/media";
import { StorageService } from "./storage.service";

/**
 * The AI photo editor: named modules in the Nodalview mould, executed as
 * instruction edits on fal.ai's queue API. The endpoint returns immediately
 * with the photo marked `processing`; the edit lands in a later snapshot.
 *
 * Prompts state what must NOT change (geometry, layout, materials) because
 * an instruction model happily redecorates when left unconstrained.
 */
const MODULE_PROMPTS: Record<AiEditModule, string> = {
  "magic-enhance":
    "Enhance this real-estate photo: fix exposure and white balance, lift shadows, natural colors, crisp details. Do not move, add or remove any object. Keep the exact same room, layout and framing.",
  "perspective-correction":
    "Correct the perspective of this real-estate photo so vertical lines are truly vertical, as if shot with a tilt-shift lens. Do not move, add or remove any object. Keep the same room and framing.",
  "magic-eraser":
    "Remove temporary clutter from this real-estate photo: cables, bins, boxes, toiletries, papers, personal items. Keep all furniture and fixtures exactly as they are. Fill removed areas realistically.",
  tidy: "Tidy this room: straighten cushions, fold throws, clear small clutter from surfaces. Keep every piece of furniture and all fixtures in place. Same room, same framing.",
  "sky-replacement":
    "Replace the sky in this exterior real-estate photo with a bright, gently clouded daytime sky and adjust the light to match. Keep the building, garden and everything else exactly as it is.",
  "empty-room":
    "Remove all furniture and loose items from this room so it is completely empty. Keep walls, floors, windows, doors, radiators and built-in fixtures exactly as they are.",
  "furnish-room":
    "Virtually stage this empty room with tasteful, neutral modern furniture appropriate to the room type. Keep walls, floors, windows and all fixed elements exactly as they are.",
};

const POLL_INTERVAL_MS = 2_000;
const TIMEOUT_MS = 120_000;

/** The chosen fal edit model, else the env/app default. */
export function resolveEditModel(override: string | undefined): string {
  return override ?? process.env.FAL_EDIT_MODEL ?? "fal-ai/nano-banana/edit";
}

interface QueueSubmission {
  status_url: string;
  response_url: string;
}

@Injectable()
export class PhotoAiService {
  private readonly logger = new Logger(PhotoAiService.name);

  constructor(
    private readonly db: DbService,
    private readonly storage: StorageService,
    private readonly keys: KeysService,
  ) {}

  /** The acting user's own fal key when stored, else the app default. */
  private falKeyFor(userId?: string): string | undefined {
    return this.keys.resolve(userId ?? RequestContext.current()?.userId, "fal");
  }

  /** The project's chosen edit model for this photo, else the env/app default. */
  private modelFor(photo: Photo): string {
    const project = this.db.state.projects.find((p) => p.id === photo.projectId);
    return resolveEditModel(project?.models?.image);
  }

  /**
   * Marks the photo processing and kicks the edit off in the background.
   * Returns the snapshot right away — the UI polls /state for the result.
   */
  start(photoId: string, module: AiEditModule, token: string, userId: string): DbState {
    const photo = this.db.state.photos.find((p) => p.id === photoId);
    if (!photo) throw new NotFoundException(`No photo ${photoId}`);
    if (!(module in AI_EDIT_MODULES)) {
      throw new NotFoundException(`Unknown editor module ${module}`);
    }

    const state = this.db.mutate((s) => ({
      ...s,
      photos: s.photos.map((p) =>
        p.id === photoId
          ? { ...p, status: "processing" as const, error: undefined }
          : p,
      ),
    }));

    void this.run(photo, module, token, userId).catch((error: Error) => {
      this.logger.warn(`edit ${module} on ${photoId}: ${error.message}`);
      this.settle(photoId, null, module, error.message);
    });

    return state;
  }

  private async run(
    photo: Photo,
    module: AiEditModule,
    token: string,
    userId: string,
  ): Promise<void> {
    const falKey = this.falKeyFor(userId);
    if (!falKey) {
      throw new Error("FAL_KEY is not configured");
    }

    // fal needs to fetch the source: a signed URL passes through as-is,
    // a local upload is inlined as a data URL.
    const source = photo.enhancedUrl ?? photo.originalUrl;
    const imageUrl = source.startsWith("http")
      ? source
      : photoDataUrl(source);
    if (!imageUrl) throw new Error("Photo file is not readable");

    const resultUrl = await this.falEdit(
      MODULE_PROMPTS[module],
      imageUrl,
      falKey,
      this.modelFor(photo),
    );
    const image = await fetch(resultUrl);
    if (!image.ok) throw new Error(`Result fetch failed: ${image.status}`);
    const buffer = Buffer.from(await image.arrayBuffer());

    const editId = this.db.uid("edit");
    const path = `${userId}/${photo.projectId}/${photo.id}/${editId}.jpg`;
    const stored = await this.storage.upload(token, path, buffer, "image/jpeg");
    this.settle(photo.id, stored ?? resultUrl, module, undefined, editId);
  }

  /** Runs one instruction edit through the fal queue and returns the image URL. */
  private async falEdit(
    prompt: string,
    imageUrl: string,
    falKey: string,
    model: string,
  ): Promise<string> {
    const submitted = await fetch(`https://queue.fal.run/${model}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${falKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt, image_urls: [imageUrl] }),
    });
    if (!submitted.ok) {
      throw new Error(`fal submit failed: ${submitted.status} ${await submitted.text()}`);
    }
    const queued = (await submitted.json()) as QueueSubmission;

    const deadline = Date.now() + TIMEOUT_MS;
    for (;;) {
      if (Date.now() > deadline) throw new Error("fal edit timed out");
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      const res = await fetch(queued.status_url, {
        headers: { Authorization: `Key ${falKey}` },
      });
      if (!res.ok) throw new Error(`fal status failed: ${res.status}`);
      const status = (await res.json()) as { status: string };
      if (status.status === "COMPLETED") break;
      if (status.status === "FAILED") throw new Error("fal edit failed");
    }

    const res = await fetch(queued.response_url, {
      headers: { Authorization: `Key ${falKey}` },
    });
    if (!res.ok) throw new Error(`fal result failed: ${res.status}`);
    const body = (await res.json()) as { images?: Array<{ url: string }> };
    const url = body.images?.[0]?.url;
    if (!url) throw new Error("fal returned no image");
    return url;
  }

  /** Writes the outcome back: a new edit record, or a failure the UI can retry. */
  private settle(
    photoId: string,
    url: string | null,
    module: AiEditModule,
    error?: string,
    editId?: string,
  ): void {
    const meta = AI_EDIT_MODULES[module];
    const at = nowIso();
    this.db.mutate((s) => ({
      ...s,
      photos: s.photos.map((p) => {
        if (p.id !== photoId) return p;
        if (!url) return { ...p, status: "failed" as const, error };
        return {
          ...p,
          status: "ready" as const,
          error: undefined,
          enhancedUrl: url,
          edits: [
            ...p.edits,
            {
              id: editId ?? this.db.uid("edit"),
              kind: meta.kind,
              label: meta.label,
              appliedAt: at,
              url,
            },
          ],
        };
      }),
    }));
  }
}
