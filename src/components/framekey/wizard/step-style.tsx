"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFrameKey } from "@/lib/store";
import {
  TONE_LABELS,
  VISUAL_STYLE_LABELS,
  type Tone,
  type VisualStyle,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import type { WizardDraft } from "./schema";

const LANGUAGES = [
  "English (UK)",
  "English (US)",
  "German",
  "French",
  "Spanish",
];

const RATIOS = [
  { value: "4:5", label: "4:5 — portrait feed" },
  { value: "1:1", label: "1:1 — square" },
  { value: "9:16", label: "9:16 — stories and reels" },
  { value: "16:9", label: "16:9 — landscape" },
];

export function StepStyle({
  style,
  onChange,
}: {
  style: WizardDraft["style"];
  onChange: (next: WizardDraft["style"]) => void;
}) {
  const brandKit = useFrameKey((s) => s.brandKit);

  function set<K extends keyof WizardDraft["style"]>(
    key: K,
    value: WizardDraft["style"][K],
  ) {
    onChange({ ...style, [key]: value });
  }

  return (
    <div className="space-y-8">
      <section className="rounded-lg border border-hairline bg-surface p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="fk-card-title">Brand Kit</h3>
            <p className="mt-1 text-[13px] text-ink-muted">
              {brandKit.companyName} · {brandKit.agentName}
            </p>
          </div>
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-sm text-[13px] font-medium text-white"
            style={{ background: brandKit.primaryColor }}
          >
            {brandKit.logoText}
          </span>
        </div>
      </section>

      <section>
        <h3 className="fk-section-title text-[20px]">Tone of voice</h3>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(TONE_LABELS) as Tone[]).map((tone) => (
            <button
              key={tone}
              type="button"
              onClick={() => set("tone", tone)}
              aria-pressed={style.tone === tone}
              className={cn(
                "rounded-md border px-3.5 py-2.5 text-left text-[14px] transition-colors",
                style.tone === tone
                  ? "border-ink bg-lime/25 font-medium"
                  : "border-hairline bg-surface hover:border-hairline-strong",
              )}
            >
              {TONE_LABELS[tone]}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="fk-section-title text-[20px]">Visual style</h3>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(VISUAL_STYLE_LABELS) as VisualStyle[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => set("visualStyle", s)}
              aria-pressed={style.visualStyle === s}
              className={cn(
                "rounded-md border px-3.5 py-2.5 text-left text-[14px] transition-colors",
                style.visualStyle === s
                  ? "border-ink bg-lime/25 font-medium"
                  : "border-hairline bg-surface hover:border-hairline-strong",
              )}
            >
              {VISUAL_STYLE_LABELS[s]}
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-[13px]">Language</Label>
          <Select
            value={style.language}
            onValueChange={(v) => set("language", v)}
          >
            <SelectTrigger className="w-full bg-surface">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-[13px]">Main image ratio</Label>
          <Select
            value={style.imageRatio}
            onValueChange={(v) => set("imageRatio", v)}
          >
            <SelectTrigger className="w-full bg-surface">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RATIOS.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-hairline bg-surface p-4">
        <label className="flex items-center justify-between gap-4">
          <span className="text-[14px]">Include logo on visuals</span>
          <Switch
            checked={style.includeLogo}
            onCheckedChange={(v) => set("includeLogo", v)}
          />
        </label>
        <div className="h-px bg-hairline" />
        <label className="flex items-center justify-between gap-4">
          <span className="text-[14px]">Include agent details</span>
          <Switch
            checked={style.includeAgentDetails}
            onCheckedChange={(v) => set("includeAgentDetails", v)}
          />
        </label>
      </section>
    </div>
  );
}
