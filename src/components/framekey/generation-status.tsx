"use client";

import { AlertTriangle, Check, Loader2 } from "lucide-react";
import type { RunProgress } from "@/lib/generation/stages";
import { remainingLabel } from "@/lib/generation/stages";
import { cn } from "@/lib/utils";

/**
 * The seven stages of a run, with a bar that moves because time has passed —
 * not because a component is counting. Leaving this screen and coming back
 * shows the truth rather than a restarted animation.
 */
export function GenerationStatus({
  progress,
  className,
}: {
  progress: RunProgress;
  className?: string;
}) {
  const remaining = remainingLabel(progress);

  return (
    <div className={cn("rounded-lg border border-hairline bg-surface", className)}>
      <div className="border-b border-hairline p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="fk-section-title">
            {progress.done ? "Campaign ready" : "Building your campaign"}
          </h2>
          <span className="text-[13px] text-ink-muted">
            {Math.round(progress.overall * 100)}%
          </span>
        </div>

        <div
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-sunken"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress.overall * 100)}
        >
          <div
            className="h-full rounded-full bg-lime transition-[width] duration-300 ease-linear"
            style={{ width: `${progress.overall * 100}%` }}
          />
        </div>

        <p className="mt-3 text-[13px] text-ink-muted">
          {remaining ??
            "Everything has been generated. You can review it whenever you like."}
        </p>
      </div>

      <ol className="divide-y divide-hairline">
        {progress.stages.map((stage) => (
          <li
            key={stage.key}
            className="flex items-center gap-3 px-5 py-3 text-[14px]"
          >
            <span className="flex size-5 shrink-0 items-center justify-center">
              {stage.status === "complete" && (
                <Check className="size-4 text-success" aria-hidden />
              )}
              {stage.status === "processing" && (
                <Loader2
                  className="size-4 animate-spin text-ink"
                  aria-hidden
                />
              )}
              {stage.status === "failed" && (
                <AlertTriangle className="size-4 text-danger" aria-hidden />
              )}
              {stage.status === "waiting" && (
                <span
                  className="size-1.5 rounded-full bg-hairline-strong"
                  aria-hidden
                />
              )}
            </span>

            <span
              className={cn(
                "flex-1",
                stage.status === "waiting" && "text-ink-muted",
                stage.status === "processing" && "font-medium",
              )}
            >
              {stage.label}
            </span>

            {stage.status === "processing" && (
              <span className="text-[12px] text-ink-muted tabular-nums">
                {Math.round(stage.progress * 100)}%
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
