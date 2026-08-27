import { z } from "zod";
import type { SeedCopy } from "../domain/copywriting";
import type { Photo, Project } from "../shared";
import {
  formatArea,
  formatProjectPrice,
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "../shared";
import { photoDataUrl } from "./media";

/**
 * Real copywriting: one vision call to an LLM (via OpenRouter) that looks at
 * the photos and the property facts and returns the full SeedCopy shape the
 * rest of the pipeline already consumes. Anything that goes wrong — no key,
 * timeout, malformed answer — returns null and the caller falls back to the
 * template composer, so generation never fails outright.
 */

const MAX_PHOTOS = 5;
const TIMEOUT_MS = 45_000;

const copySchema = z.object({
  standard: z.string().min(1),
  premium: z.string().min(1),
  lifestyle: z.string().min(1),
  short: z.string().min(1),
  highlights: z.string().min(1),
  portal: z.string().min(1),
  socialCaptions: z.string().min(1),
  email: z.string().min(1),
  location: z.string().optional(),
});

/** The project's chosen copywriting model, else the env/app default. */
export function resolveTextModel(project: Project): string {
  return (
    project.models?.text ??
    process.env.OPENROUTER_MODEL ??
    "anthropic/claude-sonnet-4.5"
  );
}

/** Pulls a SeedCopy out of a model reply; null when it doesn't parse. */
export function parseSeedCopy(text: string, agentNotes: string): SeedCopy | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;

  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }

  const parsed = copySchema.safeParse(raw);
  if (!parsed.success) return null;
  return { ...parsed.data, agentNotes };
}

function factSheet(project: Project): string {
  const lines = [
    `Name: ${project.name}`,
    `Address: ${project.address || "not provided"}`,
    `Type: ${PROPERTY_TYPE_LABELS[project.propertyType]}`,
    `Listing: ${LISTING_TYPE_LABELS[project.listingType]}`,
    `Price: ${formatProjectPrice(project)}`,
  ];
  if (project.bedrooms) lines.push(`Bedrooms: ${project.bedrooms}`);
  if (project.bathrooms) lines.push(`Bathrooms: ${project.bathrooms}`);
  if (project.floorAreaSqFt)
    lines.push(`Floor area: ${formatArea(project.floorAreaSqFt)}`);
  if (project.keyFeatures.length)
    lines.push(`Key features: ${project.keyFeatures.join(", ")}`);
  return lines.join("\n");
}

const SYSTEM_PROMPT = `You are a senior UK estate-agency copywriter. You write specific, factual, unexaggerated property marketing copy in British English. Only describe what is visible in the photos or stated in the facts — never invent rooms, features, or measurements.

Reply with ONLY a JSON object, no prose, with exactly these string fields:
- "standard": the main portal description, 3-4 paragraphs, professional tone
- "premium": the same property described for a premium audience, 3-4 paragraphs
- "lifestyle": a warmer, editorial telling of the same property, 3-4 paragraphs
- "short": a 1-2 sentence summary
- "highlights": bullet points, one per line, each starting with "• "
- "portal": a portal-ready listing: UPPERCASE headline line with type, area and price, a specs line, then the standard description, ending "Viewing strictly by appointment."
- "socialCaptions": an Instagram caption, 2-3 short paragraphs with a call to action
- "email": a short new-instruction email to an applicant, starting "Subject: "
- "location": 2-3 factual sentences about the property's area and setting, drawn from the address (district, town, what the location offers). No invented landmarks or distances.`;

/**
 * Asks the model for the copy. Returns null on any failure so the template
 * composer can take over.
 */
export async function generateSeedCopy(
  project: Project,
  photos: Photo[],
  apiKeyOverride?: string,
): Promise<SeedCopy | null> {
  const apiKey = apiKeyOverride ?? process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;
  const model = resolveTextModel(project);

  // Local files are inlined as data URLs; Storage photos are already https
  // links the model can fetch directly.
  const images = photos
    .filter((p) => p.category !== "floor-plan")
    .slice(0, MAX_PHOTOS)
    .map(
      (p) =>
        photoDataUrl(p.originalUrl) ??
        (p.originalUrl.startsWith("http") ? p.originalUrl : null),
    )
    .filter((url): url is string => url !== null);

  const content: Array<Record<string, unknown>> = [
    {
      type: "text",
      text:
        `Write the marketing copy for this property.\n\nFacts:\n${factSheet(project)}\n\n` +
        (images.length
          ? `${images.length} photos of the property follow. Ground the copy in what they show.`
          : "No photos are available; work from the facts alone."),
    },
    ...images.map((url) => ({ type: "image_url", image_url: { url } })),
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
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
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content },
        ],
        temperature: 0.7,
      }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = body.choices?.[0]?.message?.content;
    if (!text) return null;
    const agentNotes =
      project.notes ||
      "No internal notes recorded yet. Add anything the team should know before viewings begin.";
    return parseSeedCopy(text, agentNotes);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
