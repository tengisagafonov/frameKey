import { cn } from "@/lib/utils";
import {
  PROJECT_STATUS_LABELS,
  type AssetStatus,
  type ProjectStatus,
} from "@/lib/types";

const PROJECT_STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-sunken text-ink-muted border-hairline",
  uploading: "bg-info-bg text-info border-info/25",
  generating: "bg-lime text-lime-ink border-lime",
  ready: "bg-success-bg text-success border-success/25",
  "needs-review": "bg-warning-bg text-warning border-warning/30",
  exported: "bg-info-bg text-info border-info/25",
  archived: "bg-sunken text-ink-muted border-hairline",
};

export function StatusBadge({
  status,
  className,
}: {
  status: ProjectStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap",
        PROJECT_STATUS_STYLES[status],
        className,
      )}
    >
      {status === "generating" && (
        <span
          className="size-1.5 rounded-full bg-lime-ink animate-pulse"
          aria-hidden
        />
      )}
      {PROJECT_STATUS_LABELS[status]}
    </span>
  );
}

const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  waiting: "Waiting",
  processing: "Processing",
  complete: "Complete",
  failed: "Attention required",
};

const ASSET_STATUS_STYLES: Record<AssetStatus, string> = {
  waiting: "bg-sunken text-ink-muted border-hairline",
  processing: "bg-lime text-lime-ink border-lime",
  complete: "bg-success-bg text-success border-success/25",
  failed: "bg-danger-bg text-danger border-danger/30",
};

export function AssetStatusBadge({
  status,
  label,
  className,
}: {
  status: AssetStatus;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        ASSET_STATUS_STYLES[status],
        className,
      )}
    >
      {status === "processing" && (
        <span
          className="size-1.5 rounded-full bg-lime-ink animate-pulse"
          aria-hidden
        />
      )}
      {label ?? ASSET_STATUS_LABELS[status]}
    </span>
  );
}
