"use client";

import { Check } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ALL_OUTPUTS, PACKAGES, packageByKey } from "@/lib/packages";
import { OUTPUT_LABELS, type OutputKey, type OutputPackage } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StepOutputs({
  selectedPackage,
  outputs,
  onChange,
}: {
  selectedPackage: OutputPackage;
  outputs: OutputKey[];
  onChange: (next: { package: OutputPackage; outputs: OutputKey[] }) => void;
}) {
  function choosePackage(key: OutputPackage) {
    // Switching to Custom keeps whatever was already selected as the starting
    // point, rather than emptying the list and making the user start again.
    onChange({
      package: key,
      outputs: key === "custom" ? outputs : packageByKey(key).outputs,
    });
  }

  function toggleOutput(key: OutputKey) {
    const next = outputs.includes(key)
      ? outputs.filter((o) => o !== key)
      : [...outputs, key];
    onChange({ package: "custom", outputs: next });
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2">
        {PACKAGES.map((pkg) => {
          const active = selectedPackage === pkg.key;
          const items =
            pkg.key === "custom" ? outputs : pkg.outputs;

          return (
            <button
              key={pkg.key}
              type="button"
              onClick={() => choosePackage(pkg.key)}
              aria-pressed={active}
              className={cn(
                "rounded-lg border p-4 text-left transition-colors",
                active
                  ? "border-ink bg-surface ring-1 ring-ink"
                  : "border-hairline bg-surface hover:border-hairline-strong",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="fk-card-title">{pkg.name}</h3>
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border",
                    active
                      ? "border-ink bg-lime text-lime-ink"
                      : "border-hairline",
                  )}
                >
                  {active && <Check className="size-3" aria-hidden />}
                </span>
              </div>

              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
                {pkg.description}
              </p>

              {items.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {items.slice(0, 4).map((key) => (
                    <li key={key} className="text-[12px] text-ink-muted">
                      {OUTPUT_LABELS[key]}
                    </li>
                  ))}
                  {items.length > 4 && (
                    <li className="text-[12px] text-ink-muted">
                      and {items.length - 4} more
                    </li>
                  )}
                </ul>
              )}
            </button>
          );
        })}
      </div>

      <div>
        <h3 className="fk-section-title text-[20px]">Everything you will get</h3>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          Tick or untick anything — the package switches to Custom if you change
          it.
        </p>

        <div className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_OUTPUTS.map((key) => (
            <label
              key={key}
              className="flex cursor-pointer items-center gap-2.5 text-[14px]"
            >
              <Checkbox
                checked={outputs.includes(key)}
                onCheckedChange={() => toggleOutput(key)}
              />
              {OUTPUT_LABELS[key]}
            </label>
          ))}
        </div>

        {outputs.length === 0 && (
          <p className="mt-4 text-[13px] text-danger">
            Choose at least one format to generate.
          </p>
        )}
      </div>
    </div>
  );
}
