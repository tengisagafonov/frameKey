"use client";

import { useMemo, useState } from "react";
import { Check, Download, Link2, Mail, Package } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  EXPORT_SELECTION_LABELS,
  type ExportFormat,
  type ExportSelectionKey,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const SELECTION_ORDER: ExportSelectionKey[] = [
  "enhanced-photos",
  "original-photos",
  "listing-copy",
  "social-posts",
  "carousel",
  "stories",
  "brochure",
];

const FORMATS: Array<{ key: ExportFormat; label: string; note: string }> = [
  { key: "zip", label: "ZIP", note: "Everything in one archive" },
  { key: "pdf", label: "PDF", note: "Brochure" },
  { key: "jpg", label: "JPG", note: "Photos and social" },
  { key: "png", label: "PNG", note: "Photos and social" },
  { key: "txt", label: "TXT", note: "Copy" },
  { key: "docx", label: "DOCX", note: "Copy" },
];

export interface PreparedExport {
  shareToken: string;
  fileCount: number;
  sizeLabel: string;
}

export function ExportPanel({
  availability,
  onPrepare,
  prepared,
  onReset,
}: {
  /** Which items the project actually has, so nothing offers an empty download. */
  availability: Partial<Record<ExportSelectionKey, number>>;
  onPrepare: (
    selection: ExportSelectionKey[],
    formats: ExportFormat[],
  ) => PreparedExport;
  prepared: PreparedExport | null;
  onReset: () => void;
}) {
  const available = useMemo(
    () => SELECTION_ORDER.filter((key) => (availability[key] ?? 0) > 0),
    [availability],
  );

  const [selection, setSelection] = useState<ExportSelectionKey[]>(available);
  const [formats, setFormats] = useState<ExportFormat[]>(["zip", "pdf", "jpg"]);

  function toggle<T>(list: T[], value: T, set: (next: T[]) => void) {
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  if (prepared) {
    return (
      <div className="rounded-lg border border-hairline bg-surface p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success-bg">
            <Check className="size-4 text-success" aria-hidden />
          </span>
          <div>
            <h3 className="fk-section-title text-[20px]">Package ready</h3>
            <p className="mt-1 text-[14px] text-ink-muted">
              {prepared.fileCount} files · {prepared.sizeLabel}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            onClick={() =>
              toast.info("Download is simulated in this prototype.")
            }
          >
            <Download className="size-4" aria-hidden />
            Download package
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard?.writeText(
                `${window.location.origin}/share/${prepared.shareToken}`,
              );
              toast.success("Share link copied");
            }}
          >
            <Link2 className="size-4" aria-hidden />
            Copy share link
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.info("Emailing the package needs a backend.")
            }
          >
            <Mail className="size-4" aria-hidden />
            Email package
          </Button>
          <Button variant="ghost" onClick={onReset}>
            Prepare another
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section>
        <h3 className="fk-section-title text-[20px]">What to include</h3>
        <div className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {SELECTION_ORDER.map((key) => {
            const count = availability[key] ?? 0;
            const disabled = count === 0;
            return (
              <label
                key={key}
                className={cn(
                  "flex items-center gap-2.5 text-[14px]",
                  disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer",
                )}
              >
                <Checkbox
                  checked={selection.includes(key)}
                  disabled={disabled}
                  onCheckedChange={() =>
                    toggle(selection, key, setSelection)
                  }
                />
                <span className="flex-1">{EXPORT_SELECTION_LABELS[key]}</span>
                <span className="text-[12px] text-ink-muted tabular-nums">
                  {disabled ? "none" : count}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section>
        <h3 className="fk-section-title text-[20px]">Formats</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {FORMATS.map((format) => {
            const active = formats.includes(format.key);
            return (
              <button
                key={format.key}
                type="button"
                onClick={() => toggle(formats, format.key, setFormats)}
                aria-pressed={active}
                title={format.note}
                className={cn(
                  "rounded-md border px-3 py-2 text-[13px] transition-colors",
                  active
                    ? "border-ink bg-lime/30 font-medium"
                    : "border-hairline bg-surface text-ink-muted hover:text-ink",
                )}
              >
                {format.label}
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-hairline pt-5">
        <Button
          className="h-10"
          disabled={selection.length === 0 || formats.length === 0}
          onClick={() => onPrepare(selection, formats)}
        >
          <Package className="size-4" aria-hidden />
          Prepare export
        </Button>

        {selection.length === 0 && (
          <span className="text-[13px] text-ink-muted">
            Choose at least one thing to include.
          </span>
        )}
      </div>
    </div>
  );
}
