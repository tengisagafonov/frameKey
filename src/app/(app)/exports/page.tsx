"use client";

import Link from "next/link";
import { Download, Link2, Package } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/framekey/app-header";
import { EmptyState } from "@/components/framekey/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { coverPhoto, useFrameKey } from "@/lib/store";
import { useHydrated } from "@/lib/store/hooks";
import { EXPORT_SELECTION_LABELS } from "@/lib/types";

export default function ExportsPage() {
  const hydrated = useHydrated();
  const state = useFrameKey();

  const rows = [...state.exports].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return (
    <>
      <AppHeader />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1100px]">
          <h1 className="fk-page-title">Exports</h1>
          <p className="mt-1.5 text-[14px] text-ink-muted">
            Every package prepared across all properties.
          </p>

          {!hydrated ? (
            <div className="mt-8 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              className="mt-8"
              icon={Package}
              title="No exports yet"
              description="Open a property, review the assets and prepare a package. It will be listed here."
              action={
                <Button asChild>
                  <Link href="/projects">Go to properties</Link>
                </Button>
              }
            />
          ) : (
            <ul className="mt-8 space-y-4">
              {rows.map((job) => {
                const project = state.projects.find(
                  (p) => p.id === job.projectId,
                );
                const cover = project ? coverPhoto(state, project.id) : undefined;

                return (
                  <li
                    key={job.id}
                    className="flex flex-wrap items-center gap-4 rounded-lg border border-hairline bg-surface p-4 shadow-card"
                  >
                    <div className="size-16 shrink-0 overflow-hidden rounded-sm bg-sunken">
                      {cover && (
                        <img
                          src={cover.enhancedUrl ?? cover.originalUrl}
                          alt=""
                          className="fk-enhanced size-full object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-[200px] flex-1">
                      <h2 className="fk-card-title">
                        {project?.name ?? "Deleted property"}
                      </h2>
                      <p className="mt-1 text-[13px] text-ink-muted">
                        {job.selection
                          .map((s) => EXPORT_SELECTION_LABELS[s])
                          .join(", ")}
                      </p>
                      <p className="mt-1 text-[12px] text-ink-muted">
                        {formatDate(job.createdAt)} · {job.fileCount} files ·{" "}
                        {job.sizeLabel} ·{" "}
                        {job.formats.map((f) => f.toUpperCase()).join(", ")}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      {project && (
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/projects/${project.id}/exports`}>
                            Open property
                          </Link>
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          void navigator.clipboard?.writeText(
                            `${window.location.origin}/share/${job.shareToken}`,
                          );
                          toast.success("Share link copied");
                        }}
                      >
                        <Link2 className="size-3.5" aria-hidden />
                        Link
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          toast.info("Download is simulated in this prototype.")
                        }
                      >
                        <Download className="size-3.5" aria-hidden />
                        Download
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}
