"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Copy as CopyIcon,
  Download,
  Megaphone,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/framekey/empty-state";
import { ProjectShell } from "@/components/framekey/project-shell";
import { AssetStatusBadge } from "@/components/framekey/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { projectPhotos, projectSocial, useFrameKey } from "@/lib/store";
import {
  SOCIAL_FORMAT_LABELS,
  SOCIAL_PLATFORM_LABELS,
  type Photo,
  type SocialAsset,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type View = "grid" | "platform" | "format";

const VIEWS: Array<{ key: View; label: string }> = [
  { key: "grid", label: "Grid" },
  { key: "platform", label: "By platform" },
  { key: "format", label: "By format" },
];

export default function SocialPage() {
  const state = useFrameKey();
  const [view, setView] = useState<View>("grid");
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <ProjectShell>
      {(project) => {
        const assets = projectSocial(state, project.id);
        const photos = projectPhotos(state, project.id);
        const open = assets.find((a) => a.id === openId) ?? null;

        if (assets.length === 0) {
          return (
            <EmptyState
              icon={Megaphone}
              title="No social assets yet"
              description="Social assets are laid out during generation. Start a run from the project overview and they will appear here."
            />
          );
        }

        const groups: Array<{ title: string; items: SocialAsset[] }> =
          view === "grid"
            ? [{ title: "", items: assets }]
            : view === "platform"
              ? Object.entries(
                  assets.reduce<Record<string, SocialAsset[]>>((acc, a) => {
                    (acc[a.platform] ??= []).push(a);
                    return acc;
                  }, {}),
                ).map(([key, items]) => ({
                  title:
                    SOCIAL_PLATFORM_LABELS[
                      key as keyof typeof SOCIAL_PLATFORM_LABELS
                    ],
                  items,
                }))
              : Object.entries(
                  assets.reduce<Record<string, SocialAsset[]>>((acc, a) => {
                    (acc[a.format] ??= []).push(a);
                    return acc;
                  }, {}),
                ).map(([key, items]) => ({
                  title:
                    SOCIAL_FORMAT_LABELS[
                      key as keyof typeof SOCIAL_FORMAT_LABELS
                    ],
                  items,
                }));

        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1 rounded-md border border-hairline bg-surface p-0.5">
                {VIEWS.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setView(v.key)}
                    className={cn(
                      "rounded-[4px] px-3 py-1.5 text-[13px] transition-colors",
                      view === v.key
                        ? "bg-ink text-white"
                        : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              <span className="text-[13px] text-ink-muted">
                {assets.length} assets
              </span>
            </div>

            {groups.map((group) => (
              <section key={group.title || "all"}>
                {group.title && (
                  <h2 className="fk-section-title text-[20px]">{group.title}</h2>
                )}
                <div
                  className={cn(
                    "grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
                    group.title && "mt-3",
                  )}
                >
                  {group.items.map((asset) => (
                    <SocialTile
                      key={asset.id}
                      asset={asset}
                      photos={photos}
                      onOpen={() => setOpenId(asset.id)}
                    />
                  ))}
                </div>
              </section>
            ))}

            <AssetDialog
              asset={open}
              photos={photos}
              onClose={() => setOpenId(null)}
            />
          </div>
        );
      }}
    </ProjectShell>
  );
}

function photoSrc(photos: Photo[], id?: string): string | undefined {
  const photo = photos.find((p) => p.id === id);
  return photo?.enhancedUrl ?? photo?.originalUrl;
}

function SocialTile({
  asset,
  photos,
  onOpen,
}: {
  asset: SocialAsset;
  photos: Photo[];
  onOpen: () => void;
}) {
  const retry = useFrameKey((s) => s.retrySocialAsset);
  const src =
    photoSrc(photos, asset.photoId) ??
    photoSrc(photos, asset.slides?.[0]?.photoId);

  if (asset.status === "failed") {
    return (
      <div className="flex flex-col rounded-lg border border-danger/30 bg-danger-bg/40 p-4">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
          <div className="min-w-0">
            <h3 className="fk-card-title">This asset could not be generated.</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
              {asset.error}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              retry(asset.id);
              toast.info(
                "Still failing — the underlying photo has not changed.",
              );
            }}
          >
            Try again
          </Button>
          <Button size="sm" variant="ghost" disabled>
            Change settings
          </Button>
          <Button size="sm" variant="ghost" disabled>
            Contact support
          </Button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group overflow-hidden rounded-lg border border-hairline bg-surface text-left shadow-card transition-shadow hover:shadow-raised focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
    >
      <div
        className="relative bg-sunken"
        style={{ aspectRatio: asset.ratio }}
      >
        {src && (
          <img src={src} alt="" className="fk-enhanced size-full object-cover" />
        )}

        {asset.headline && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-graphite/90 to-transparent p-3">
            <span className="fk-display block text-[15px] leading-tight text-white">
              {asset.headline}
            </span>
          </div>
        )}

        {asset.format === "carousel" && asset.slides && (
          <span className="absolute top-2 right-2 rounded-sm bg-graphite/85 px-1.5 py-0.5 text-[10px] font-medium text-white">
            {asset.slides.length} slides
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <span className="truncate text-[13px]">
          {SOCIAL_PLATFORM_LABELS[asset.platform]}{" "}
          <span className="text-ink-muted">
            {SOCIAL_FORMAT_LABELS[asset.format]}
          </span>
        </span>
        <AssetStatusBadge status={asset.status} />
      </div>
    </button>
  );
}

function AssetDialog({
  asset,
  photos,
  onClose,
}: {
  asset: SocialAsset | null;
  photos: Photo[];
  onClose: () => void;
}) {
  const reorderSlides = useFrameKey((s) => s.reorderSlides);
  const removeSlide = useFrameKey((s) => s.removeSlide);
  const updateSlide = useFrameKey((s) => s.updateSlide);

  return (
    <Dialog open={!!asset} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-5xl sm:max-w-5xl">
        {asset && (
          <>
            <DialogHeader>
              <DialogTitle className="fk-section-title">
                {SOCIAL_PLATFORM_LABELS[asset.platform]}{" "}
                {SOCIAL_FORMAT_LABELS[asset.format]}
              </DialogTitle>
            </DialogHeader>

            {asset.format === "carousel" && asset.slides ? (
              <div className="space-y-4">
                <p className="text-[13px] text-ink-muted">
                  Reorder, edit or remove slides. The first slide is what stops
                  the scroll.
                </p>

                <div className="flex gap-4 overflow-x-auto pb-2 fk-scroll-x">
                  {asset.slides.map((slide, index) => (
                    <div
                      key={slide.id}
                      className="w-56 shrink-0 overflow-hidden rounded-lg border border-hairline bg-surface"
                    >
                      <div
                        className="relative bg-sunken"
                        style={{ aspectRatio: asset.ratio }}
                      >
                        {photoSrc(photos, slide.photoId) && (
                          <img
                            src={photoSrc(photos, slide.photoId)}
                            alt=""
                            className="fk-enhanced size-full object-cover"
                          />
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-graphite/90 to-transparent p-3">
                          <span className="fk-display block text-[15px] leading-tight text-white">
                            {slide.headline}
                          </span>
                          {slide.subline && (
                            <span className="mt-0.5 block text-[12px] text-white/80">
                              {slide.subline}
                            </span>
                          )}
                        </div>
                        <span className="absolute top-2 left-2 rounded-sm bg-graphite/85 px-1.5 py-0.5 text-[10px] font-medium text-white">
                          {index + 1}
                        </span>
                      </div>

                      <div className="space-y-2 p-2.5">
                        <Input
                          value={slide.headline}
                          onChange={(e) =>
                            updateSlide(asset.id, slide.id, {
                              headline: e.target.value,
                            })
                          }
                          className="h-8 bg-surface text-[13px]"
                          aria-label="Slide headline"
                        />

                        <Select
                          value={slide.photoId}
                          onValueChange={(v) =>
                            updateSlide(asset.id, slide.id, { photoId: v })
                          }
                        >
                          <SelectTrigger
                            className="h-8 w-full bg-surface text-[13px]"
                            size="sm"
                          >
                            <SelectValue placeholder="Replace photo" />
                          </SelectTrigger>
                          <SelectContent>
                            {photos.map((p, i) => (
                              <SelectItem key={p.id} value={p.id}>
                                Photo {i + 1}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <div className="flex items-center justify-between">
                          <div className="flex gap-1">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() =>
                                reorderSlides(asset.id, index, index - 1)
                              }
                              aria-label="Move slide earlier"
                              className="flex size-7 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink disabled:opacity-30"
                            >
                              <ArrowLeft className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={index === asset.slides!.length - 1}
                              onClick={() =>
                                reorderSlides(asset.id, index, index + 1)
                              }
                              aria-label="Move slide later"
                              className="flex size-7 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink disabled:opacity-30"
                            >
                              <ArrowRight className="size-3.5" />
                            </button>
                          </div>

                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                toast.info(
                                  "Regenerating a single slide needs the generation backend.",
                                )
                              }
                              aria-label="Regenerate slide"
                              className="flex size-7 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
                            >
                              <RefreshCw className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSlide(asset.id, slide.id)}
                              aria-label="Remove slide"
                              className="flex size-7 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-danger"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
                <div
                  className="overflow-hidden rounded-lg bg-sunken"
                  style={{ aspectRatio: asset.ratio }}
                >
                  {photoSrc(photos, asset.photoId) && (
                    <img
                      src={photoSrc(photos, asset.photoId)}
                      alt=""
                      className="fk-enhanced size-full object-cover"
                    />
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <h3 className="fk-card-title">Caption</h3>
                    <Textarea
                      defaultValue={asset.caption}
                      rows={10}
                      className="mt-2 bg-surface text-[14px] leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-hairline pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(asset.caption);
                  toast.success("Caption copied");
                }}
              >
                <CopyIcon className="size-3.5" aria-hidden />
                Copy caption
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  toast.info("Download is simulated in this prototype.")
                }
              >
                <Download className="size-3.5" aria-hidden />
                Download
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
