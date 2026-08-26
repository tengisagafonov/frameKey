
import { useState } from "react";
import {
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy as CopyIcon,
  History,
  Languages,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/framekey/empty-state";
import { ProjectShell } from "@/components/framekey/project-shell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { expand, readingTime, shorten, wordCount } from "@/lib/copy-transforms";
import { projectCopy, useFrameKey } from "@/lib/store";
import {
  COPY_KIND_LABELS,
  TONE_LABELS,
  type CopyAsset,
  type Tone,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const VARIANT_LABELS: Record<string, string> = {
  standard: "Standard",
  premium: "Premium",
  lifestyle: "Lifestyle",
};

export default function CopyPage() {
  const state = useFrameKey();
  const selectVariant = useFrameKey((s) => s.selectCopyVariant);
  const updateCopyText = useFrameKey((s) => s.updateCopyText);
  const restoreVersion = useFrameKey((s) => s.restoreCopyVersion);
  const regenerateCopy = useFrameKey((s) => s.regenerateCopy);
  const updateProject = useFrameKey((s) => s.updateProject);

  const [activeId, setActiveId] = useState<string | null>(null);

  return (
    <ProjectShell>
      {(project) => {
        const assets = projectCopy(state, project.id);
        const active =
          assets.find((a) => a.id === activeId) ?? assets[0] ?? null;

        if (assets.length === 0) {
          return (
            <EmptyState
              title="No copy yet"
              description="Copy is written during generation. Start a run from the project overview and it will appear here."
            />
          );
        }

        return (
          <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)_260px]">
            {/* Sections */}
            <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible fk-scroll-x">
              {assets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setActiveId(asset.id)}
                  className={cn(
                    "rounded-md px-3 py-2 text-left text-[14px] whitespace-nowrap transition-colors lg:whitespace-normal",
                    active?.id === asset.id
                      ? "bg-sunken font-medium text-ink"
                      : "text-ink-muted hover:bg-sunken/60 hover:text-ink",
                  )}
                >
                  {COPY_KIND_LABELS[asset.kind]}
                </button>
              ))}
            </nav>

            {active && (
              <CopyEditor
                key={active.id}
                asset={active}
                features={project.keyFeatures}
                address={project.address}
                onSelectVariant={(vid) => selectVariant(active.id, vid)}
                onSave={(text, reason) =>
                  updateCopyText(active.id, text, reason)
                }
                onRestore={(index) => restoreVersion(active.id, index)}
                onRegenerate={() => {
                  toast.promise(regenerateCopy(active.id), {
                    loading: "Rewriting with the AI copywriter…",
                    success: "Regenerated from your photos and facts",
                    error: (e: Error) => e.message,
                  });
                }}
              />
            )}

            {/* Settings */}
            <aside className="space-y-5">
              <div className="rounded-lg border border-hairline bg-surface p-4">
                <h3 className="fk-card-title">Generation settings</h3>

                <div className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-[13px]">Language</Label>
                    <Select
                      value={project.settings.language}
                      onValueChange={(v) =>
                        updateProject(project.id, {
                          settings: { ...project.settings, language: v },
                        })
                      }
                    >
                      <SelectTrigger className="w-full bg-surface" size="sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["English (UK)", "English (US)", "German", "French", "Spanish"].map(
                          (l) => (
                            <SelectItem key={l} value={l}>
                              {l}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[13px]">Tone</Label>
                    <Select
                      value={project.settings.tone}
                      onValueChange={(v) =>
                        updateProject(project.id, {
                          settings: { ...project.settings, tone: v as Tone },
                        })
                      }
                    >
                      <SelectTrigger className="w-full bg-surface" size="sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(TONE_LABELS) as Tone[]).map((t) => (
                          <SelectItem key={t} value={t}>
                            {TONE_LABELS[t]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[13px]">Target audience</Label>
                    <Input
                      defaultValue="First-time buyers and young families"
                      className="bg-surface"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[13px]">Important features</Label>
                    <Textarea
                      rows={3}
                      defaultValue={project.keyFeatures.join("\n")}
                      className="bg-surface text-[13px]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[13px]">Words to avoid</Label>
                    <Input
                      placeholder="cosy, deceptively spacious"
                      className="bg-surface"
                    />
                  </div>
                </div>

                <p className="mt-4 border-t border-hairline pt-3 text-[12px] leading-relaxed text-ink-muted">
                  These settings shape the next run. In this prototype they are
                  saved but not sent anywhere.
                </p>
              </div>
            </aside>
          </div>
        );
      }}
    </ProjectShell>
  );
}

