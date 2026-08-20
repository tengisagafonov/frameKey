"use client";

import { toast } from "sonner";
import { AppHeader } from "@/components/framekey/app-header";
import { Button } from "@/components/ui/button";
import { VISUAL_STYLE_LABELS, type VisualStyle } from "@/lib/types";

/**
 * A catalogue of visual styles, not a template editor.
 *
 * The brief rules out letting people build their own templates at this stage,
 * so this page exists to show what the styles look like and set a default.
 */
const TEMPLATES: Array<{
  key: VisualStyle;
  description: string;
  formats: string;
  swatch: [string, string];
}> = [
  {
    key: "minimal",
    description: "Plenty of white space, small type, photography does the work.",
    formats: "Cards, carousel, stories, brochure",
    swatch: ["#F5F4F0", "#171717"],
  },
  {
    key: "premium",
    description: "Deep graphite panels with restrained gold-free accents.",
    formats: "Cards, carousel, brochure",
    swatch: ["#20211F", "#D9D6CC"],
  },
  {
    key: "editorial",
    description: "Magazine-style captions and generous margins.",
    formats: "Carousel, stories, brochure",
    swatch: ["#FFFFFF", "#4A4A46"],
  },
  {
    key: "modern",
    description: "Tight grid, bold display type, high-contrast crops.",
    formats: "Cards, carousel, stories, reel covers",
    swatch: ["#F5F4F0", "#D9F45B"],
  },
  {
    key: "lifestyle",
    description: "Warmer grade, softer corners, people-first framing.",
    formats: "Carousel, stories, reel covers",
    swatch: ["#F0EBE3", "#A8702A"],
  },
  {
    key: "luxury",
    description: "Full-bleed photography, minimal text, wide letter spacing.",
    formats: "Cards, brochure",
    swatch: ["#1A1A18", "#C7C5BC"],
  },
  {
    key: "commercial",
    description: "Data-forward layouts with room for floor plans and figures.",
    formats: "Cards, brochure, portal text",
    swatch: ["#FFFFFF", "#4F6B8F"],
  },
];

export default function TemplatesPage() {
  return (
    <>
      <AppHeader />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1400px]">
          <h1 className="fk-page-title">Templates</h1>
          <p className="mt-1.5 text-[14px] text-ink-muted">
            Visual styles applied across every asset in a campaign. Pick one per
            property in the wizard, or change it later.
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {TEMPLATES.map((template) => (
              <div
                key={template.key}
                className="flex flex-col overflow-hidden rounded-lg border border-hairline bg-surface shadow-card"
              >
                <div
                  className="flex h-32 items-end p-4"
                  style={{ background: template.swatch[0] }}
                >
                  <div className="w-full space-y-1.5">
                    <div
                      className="h-2.5 w-2/3 rounded-full"
                      style={{ background: template.swatch[1] }}
                    />
                    <div
                      className="h-1.5 w-1/3 rounded-full opacity-60"
                      style={{ background: template.swatch[1] }}
                    />
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <h2 className="fk-card-title">
                    {VISUAL_STYLE_LABELS[template.key]}
                  </h2>
                  <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-ink-muted">
                    {template.description}
                  </p>
                  <p className="mt-3 text-[12px] text-ink-muted">
                    {template.formats}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() =>
                      toast.success(
                        `${VISUAL_STYLE_LABELS[template.key]} will be offered as the default in the wizard.`,
                      )
                    }
                  >
                    Use template
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
