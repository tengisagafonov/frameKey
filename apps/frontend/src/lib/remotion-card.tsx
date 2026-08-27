import * as React from "react";
import * as Remotion from "remotion";
import { transform } from "sucrase";

/**
 * The carousel node's engine: an LLM writes one self-contained React
 * component that renders any slide of the carousel by index, we compile it
 * in the browser with sucrase and hand it to Remotion <Player>s — one per
 * slide. The code must define `SLIDE_COUNT` and `Card({ slide })`, rely
 * only on the scope we inject, and use no imports or exports.
 */

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;
export const CARD_FPS = 30;
export const CARD_FRAMES = 90;
/**
 * The frame previews freeze on: entrances (≤25 frames by contract) are done,
 * and any exit animation a disobedient model writes hasn't started yet.
 */
export const CARD_FREEZE_FRAME = 55;
const MAX_SLIDES = 12;

/** Pulls the code out of a fenced block; falls back to the raw reply. */
export function extractCode(reply: string): string {
  const fence = reply.match(/```(?:tsx|jsx|typescript|javascript|ts|js)?\s*\n([\s\S]*?)```/);
  return (fence ? fence[1] : reply).trim();
}

/** LLMs love imports/exports even when told not to — strip them. */
function sanitize(code: string): string {
  return code
    .replace(/^\s*import\s.*$/gm, "")
    .replace(/^\s*export\s+default\s+/gm, "")
    .replace(/^\s*export\s+/gm, "");
}

export type SlideComponent = React.ComponentType<{ slide?: number }>;

export interface CompiledCarousel {
  Card: SlideComponent;
  count: number;
}

/** Compiles generated code; throws with a readable message. */
export function compileCarousel(code: string): CompiledCarousel {
  const js = transform(sanitize(code), {
    transforms: ["typescript", "jsx"],
    production: true,
  }).code;
  const factory = new Function(
    "React",
    "Remotion",
    `"use strict";
const { AbsoluteFill, Img, Sequence, useCurrentFrame, useVideoConfig, interpolate, spring, Easing, random } = Remotion;
${js}
if (typeof Card !== "function") throw new Error("The code must define a component named Card");
const count = typeof SLIDE_COUNT === "number" && SLIDE_COUNT > 0 ? Math.min(SLIDE_COUNT, ${MAX_SLIDES}) : 1;
return { Card, count };`,
  ) as (r: typeof React, rem: typeof Remotion) => CompiledCarousel;
  return factory(React, Remotion);
}

export interface CarouselImages {
  /** Images wired to a specific slide via its per-slide input. */
  bySlide: Array<{ slide: number; urls: string[] }>;
  /** Images from graphs saved before per-slide inputs existed. */
  unassigned: string[];
}

function imageRules(images: CarouselImages): string[] {
  const lines: string[] = [];
  if (images.bySlide.length > 0) {
    lines.push(
      "- Images are wired to specific slides. Use each image ONLY on its slide, via <Img>:",
      ...images.bySlide.map(
        ({ slide, urls }) =>
          `  Slide ${slide + 1}:\n${urls.map((u) => `    ${u}`).join("\n")}`,
      ),
      "- Slides with no image listed get a purely typographic layout with a rich background.",
    );
  }
  if (images.unassigned.length > 0) {
    lines.push(
      `- Additional image URLs not tied to a slide — spread them across the remaining slides:\n${images.unassigned.map((u) => `  ${u}`).join("\n")}`,
    );
  }
  if (lines.length === 0) {
    lines.push(
      "- No images are connected: design purely typographic slides with rich backgrounds.",
    );
  }
  return lines;
}

export function buildCarouselPrompt(
  layout: string,
  content: string,
  images: CarouselImages,
  slideCount: number,
): string {
  return [
    slideCount === 1
      ? "You are writing ONE self-contained React component for Remotion that renders a single Instagram card."
      : `You are writing ONE self-contained React component for Remotion that renders an Instagram carousel of ${slideCount} slides.`,
    "",
    "Rules:",
    "- Do NOT write imports or exports. Already in scope: React, AbsoluteFill, Img, Sequence, useCurrentFrame, useVideoConfig, interpolate, spring, Easing, random.",
    "- Define exactly:",
    `  const SLIDE_COUNT = ${slideCount};`,
    "  const Card = ({ slide }) => ( ... ); // renders slide index 0..SLIDE_COUNT-1",
    `- Every slide is a complete ${CARD_WIDTH}x${CARD_HEIGHT} px (4:5) layout inside <AbsoluteFill>, ${CARD_FPS} fps, ${CARD_FRAMES} frames, inline styles only.`,
    ...(slideCount === 1
      ? ["- One complete card: hook, key facts and call to action in a single layout without crowding it."]
      : [
          "- One consistent design system across all slides: same palette, typography and spacing. Slide 0 is the hook/cover; the last slide is the call to action.",
          "- Distribute the text content across the slides — short punchy headlines, never cram a slide.",
        ]),
    "- Photos: render with <Img> and style={{ width: '100%', height: '100%', objectFit: 'cover' }} for full-bleed, or as a deliberately framed card on a filled background. Design the FULL canvas — never leave empty bands.",
    "- All text is real DOM elements layered over the photo, with a gradient scrim behind it for legibility. Never rely on text inside the images.",
    "- The provided text content MUST be visible on the slides — never ship a slide whose text is missing or unreadable.",
    "- Contrast is non-negotiable: text must strongly contrast whatever is behind it. Over photos: white text on a dark gradient scrim (or dark text on a light scrim). On solid backgrounds: near-white text on dark colors, near-black on light — NEVER text in the same hue as its background. An accent color goes on badges and small details, not on body text.",
    "- Fonts: request them as stacks with safe fallbacks, e.g. fontFamily: 'Poppins, Inter, system-ui, sans-serif' — the design must still work if only the fallback loads.",
    "- Animation: ENTRANCE ONLY, finished within the first 25 frames — a gentle fade and/or 10–30px rise via interpolate (always with extrapolateRight: 'clamp') or spring.",
    "- NEVER animate anything out: no fade-outs, no exits, no loops. The final frame is the finished poster with every element fully visible and opaque — it is what the viewer sees.",
    ...imageRules(images),
    "",
    layout.trim() !== ""
      ? `Layout / art direction:\n${layout}`
      : "Layout / art direction: bold modern editorial, strong typography, generous spacing.",
    "",
    "Text content for the slides:",
    content.trim() !== "" ? content : "(none provided — write minimal placeholder copy that fits the art direction)",
    "",
    "Return ONLY the code in a single ```tsx fenced block, nothing else.",
  ].join("\n");
}

interface BoundaryProps {
  children: React.ReactNode;
  onError: (message: string) => void;
  /** Shown instead of the children when the generated code crashed. */
  fallback?: React.ReactNode;
}

/** Catches render-time crashes in generated code so the canvas survives. */
export class CardErrorBoundary extends React.Component<
  BoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    const message =
      error instanceof Error && error.message !== ""
        ? error.message
        : String(error);
    this.props.onError(message);
  }

  render() {
    return this.state.failed
      ? (this.props.fallback ?? null)
      : this.props.children;
  }
}