function CopyEditor({
  asset,
  features,
  address,
  onSelectVariant,
  onSave,
  onRestore,
  onRegenerate,
}: {
  asset: CopyAsset;
  features: string[];
  address: string;
  onSelectVariant: (variantId: string) => void;
  onSave: (text: string, reason: string) => void;
  onRestore: (index: number) => void;
  onRegenerate: () => void;
}) {
  const selected =
    asset.variants.find((v) => v.id === asset.selectedVariantId) ??
    asset.variants[0];
  const [text, setText] = useState(selected.text);
  const [syncedWith, setSyncedWith] = useState(selected.text);

  // The store is the source of truth: when a different variant is chosen, or a
  // version restored, the editor follows it rather than holding stale text.
  // Adjusted during render rather than in an effect — React re-runs this
  // component immediately without an extra paint.
  if (selected.text !== syncedWith) {
    setSyncedWith(selected.text);
    setText(selected.text);
  }

  const dirty = text !== selected.text;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="fk-section-title">{COPY_KIND_LABELS[asset.kind]}</h2>
        <span className="text-[12px] text-ink-muted">
          {wordCount(text)} words · {readingTime(text)}
        </span>
      </div>

      {asset.variants.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {asset.variants.map((variant) => {
            const active = variant.id === asset.selectedVariantId;
            return (
              <button
                key={variant.id}
                type="button"
                onClick={() => onSelectVariant(variant.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition-colors",
                  active
                    ? "border-ink bg-lime/30 font-medium"
                    : "border-hairline bg-surface text-ink-muted hover:text-ink",
                )}
              >
                {active && <Check className="size-3.5" aria-hidden />}
                {VARIANT_LABELS[variant.label] ?? variant.label}
              </button>
            );
          })}
        </div>
      )}

      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => dirty && onSave(text, "Edited by you")}
        rows={18}
        className="resize-y bg-surface font-sans text-[14px] leading-relaxed"
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void navigator.clipboard?.writeText(text);
            toast.success("Copied to clipboard");
          }}
        >
          <CopyIcon className="size-3.5" aria-hidden />
          Copy
        </Button>

        <Button variant="outline" size="sm" onClick={onRegenerate}>
          <RefreshCw className="size-3.5" aria-hidden />
          Regenerate
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const next = shorten(text);
            setText(next);
            onSave(next, "Shortened");
          }}
        >
          <ChevronsDownUp className="size-3.5" aria-hidden />
          Shorten
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const next = expand(text, features, address);
            setText(next);
            onSave(next, "Expanded");
          }}
        >
          <ChevronsUpDown className="size-3.5" aria-hidden />
          Expand
        </Button>

        <Button variant="outline" size="sm" disabled>
          <Languages className="size-3.5" aria-hidden />
          Translate — needs the generation backend
        </Button>

        {asset.history.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <History className="size-3.5" aria-hidden />
                Restore previous version
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="text-[12px] font-normal text-ink-muted">
                Newest first
              </DropdownMenuLabel>
              {asset.history.map((revision, i) => (
                <DropdownMenuItem
                  key={`${revision.savedAt}-${i}`}
                  onClick={() => onRestore(i)}
                  className="flex-col items-start gap-0.5"
                >
                  <span className="text-[13px] font-medium">
                    {revision.reason}
                  </span>
                  <span className="line-clamp-1 text-[12px] text-ink-muted">
                    {revision.text.slice(0, 60)}…
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {dirty && (
          <span className="ml-auto text-[12px] text-ink-muted">
            Unsaved — click outside to keep the change
          </span>
        )}
      </div>
    </div>
  );
}
