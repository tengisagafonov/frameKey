import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { disclosureFor, type Photo } from "@/lib/types";

/**
 * The disclosure label carried by an edited photo.
 *
 * Deliberately plain and always visible rather than tucked into a menu: the
 * point is that a buyer looking at the marketing knows what was changed. Light
 * enhancement (exposure, white balance, perspective) carries no label; removing
 * objects or staging a room does.
 */
export function DisclosureBadge({
  photo,
  className,
}: {
  photo: Photo;
  className?: string;
}) {
  const label = disclosureFor(photo);
  if (!label) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm bg-graphite/85 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-white backdrop-blur-[2px]",
        className,
      )}
    >
      <Info className="size-3" aria-hidden />
      {label}
    </span>
  );
}

/**
 * Longer-form note for the photo detail view, where there is room to say what
 * was actually done and to point at the original.
 */
export function DisclosureNote({ photo }: { photo: Photo }) {
  const label = disclosureFor(photo);
  if (!label) return null;

  const actions = photo.edits
    .filter((e) => e.kind !== "enhancement")
    .map((e) => e.label.toLowerCase());

  return (
    <p className="text-[13px] leading-relaxed text-ink-muted">
      <span className="font-medium text-ink">{label}.</span>{" "}
      {actions.length > 0 && <>This photo has had {actions.join(", ")}. </>}
      The original file is kept and can be viewed or exported at any time.
    </p>
  );
}
