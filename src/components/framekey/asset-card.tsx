"use client";

import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { AssetStatusBadge } from "./status-badge";
import type { AssetStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * A category of generated material on the project overview: photos, copy,
 * social, brochure. Shows a preview so the user recognises it at a glance
 * rather than reading a list of nouns.
 */
export function AssetCard({
  title,
  icon: Icon,
  count,
  countLabel,
  status,
  previewSrcs = [],
  href,
  className,
}: {
  title: string;
  icon: LucideIcon;
  count: number;
  countLabel: string;
  status: AssetStatus;
  previewSrcs?: string[];
  href: string;
  className?: string;
}) {
  const previews = previewSrcs.slice(0, 3);

  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col overflow-hidden rounded-lg border border-hairline bg-surface shadow-card transition-shadow hover:shadow-raised focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none",
        className,
      )}
    >
      <div className="grid h-28 grid-cols-3 gap-px bg-hairline">
        {previews.length > 0 ? (
          previews.map((src, i) => (
            <div key={i} className="overflow-hidden bg-sunken">
              <img
                src={src}
                alt=""
                className="fk-enhanced size-full object-cover"
              />
            </div>
          ))
        ) : (
          <div className="col-span-3 flex items-center justify-center bg-sunken">
            <Icon className="size-5 text-ink-muted" aria-hidden />
          </div>
        )}
        {previews.length > 0 &&
          Array.from({ length: 3 - previews.length }).map((_, i) => (
            <div key={`gap-${i}`} className="bg-sunken" />
          ))}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="fk-card-title">{title}</h3>
          <AssetStatusBadge status={status} />
        </div>

        <p className="mt-1 text-[13px] text-ink-muted">
          {count} {countLabel}
        </p>

        <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink">
          Open
          <ArrowRight
            className="size-3.5 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
      </div>
    </Link>
  );
}
