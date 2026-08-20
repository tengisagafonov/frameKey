/**
 * Text transforms used by the Copy screen.
 *
 * These are real string operations, not stand-ins: shortening actually drops
 * sentences and expanding actually adds them. Anything that genuinely needs a
 * language model — translation, rewriting in a different register from scratch
 * — is left out rather than faked.
 */

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Keeps the opening of each paragraph and drops the rest. */
export function shorten(text: string): string {
  const paragraphs = text.split(/\n{2,}/);

  const trimmed = paragraphs
    .map((p) => {
      if (p.trimStart().startsWith("•")) {
        const lines = p.split("\n");
        return lines.slice(0, Math.max(3, Math.ceil(lines.length / 2))).join("\n");
      }
      const sentences = splitSentences(p);
      if (sentences.length <= 1) return p;
      return sentences.slice(0, Math.max(1, Math.ceil(sentences.length / 2))).join(" ");
    })
    .filter(Boolean);

  return trimmed.slice(0, Math.max(1, Math.ceil(trimmed.length / 2))).join("\n\n");
}

/** Adds a closing paragraph drawn from the property's own facts. */
export function expand(text: string, features: string[], address: string): string {
  const extras: string[] = [];

  if (features.length > 0) {
    extras.push(
      `Notable throughout: ${features.join(", ").toLowerCase()}.`,
    );
  }
  if (address) {
    extras.push(`Viewings at ${address} are by appointment.`);
  }
  extras.push(
    "Further details, floor plans and the full photography set are available on request.",
  );

  return `${text}\n\n${extras.join(" ")}`;
}

/** Rough reading length, shown next to the editor. */
export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function readingTime(text: string): string {
  const words = wordCount(text);
  if (words === 0) return "empty";
  const seconds = Math.round((words / 200) * 60);
  if (seconds < 60) return `${seconds}s read`;
  return `${Math.round(seconds / 60)} min read`;
}
