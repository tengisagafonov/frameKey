import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-hairline bg-surface/60 text-center",
        compact ? "px-6 py-10" : "px-8 py-20",
        className,
      )}
    >
      {Icon && (
        <span className="mb-4 flex size-11 items-center justify-center rounded-full bg-sunken">
          <Icon className="size-5 text-ink-muted" aria-hidden />
        </span>
      )}
      <h3 className={compact ? "fk-card-title" : "fk-section-title"}>{title}</h3>
      {description && (
        <p className="mt-2 max-w-md text-[14px] leading-relaxed text-ink-muted">
          {description}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
