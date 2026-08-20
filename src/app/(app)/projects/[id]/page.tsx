"use client";

import { useRouter } from "next/navigation";
import {
  FileText,
  Images,
  ImagePlus,
  BookOpen,
  Megaphone,
  RefreshCw,
  Download,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { AssetCard } from "@/components/framekey/asset-card";
import {
  CampaignChecklist,
  type ChecklistItem,
} from "@/components/framekey/campaign-checklist";
import { GenerationStatus } from "@/components/framekey/generation-status";
import { ProjectShell } from "@/components/framekey/project-shell";
import { Button } from "@/components/ui/button";
import { computeProgress } from "@/lib/generation/stages";
import { formatArea, formatProjectPrice, formatRelative } from "@/lib/format";
import {
  activeJob,
  assetCount,
  coverPhoto,
  projectBrochure,
  projectCopy,
  projectPhotos,
  projectSocial,
  useFrameKey,
} from "@/lib/store";
import { useClock } from "@/lib/store/hooks";
import { LISTING_TYPE_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/types";

export default function ProjectOverviewPage() {
  const router = useRouter();
  const state = useFrameKey();
  const startGeneration = useFrameKey((s) => s.startGeneration);

  return (
    <ProjectShell>
      {(project) => {
        const photos = projectPhotos(state, project.id);
        const copy = projectCopy(state, project.id);
        const social = projectSocial(state, project.id);
        const brochure = projectBrochure(state, project.id);
        const cover = coverPhoto(state, project.id);
        const job = activeJob(state, project.id);
        const base = `/projects/${project.id}`;

        const enhanced = photos.filter((p) => p.enhancedUrl);
        const failedSocial = social.filter((s) => s.status === "failed");
        const previewSrcs = photos
          .filter((p) => p.category !== "floor-plan")
          .map((p) => p.enhancedUrl ?? p.originalUrl);

        const checklist: ChecklistItem[] = [
          {
            key: "details",
            label: "Property details added",
            status: project.name && project.address ? "complete" : "failed",
            detail:
              project.name && project.address
                ? undefined
                : "Address is still missing",
          },
          {
            key: "photos",
            label: "Photos uploaded",
            status: photos.length >= 5 ? "complete" : "failed",
            detail:
              photos.length >= 5
                ? `${photos.length} photos`
                : `${photos.length} of 5 minimum`,
          },
          {
            key: "processed",
            label: "Photos processed",
            status: job
              ? "processing"
              : enhanced.length > 0
                ? "complete"
                : "waiting",
            detail:
              enhanced.length > 0 ? `${enhanced.length} enhanced` : undefined,
          },
          {
            key: "copy",
            label: "Copy generated",
            status: job ? "processing" : copy.length > 0 ? "complete" : "waiting",
            detail: copy.length > 0 ? `${copy.length} pieces` : undefined,
          },
          {
            key: "social",
            label: "Social assets generated",
            status: job
              ? "processing"
              : failedSocial.length > 0
                ? "failed"
                : social.length > 0
                  ? "complete"
                  : "waiting",
            detail:
              failedSocial.length > 0
                ? `${failedSocial.length} could not be generated`
                : social.length > 0
                  ? `${social.length} assets`
                  : undefined,
          },
          {
            key: "brochure",
            label: "Brochure generated",
            status: job ? "processing" : brochure ? "complete" : "waiting",
          },
          {
            key: "ready",
            label: "Campaign ready",
            status:
              project.status === "ready" || project.status === "exported"
                ? "complete"
                : project.status === "needs-review"
                  ? "failed"
                  : "waiting",
            detail:
              project.status === "needs-review"
                ? "Something wants a look before this goes out"
                : undefined,
          },
        ];

        const done = checklist.filter((c) => c.status === "complete").length;
        const completion = Math.round((done / checklist.length) * 100);

        return (
          <div className="space-y-8">
            {job && <LiveGeneration jobStartedAt={job.startedAt} />}

            {/* Hero */}
            <section className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className="overflow-hidden rounded-lg border border-hairline bg-surface shadow-card">
                <div className="aspect-16/9 bg-sunken">
                  {cover ? (
                    <img
                      src={cover.enhancedUrl ?? cover.originalUrl}
                      alt=""
                      className={
                        cover.enhancedUrl
                          ? "fk-enhanced size-full object-cover"
                          : "size-full object-cover"
                      }
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-[13px] text-ink-muted">
                      No photos yet
                    </div>
                  )}
                </div>

                <div className="p-5">
                  <h2 className="fk-section-title">{project.name}</h2>
                  <p className="mt-1 text-[14px] text-ink-muted">
                    {project.address || "No address yet"}
                  </p>

                  <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                    <Stat label="Price" value={formatProjectPrice(project)} />
                    <Stat
                      label="Bedrooms"
                      value={project.bedrooms ? String(project.bedrooms) : "—"}
                    />
                    <Stat
                      label="Bathrooms"
                      value={project.bathrooms ? String(project.bathrooms) : "—"}
                    />
                    <Stat
                      label="Floor area"
                      value={
                        project.floorAreaSqFt
                          ? formatArea(project.floorAreaSqFt)
                          : "—"
                      }
                    />
                  </dl>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    <Tag>{PROPERTY_TYPE_LABELS[project.propertyType]}</Tag>
                    <Tag>{LISTING_TYPE_LABELS[project.listingType]}</Tag>
                    {project.keyFeatures.map((f) => (
                      <Tag key={f}>{f}</Tag>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-lg border border-hairline bg-surface p-5 shadow-card">
                  <div className="flex items-baseline justify-between">
                    <h3 className="fk-card-title">Campaign completion</h3>
                    <span className="fk-display text-[22px]">{completion}%</span>
                  </div>

                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken">
                    <div
                      className="h-full rounded-full bg-lime transition-[width]"
                      style={{ width: `${completion}%` }}
                    />
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4">
                    <Stat
                      label="Assets"
                      value={String(assetCount(state, project.id))}
                    />
                    <Stat
                      label="Last updated"
                      value={formatRelative(project.updatedAt)}
                    />
                  </dl>
                </div>

                <div className="rounded-lg border border-hairline bg-surface p-5 shadow-card">
                  <h3 className="fk-card-title">Campaign checklist</h3>
                  <CampaignChecklist className="mt-2" items={checklist} />
                </div>
              </div>
            </section>

            {/* Generated assets */}
            <section>
              <h2 className="fk-section-title">Generated assets</h2>

              <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <AssetCard
                  title="Photos"
                  icon={Images}
                  count={photos.length}
                  countLabel={`photos · ${enhanced.length} enhanced`}
                  status={
                    job ? "processing" : enhanced.length ? "complete" : "waiting"
                  }
                  previewSrcs={previewSrcs}
                  href={`${base}/photos`}
                />
                <AssetCard
                  title="Listing copy"
                  icon={FileText}
                  count={copy.length}
                  countLabel="pieces of copy"
                  status={job ? "processing" : copy.length ? "complete" : "waiting"}
                  href={`${base}/copy`}
                />
                <AssetCard
                  title="Social"
                  icon={Megaphone}
                  count={social.length}
                  countLabel={
                    failedSocial.length
                      ? `assets · ${failedSocial.length} failed`
                      : "assets"
                  }
                  status={
                    job
                      ? "processing"
                      : failedSocial.length
                        ? "failed"
                        : social.length
                          ? "complete"
                          : "waiting"
                  }
                  previewSrcs={previewSrcs.slice(1)}
                  href={`${base}/social`}
                />
                <AssetCard
                  title="Brochure"
                  icon={BookOpen}
                  count={brochure?.pages.filter((p) => p.included).length ?? 0}
                  countLabel="pages"
                  status={job ? "processing" : brochure ? "complete" : "waiting"}
                  previewSrcs={previewSrcs.slice(0, 1)}
                  href={`${base}/brochure`}
                />
              </div>
            </section>

            {/* Quick actions */}
            <section>
              <h2 className="fk-section-title">Quick actions</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => router.push(`${base}/photos`)}
                >
                  <ImagePlus className="size-4" aria-hidden />
                  Add photos
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push(`${base}/copy`)}
                >
                  <RefreshCw className="size-4" aria-hidden />
                  Regenerate copy
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    startGeneration(project.id);
                    toast.success("Generating social assets");
                  }}
                >
                  <Sparkles className="size-4" aria-hidden />
                  Generate social assets
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push(`${base}/brochure`)}
                >
                  <BookOpen className="size-4" aria-hidden />
                  Build brochure
                </Button>
                <Button onClick={() => router.push(`${base}/exports`)}>
                  <Download className="size-4" aria-hidden />
                  Export package
                </Button>
              </div>
            </section>
          </div>
        );
      }}
    </ProjectShell>
  );
}

/**
 * Repaints on a clock while a run is live. Progress itself comes from the
 * job's start time, so navigating away and back picks up where things are.
 */
function LiveGeneration({ jobStartedAt }: { jobStartedAt: string }) {
  const now = useClock(true);
  const progress = computeProgress({ id: "", projectId: "", startedAt: jobStartedAt }, now);

  return (
    <>
      <GenerationStatus progress={progress} />
      <p className="-mt-4 text-[13px] text-ink-muted">
        You can leave this page — generation carries on and the results will be
        here when you come back.
      </p>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="fk-overline">{label}</dt>
      <dd className="mt-0.5 text-[14px] font-medium">{value}</dd>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-hairline bg-canvas px-2.5 py-1 text-[12px] text-ink-muted">
      {children}
    </span>
  );
}
