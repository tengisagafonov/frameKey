import { AlertTriangle, Check, Loader2, Minus } from "lucide-react";
import type { AssetStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface ChecklistItem {
  key: string;
  label: string;
  status: AssetStatus;
  detail?: string;
}

const ICONS: Record<AssetStatus, React.ReactNode> = {
  complete: <Check className="size-4 text-success" aria-hidden />,
  processing: <Loader2 className="size-4 animate-spin text-ink" aria-hidden />,
  failed: <AlertTriangle className="size-4 text-warning" aria-hidden />,
  waiting: <Minus className="size-4 text-hairline-strong" aria-hidden />,
};

const STATUS_TEXT: Record<AssetStatus, string> = {
  complete: "Complete",
  processing: "Processing",
  failed: "Attention required",
  waiting: "Waiting",
};

/** Where the campaign has got to, stage by stage (brief §8). */
export function CampaignChecklist({
  items,
  className,
}: {
  items: ChecklistItem[];
  className?: string;
}) {
  return (
    <ol className={cn("divide-y divide-hairline", className)}>
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3 py-2.5">
          <span className="flex size-5 shrink-0 items-center justify-center">
            {ICONS[item.status]}
          </span>

          <span className="flex-1 min-w-0">
            <span
              className={cn(
                "block truncate text-[14px]",
                item.status === "waiting" && "text-ink-muted",
              )}
            >
              {item.label}
            </span>
            {item.detail && (
              <span className="block truncate text-[12px] text-ink-muted">
                {item.detail}
              </span>
            )}
          </span>

          <span
            className={cn(
              "shrink-0 text-[12px]",
              item.status === "failed" ? "text-warning" : "text-ink-muted",
            )}
          >
            {STATUS_TEXT[item.status]}
          </span>
        </li>
      ))}
    </ol>
  );
}
