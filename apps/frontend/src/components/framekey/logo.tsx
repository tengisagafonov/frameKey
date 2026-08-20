import { cn } from "@/lib/utils";

/**
 * The wordmark. Jean-Luc is a caps-only display face, so this is the one place
 * the all-uppercase setting is the point rather than a compromise.
 */
export function Logo({
  className,
  showMark = true,
}: {
  className?: string;
  showMark?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      {showMark && (
        <span
          className="flex size-7 shrink-0 items-center justify-center rounded-sm bg-graphite text-lime"
          aria-hidden
        >
          <span className="fk-display text-[13px] leading-none">F</span>
        </span>
      )}
      <span className="fk-display text-[19px] leading-none">FrameKey</span>
    </span>
  );
}
