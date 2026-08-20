import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Step {
  key: string;
  label: string;
}

export function Stepper({
  steps,
  current,
  onStepClick,
  className,
}: {
  steps: Step[];
  /** Zero-based index of the step being worked on. */
  current: number;
  onStepClick?: (index: number) => void;
  className?: string;
}) {
  return (
    <ol className={cn("flex flex-wrap items-center gap-x-2 gap-y-3", className)}>
      {steps.map((step, i) => {
        const done = i < current;
        const active = i === current;
        // Only steps already visited are navigable — jumping ahead past
        // required fields would leave the wizard in a state it cannot explain.
        const clickable = done && !!onStepClick;

        return (
          <li key={step.key} className="flex items-center gap-2">
            <button
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onStepClick(i)}
              className={cn(
                "flex items-center gap-2 rounded-full px-1 py-0.5 text-[13px] transition-colors",
                clickable && "hover:text-ink",
                active ? "text-ink" : "text-ink-muted",
                !clickable && "cursor-default",
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-[12px] font-medium",
                  done && "border-ink bg-ink text-white",
                  active && "border-ink bg-lime text-lime-ink",
                  !done && !active && "border-hairline bg-surface text-ink-muted",
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              <span className={cn("whitespace-nowrap", active && "font-medium")}>
                {step.label}
              </span>
            </button>

            {i < steps.length - 1 && (
              <span
                className="hidden h-px w-8 bg-hairline sm:block"
                aria-hidden
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
