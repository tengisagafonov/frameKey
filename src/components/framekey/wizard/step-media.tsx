"use client";

import { AlertTriangle, RotateCw, Star, X } from "lucide-react";
import { UploadZone } from "@/components/framekey/upload-zone";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { DraftPhotoInput } from "@/lib/store";
import { PHOTO_CATEGORY_LABELS, type PhotoCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

export const MIN_PHOTOS = 5;

export function StepMedia({
  photos,
  coverIndex,
  onChange,
  onCoverChange,
}: {
  photos: DraftPhotoInput[];
  coverIndex: number;
  onChange: (photos: DraftPhotoInput[]) => void;
  onCoverChange: (index: number) => void;
}) {
  const lowRes = photos.filter((p) => p.width > 0 && p.width < 1080);

  function update(index: number, patch: Partial<DraftPhotoInput>) {
    onChange(photos.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  }

  function remove(index: number) {
    onChange(photos.filter((_, i) => i !== index));
    if (index === coverIndex) onCoverChange(0);
    else if (index < coverIndex) onCoverChange(Math.max(0, coverIndex - 1));
  }

  return (
    <div className="space-y-6">
      <UploadZone
        compact={photos.length > 0}
        onAdd={(added) => onChange([...photos, ...added])}
      />

      {photos.length > 0 && photos.length < MIN_PHOTOS && (
        <Alert>
          <AlertTriangle className="size-4 text-warning" />
          <AlertTitle>
            Add at least {MIN_PHOTOS} photos to create a complete campaign.
          </AlertTitle>
          <AlertDescription>
            You have {photos.length}. FrameKey can continue with fewer, but the
            carousel and brochure will be thin.
          </AlertDescription>
        </Alert>
      )}

      {lowRes.length > 0 && (
        <Alert>
          <AlertTriangle className="size-4 text-warning" />
          <AlertTitle>
            {lowRes.length === 1
              ? "This photo may be too small for high-quality output."
              : `${lowRes.length} photos may be too small for high-quality output.`}
          </AlertTitle>
          <AlertDescription>
            Keep them anyway, or replace them with larger files. Anything under
            1080px wide cannot be used for stories.
          </AlertDescription>
        </Alert>
      )}

      {photos.length > 0 && (
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="fk-section-title text-[20px]">
              {photos.length} photo{photos.length === 1 ? "" : "s"}
            </h3>
            <p className="text-[12px] text-ink-muted">
              Categories are suggested from the file names — correct any that
              are wrong.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {photos.map((photo, index) => {
              const isCover = index === coverIndex;
              const tooSmall = photo.width > 0 && photo.width < 1080;

              return (
                <div
                  key={`${photo.name}-${index}`}
                  className={cn(
                    "overflow-hidden rounded-lg border bg-surface shadow-card",
                    isCover ? "border-ink ring-1 ring-ink" : "border-hairline",
                  )}
                >
                  <div className="relative aspect-4/3 bg-sunken">
                    <img
                      src={photo.dataUrl}
                      alt={photo.name}
                      className="size-full object-cover"
                      style={
                        photo.rotation
                          ? {
                              transform: `rotate(${photo.rotation}deg) scale(1.35)`,
                            }
                          : undefined
                      }
                    />

                    {isCover && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-sm bg-lime px-1.5 py-0.5 text-[10px] font-medium text-lime-ink">
                        <Star className="size-3" aria-hidden />
                        Cover
                      </span>
                    )}

                    {tooSmall && (
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-sm bg-warning px-1.5 py-0.5 text-[10px] font-medium text-white">
                        <AlertTriangle className="size-3" aria-hidden />
                        {photo.width}px wide
                      </span>
                    )}

                    <div className="absolute top-2 right-2 flex gap-1">
                      <button
                        type="button"
                        onClick={() => onCoverChange(index)}
                        title="Mark as cover"
                        aria-label="Mark as cover"
                        className="flex size-6 items-center justify-center rounded-sm bg-surface/90 text-ink-muted hover:text-ink"
                      >
                        <Star className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          update(index, {
                            rotation: (((photo.rotation ?? 0) + 90) %
                              360) as DraftPhotoInput["rotation"],
                          })
                        }
                        title="Rotate"
                        aria-label="Rotate photo"
                        className="flex size-6 items-center justify-center rounded-sm bg-surface/90 text-ink-muted hover:text-ink"
                      >
                        <RotateCw className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        title="Remove photo"
                        aria-label="Remove photo"
                        className="flex size-6 items-center justify-center rounded-sm bg-surface/90 text-ink-muted hover:text-danger"
                      >
                        <X className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5">
                    <Select
                      value={photo.category}
                      onValueChange={(v) =>
                        update(index, { category: v as PhotoCategory })
                      }
                    >
                      <SelectTrigger className="h-8 w-full bg-surface text-[13px]" size="sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          Object.keys(PHOTO_CATEGORY_LABELS) as PhotoCategory[]
                        ).map((key) => (
                          <SelectItem key={key} value={key}>
                            {PHOTO_CATEGORY_LABELS[key]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
