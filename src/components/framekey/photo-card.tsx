"use client";

import { AlertTriangle, Check, Star } from "lucide-react";
import { DisclosureBadge } from "./disclosure-badge";
import { PHOTO_CATEGORY_LABELS, type Photo } from "@/lib/types";
import { cn } from "@/lib/utils";

export type PhotoVariant = "original" | "enhanced";

export function PhotoCard({
  photo,
  variant = "enhanced",
  selected,
  onSelect,
  onOpen,
  actions,
  className,
}: {
  photo: Photo;
  variant?: PhotoVariant;
  selected?: boolean;
  onSelect?: () => void;
  onOpen?: () => void;
  actions?: React.ReactNode;
  className?: string;
}) {
  const showEnhanced = variant === "enhanced" && !!photo.enhancedUrl;
  const src = showEnhanced ? photo.enhancedUrl! : photo.originalUrl;

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-lg border bg-surface shadow-card transition-shadow hover:shadow-raised",
        selected ? "border-ink ring-1 ring-ink" : "border-hairline",
        className,
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-4/3 w-full overflow-hidden bg-sunken focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
        aria-label={`Open ${PHOTO_CATEGORY_LABELS[photo.category]} photo`}
      >
        <img
          src={src}
          alt=""
          className={cn(
            "size-full object-cover",
            showEnhanced && "fk-enhanced",
            photo.rotation !== 0 && "transition-transform",
          )}
          style={
            photo.rotation !== 0
              ? { transform: `rotate(${photo.rotation}deg) scale(1.35)` }
              : undefined
          }
        />

        <div className="absolute top-2 left-2 flex flex-wrap gap-1.5">
          {photo.isCover && (
            <span className="inline-flex items-center gap-1 rounded-sm bg-lime px-1.5 py-0.5 text-[10px] font-medium text-lime-ink">
              <Star className="size-3" aria-hidden />
              Cover
            </span>
          )}
          <span className="rounded-sm bg-surface/90 px-1.5 py-0.5 text-[10px] font-medium text-ink backdrop-blur-[2px]">
            {showEnhanced ? "Enhanced" : "Original"}
          </span>
        </div>

        <div className="absolute right-2 bottom-2 flex flex-wrap justify-end gap-1.5">
          {photo.quality.warning && (
            <span
              className="inline-flex items-center gap-1 rounded-sm bg-warning px-1.5 py-0.5 text-[10px] font-medium text-white"
              title={photo.quality.warning}
            >
              <AlertTriangle className="size-3" aria-hidden />
              Low resolution
            </span>
          )}
          <DisclosureBadge photo={photo} />
        </div>
      </button>

      {onSelect && (
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selected}
          aria-label={selected ? "Deselect photo" : "Select photo"}
          className={cn(
            "absolute top-2 right-2 flex size-6 items-center justify-center rounded-sm border transition-colors",
            selected
              ? "border-ink bg-ink text-white"
              : "border-white/70 bg-surface/80 text-transparent hover:text-ink-muted",
          )}
        >
          <Check className="size-3.5" aria-hidden />
        </button>
      )}

      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <span className="truncate text-[13px] text-ink-muted">
          {PHOTO_CATEGORY_LABELS[photo.category]}
        </span>
        {actions}
      </div>
    </div>
  );
}
