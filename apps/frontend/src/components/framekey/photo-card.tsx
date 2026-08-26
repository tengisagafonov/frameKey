
import {
  AlertTriangle,
  Check,
  Download,
  EyeOff,
  Loader2,
  Sparkles,
  Star,
} from "lucide-react";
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
  onToggleFavorite,
  onAiEdit,
  onDownload,
  draggable,
  actions,
  className,
}: {
  photo: Photo;
  variant?: PhotoVariant;
  selected?: boolean;
  onSelect?: () => void;
  onOpen?: () => void;
  onToggleFavorite?: () => void;
  onAiEdit?: () => void;
  onDownload?: () => void;
  draggable?: boolean;
  actions?: React.ReactNode;
  className?: string;
}) {
  const showEnhanced = variant === "enhanced" && !!photo.enhancedUrl;
  const src = showEnhanced ? photo.enhancedUrl! : photo.originalUrl;
  const processing = photo.status === "processing";

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-lg border bg-surface shadow-card transition-shadow hover:shadow-raised",
        selected ? "border-ink ring-1 ring-ink" : "border-hairline",
        photo.hidden && "opacity-60",
        draggable && "cursor-grab active:cursor-grabbing",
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
            showEnhanced && !photo.edits.some((e) => e.url) && "fk-enhanced",
            photo.rotation !== 0 && "transition-transform",
          )}
          style={
            photo.rotation !== 0
              ? { transform: `rotate(${photo.rotation}deg) scale(1.35)` }
              : undefined
          }
        />

        {processing && (
          <span className="absolute inset-0 flex items-center justify-center bg-ink/40 backdrop-blur-[1px]">
            <span className="inline-flex items-center gap-2 rounded-md bg-surface/95 px-2.5 py-1.5 text-[12px] font-medium text-ink">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Enhancing…
            </span>
          </span>
        )}

        <div className="absolute top-2 left-2 flex flex-wrap gap-1.5">
          {photo.isCover && (
            <span className="inline-flex items-center gap-1 rounded-sm bg-lime px-1.5 py-0.5 text-[10px] font-medium text-lime-ink">
              <Star className="size-3" aria-hidden />
              Cover
            </span>
          )}
          {photo.hidden && (
            <span className="inline-flex items-center gap-1 rounded-sm bg-surface/90 px-1.5 py-0.5 text-[10px] font-medium text-ink-muted backdrop-blur-[2px]">
              <EyeOff className="size-3" aria-hidden />
              Hidden
            </span>
          )}
          {photo.status === "failed" && (
            <span
              className="inline-flex items-center gap-1 rounded-sm bg-warning px-1.5 py-0.5 text-[10px] font-medium text-white"
              title={photo.error}
            >
              <AlertTriangle className="size-3" aria-hidden />
              Edit failed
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

      <div className="flex items-center justify-between gap-1 px-3 py-2.5">
        <span className="min-w-0 truncate text-[13px] text-ink-muted">
          {PHOTO_CATEGORY_LABELS[photo.category]}
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              aria-label="Download photo"
              className="flex size-6 items-center justify-center rounded-sm text-ink-muted opacity-0 transition-opacity group-hover:opacity-100 hover:bg-sunken hover:text-ink focus-visible:opacity-100"
            >
              <Download className="size-4" aria-hidden />
            </button>
          )}
          {onAiEdit && (
            <button
              type="button"
              onClick={onAiEdit}
              disabled={processing}
              aria-label="AI edit photo"
              className="flex size-6 items-center justify-center rounded-sm text-ink-muted opacity-0 transition-opacity group-hover:opacity-100 hover:bg-sunken hover:text-ink focus-visible:opacity-100 disabled:opacity-40"
            >
              <Sparkles className="size-4" aria-hidden />
            </button>
          )}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-pressed={photo.favorite}
              aria-label={photo.favorite ? "Unfavorite photo" : "Favorite photo"}
              className={cn(
                "flex size-6 items-center justify-center rounded-sm transition-opacity hover:bg-sunken",
                photo.favorite
                  ? "text-warning opacity-100"
                  : "text-ink-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-ink",
              )}
            >
              <Star
                className={cn("size-4", photo.favorite && "fill-current")}
                aria-hidden
              />
            </button>
          )}
          {actions}
        </div>
      </div>
    </div>
  );
}
