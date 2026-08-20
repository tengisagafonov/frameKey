"use client";

import { useState } from "react";
import { Download, Link2 } from "lucide-react";
import { toast } from "sonner";
import {
  ExportPanel,
  type PreparedExport,
} from "@/components/framekey/export-panel";
import { ProjectShell } from "@/components/framekey/project-shell";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import {
  projectBrochure,
  projectCopy,
  projectPhotos,
  projectSocial,
  useFrameKey,
} from "@/lib/store";
import { EXPORT_SELECTION_LABELS, type ExportSelectionKey } from "@/lib/types";

export default function ProjectExportsPage() {
  const state = useFrameKey();
  const createExport = useFrameKey((s) => s.createExport);
  const [prepared, setPrepared] = useState<PreparedExport | null>(null);

  return (
    <ProjectShell>
      {(project) => {
        const photos = projectPhotos(state, project.id);
        const copy = projectCopy(state, project.id);
        const social = projectSocial(state, project.id).filter(
          (s) => s.status === "complete",
        );
        const brochure = projectBrochure(state, project.id);
        const history = state.exports.filter((e) => e.projectId === project.id);

        const availability: Partial<Record<ExportSelectionKey, number>> = {
          "enhanced-photos": photos.filter((p) => p.enhancedUrl).length,
          "original-photos": photos.length,
          "listing-copy": copy.length,
          "social-posts": social.filter((s) => s.format === "post").length,
          carousel: social
            .filter((s) => s.format === "carousel")
            .reduce((n, s) => n + (s.slides?.length ?? 0), 0),
          stories: social.filter((s) => s.format === "story").length,
          brochure: brochure ? brochure.pages.filter((p) => p.included).length : 0,
        };

        return (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div>
              <h2 className="fk-section-title">Export package</h2>
              <p className="mt-1.5 text-[14px] text-ink-muted">
                Pick what to include and how it should be packaged.
              </p>

              <div className="mt-6">
                <ExportPanel
                  availability={availability}
                  prepared={prepared}
                  onReset={() => setPrepared(null)}
                  onPrepare={(selection, formats) => {
                    const id = createExport(project.id, selection, formats);
                    const job = useFrameKey
                      .getState()
                      .exports.find((e) => e.id === id)!;
                    const result = {
                      shareToken: job.shareToken,
                      fileCount: job.fileCount,
                      sizeLabel: job.sizeLabel,
                    };
                    setPrepared(result);
                    toast.success("Package prepared");
                    return result;
                  }}
                />
              </div>
            </div>

            <aside>
              <h2 className="fk-section-title text-[20px]">Previous exports</h2>

              {history.length === 0 ? (
                <p className="mt-3 text-[14px] text-ink-muted">
                  Nothing exported yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {history.map((job) => (
                    <li
                      key={job.id}
                      className="rounded-lg border border-hairline bg-surface p-4"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[13px] font-medium">
                          {formatDate(job.createdAt)}
                        </span>
                        <span className="text-[12px] text-ink-muted">
                          {job.fileCount} files · {job.sizeLabel}
                        </span>
                      </div>

                      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                        {job.selection
                          .map((s) => EXPORT_SELECTION_LABELS[s])
                          .join(", ")}
                      </p>

                      <div className="mt-3 flex gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            toast.info(
                              "Download is simulated in this prototype.",
                            )
                          }
                        >
                          <Download className="size-3.5" aria-hidden />
                          Download
                        </Button>
                        <Button
                          variant="ghost"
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
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>
        );
      }}
    </ProjectShell>
  );
}
