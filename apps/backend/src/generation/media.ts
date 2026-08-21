import { readFileSync } from "node:fs";
import { extname, join } from "node:path";

/**
 * Resolves the app's photo URLs to local files. Uploaded photos live in
 * data/uploads; the seeded demo photos ship with the frontend's public
 * directory. Anything else (a future CDN URL) resolves to null and callers
 * pass the URL through untouched.
 */

const ROOTS: Array<[prefix: string, dir: string]> = [
  ["/uploads/", join(process.cwd(), "data", "uploads")],
  ["/mock/", join(process.cwd(), "..", "frontend", "public", "mock")],
];

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

export function photoFilePath(url: string): string | null {
  for (const [prefix, dir] of ROOTS) {
    if (url.startsWith(prefix)) return join(dir, url.slice(prefix.length));
  }
  return null;
}

/** The photo as a base64 data URL, or null when it isn't a local file. */
export function photoDataUrl(url: string): string | null {
  const path = photoFilePath(url);
  if (!path) return null;
  const mime = MIME[extname(path).toLowerCase()];
  if (!mime) return null;
  try {
    return `data:${mime};base64,${readFileSync(path).toString("base64")}`;
  } catch {
    return null;
  }
}
