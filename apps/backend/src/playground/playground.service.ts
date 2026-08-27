import { randomUUID } from "node:crypto";
import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { KeysService } from "../keys/keys.service";
import { StorageService } from "../photos/storage.service";

/**
 * The pro flow playground: freeform prompt → model runs, detached from any
 * project. Text goes through OpenRouter, images through fal's queue API.
 * Each run bills the caller's own key when stored, else the app default.
 */

const TEXT_TIMEOUT_MS = 60_000;
const IMAGE_TIMEOUT_MS = 120_000;
const VIDEO_TIMEOUT_MS = 600_000;
const POLL_INTERVAL_MS = 2_000;

/** Pulls the assistant text out of an OpenRouter chat reply. */
export function parseChatText(body: unknown): string | null {
  const text = (
    body as { choices?: Array<{ message?: { content?: string } }> }
  ).choices?.[0]?.message?.content;
  return typeof text === "string" && text !== "" ? text : null;
}

/** Pulls the first image URL out of a fal queue result. */
export function parseFalImage(body: unknown): string | null {
  const b = body as {
    images?: Array<{ url?: string }>;
    image?: { url?: string };
  };
  return b.images?.[0]?.url ?? b.image?.url ?? null;
}

/** Pulls the video URL out of a fal queue result. */
export function parseFalVideo(body: unknown): string | null {
  const b = body as {
    video?: { url?: string };
    videos?: Array<{ url?: string }>;
  };
  return b.video?.url ?? b.videos?.[0]?.url ?? null;
}

/** File extension for a downloaded asset's content type. */
export function imageExtension(contentType: string | null): string {
  if (contentType?.includes("video/webm")) return "webm";
  if (contentType?.includes("video/")) return "mp4";
  if (contentType?.includes("png")) return "png";
  if (contentType?.includes("webp")) return "webp";
  return "jpg";
}

/**
 * Where a node-canvas image lives in Storage. The prefix must be the user id
 * — the bucket's RLS owner policies key on it.
 */
export function nodeImagePath(userId: string, contentType: string | null): string {
  return `${userId}/node-projects/${randomUUID()}.${imageExtension(contentType)}`;
}

/**
 * Model settings coming from the node's side panel (aspect ratio, duration,
 * resolution, …). Only primitives pass, and never the fields we own.
 */
export function sanitizeRunParams(
  input: unknown,
): Record<string, string | number | boolean> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return {};
  }
  const reserved = new Set(["prompt", "image_url", "image_urls"]);
  return Object.fromEntries(
    Object.entries(input).filter(
      ([key, value]) =>
        !reserved.has(key) &&
        (typeof value === "string" ||
          typeof value === "number" ||
          typeof value === "boolean"),
    ),
  ) as Record<string, string | number | boolean>;
}

interface QueueSubmission {
  status_url: string;
  response_url: string;
}

@Injectable()
export class PlaygroundService {
  private readonly logger = new Logger(PlaygroundService.name);

  constructor(
    private readonly keys: KeysService,
    private readonly storage: StorageService,
  ) {}

  async runText(
    userId: string,
    model: string,
    prompt: string,
    imageUrls: string[] = [],
  ): Promise<{ text: string }> {
    const apiKey = this.keys.resolve(userId, "openrouter");
    if (!apiKey) {
      throw new BadRequestException(
        "No OpenRouter key — add yours in the keys dialog",
      );
    }

    const content: Array<Record<string, unknown>> = [
      { type: "text", text: prompt },
      ...imageUrls.map((url) => ({ type: "image_url", image_url: { url } })),
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TEXT_TIMEOUT_MS);
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content }],
        }),
      });
      if (!res.ok) {
        throw new BadRequestException(`OpenRouter failed: ${res.status}`);
      }
      const text = parseChatText(await res.json());
      if (!text) throw new BadRequestException("Model returned no text");
      return { text };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Downloads a fal result and re-homes it in the user's own Storage so the
   * graph never depends on fal's CDN retention. Falls back to the fal URL
   * when Storage isn't configured or the copy fails.
   */
  private async persist(userId: string, url: string, token: string): Promise<string | null> {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const contentType = res.headers.get("content-type");
      const buffer = Buffer.from(await res.arrayBuffer());
      return await this.storage.upload(
        token,
        nodeImagePath(userId, contentType),
        buffer,
        contentType ?? "image/jpeg",
      );
    } catch (error) {
      this.logger.warn(`persist ${url}: ${(error as Error).message}`);
      return null;
    }
  }

  /** Submits one job to fal's queue, polls it, returns the result body. */
  private async falQueue(
    model: string,
    falKey: string,
    payload: Record<string, unknown>,
    timeoutMs: number,
  ): Promise<unknown> {
    const submitted = await fetch(`https://queue.fal.run/${model}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${falKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!submitted.ok) {
      throw new BadRequestException(
        `fal submit failed: ${submitted.status} ${await submitted.text()}`,
      );
    }
    const queued = (await submitted.json()) as QueueSubmission;

    const deadline = Date.now() + timeoutMs;
    for (;;) {
      if (Date.now() > deadline) {
        throw new BadRequestException("fal run timed out");
      }
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      const res = await fetch(queued.status_url, {
        headers: { Authorization: `Key ${falKey}` },
      });
      if (!res.ok) throw new BadRequestException(`fal status failed: ${res.status}`);
      const status = (await res.json()) as { status: string };
      if (status.status === "COMPLETED") break;
      if (status.status === "FAILED") throw new BadRequestException("fal run failed");
    }

    const res = await fetch(queued.response_url, {
      headers: { Authorization: `Key ${falKey}` },
    });
    if (!res.ok) throw new BadRequestException(`fal result failed: ${res.status}`);
    return res.json();
  }

  private falKeyOrThrow(userId: string): string {
    const falKey = this.keys.resolve(userId, "fal");
    if (!falKey) {
      throw new BadRequestException("No fal key — add yours in the keys dialog");
    }
    return falKey;
  }

  async runImage(
    userId: string,
    model: string,
    prompt: string,
    imageUrls: string[] = [],
    token?: string,
    params: Record<string, string | number | boolean> = {},
  ): Promise<{ url: string }> {
    const falKey = this.falKeyOrThrow(userId);
    const body = await this.falQueue(
      model,
      falKey,
      {
        ...params,
        prompt,
        ...(imageUrls.length > 0 ? { image_urls: imageUrls } : {}),
      },
      IMAGE_TIMEOUT_MS,
    );
    const url = parseFalImage(body);
    if (!url) throw new BadRequestException("Model returned no image");
    const stored = token ? await this.persist(userId, url, token) : null;
    return { url: stored ?? url };
  }

  /** Video models take one optional start frame, passed as `image_url`. */
  async runVideo(
    userId: string,
    model: string,
    prompt: string,
    imageUrls: string[] = [],
    token?: string,
    params: Record<string, string | number | boolean> = {},
  ): Promise<{ url: string }> {
    const falKey = this.falKeyOrThrow(userId);
    const body = await this.falQueue(
      model,
      falKey,
      {
        ...params,
        prompt,
        ...(imageUrls[0] ? { image_url: imageUrls[0] } : {}),
      },
      VIDEO_TIMEOUT_MS,
    );
    const url = parseFalVideo(body);
    if (!url) throw new BadRequestException("Model returned no video");
    const stored = token ? await this.persist(userId, url, token) : null;
    return { url: stored ?? url };
  }
}
