"use client";

import Link from "next/link";
import { ImageOff, Layers } from "lucide-react";
import { StatusBadge } from "./status-badge";
import { formatProjectPrice, formatRelative } from "@/lib/format";
import {
  PROPERTY_TYPE_LABELS,
  type Photo,
  type Project,
} from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The dashboard unit. Photography carries the card — the text sits underneath
 * it and stays quiet, because a wall of small fields is exactly what this
 * product is not meant to feel like.
 */
export function ProjectCard({
  project,
  cover,
  assetCount,
}: {
  project: Project;
  cover?: Photo;
  assetCount: number;
}) {
  const image = cover?.enhancedUrl ?? cover?.originalUrl;

  return (
    <Link
      href={`/projects/${project.id}`}
      className="group block overflow-hidden rounded-lg border border-hairline bg-surface shadow-card transition-shadow hover:shadow-raised focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
    >
      <div className="relative aspect-4/3 overflow-hidden bg-sunken">
        {image ? (
          <img
            src={image}
            alt=""
            className={cn(
              "size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]",
              cover?.enhancedUrl && "fk-enhanced",
            )}
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-ink-muted">
            <ImageOff className="size-6" aria-hidden />
            <span className="text-[12px]">No photos yet</span>
          </div>
        )}

        <div className="absolute top-3 left-3">
          <StatusBadge status={project.status} />
        </div>

        {assetCount > 0 && (
          <div className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-graphite/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-[2px]">
            <Layers className="size-3" aria-hidden />
            {assetCount} assets
          </div>
        )}
      </div>

      <div className="p-4">
        <h3 className="fk-card-title truncate">{project.name}</h3>
        <p className="mt-1 truncate text-[13px] text-ink-muted">
          {project.address}
        </p>

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="fk-display text-[15px]">
            {formatProjectPrice(project)}
          </span>
          <span className="text-[12px] text-ink-muted">
            {PROPERTY_TYPE_LABELS[project.propertyType]}
          </span>
        </div>

        <div className="mt-3 border-t border-hairline pt-3 text-[12px] text-ink-muted">
          Updated {formatRelative(project.updatedAt)}
        </div>
      </div>
    </Link>
  );
}
