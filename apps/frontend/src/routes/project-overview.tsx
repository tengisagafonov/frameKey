import { useNavigate } from "react-router";
import {
  BookOpen,
  Check,
  Download,
  FileText,
  ImagePlus,
  Images,
  Megaphone,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { AssetCard } from "@/components/framekey/asset-card";
import { GenerationStatus } from "@/components/framekey/generation-status";
import { ProjectShell } from "@/components/framekey/project-shell";
import { Button } from "@/components/ui/button";
import { computeProgress } from "@/lib/generation/stages";
import { formatArea } from "@/lib/format";
import {
  activeJob,
  coverPhoto,
  projectBrochure,
  projectCopy,
  projectPhotos,
  projectSocial,
  useFrameKey,
} from "@/lib/store";
import { useClock } from "@/lib/store/hooks";
import { LISTING_TYPE_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function ProjectOverviewPage() {
  const navigate = useNavigate();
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

        const hasAssets =
          enhanced.length > 0 ||
          copy.length > 0 ||
          social.length > 0 ||
          Boolean(brochure);

        // Where the campaign is in its three-step life. Exactly one step is
        // "current", and the band's single action belongs to it.
        const current: StepKey =
          photos.length === 0 ? "photos" : hasAssets ? "export" : "generate";

        return (
          <div className="space-y-8">
            {job ? (
              <LiveGeneration jobStartedAt={job.startedAt} />
            ) : (
              <NextStepBand
                current={current}
                exported={project.status === "exported"}
                onAction={() => {
                  if (current === "photos") navigate(`${base}/photos`);
                  else if (current === "generate") {
                    startGeneration(project.id);
                    toast.success("Generating your campaign");
                  } else navigate(`${base}/exports`);
                }}
              />
            )}

            {/* The property at a glance */}
            <section className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <div className="w-full shrink-0 overflow-hidden rounded-lg border border-hairline bg-sunken shadow-card sm:w-80">
                <div className="aspect-4/3">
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
              </div>

              <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                <Stat
                  label="Type"
                  value={PROPERTY_TYPE_LABELS[project.propertyType]}
                />
                <Stat
                  label="Listing"
                  value={LISTING_TYPE_LABELS[project.listingType]}
                />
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
            </section>

            {/* The campaign: each card opens its tab */}
            <section>
              <h2 className="fk-section-title">Assets</h2>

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
                  to={`${base}/photos`}
                />
                <AssetCard
                  title="Listing copy"
                  icon={FileText}
                  count={copy.length}
                  countLabel="pieces of copy"
                  status={job ? "processing" : copy.length ? "complete" : "waiting"}
                  to={`${base}/copy`}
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
                  to={`${base}/social`}
                />
                <AssetCard
                  title="Brochure"
                  icon={BookOpen}
                  count={brochure?.pages.filter((p) => p.included).length ?? 0}
                  countLabel="pages"
                  status={job ? "processing" : brochure ? "complete" : "waiting"}
                  previewSrcs={previewSrcs.slice(0, 1)}
                  to={`${base}/brochure`}
                />
              </div>
            </section>
          </div>
        );
      }}
    </ProjectShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Next step band                                                              */
/* -------------------------------------------------------------------------- */

type StepKey = "photos" | "generate" | "export";

const STEPS: {
  key: StepKey;
  label: string;
  headline: string;
  body: string;
  action: string;
  icon: typeof ImagePlus;
}[] = [
  {
    key: "photos",
    label: "Photos",
    headline: "Add your photos",
    body: "Upload the shoot for this property — everything else is generated from it.",
    action: "Add photos",
    icon: ImagePlus,
  },
  {
    key: "generate",
    label: "Generate",
    headline: "Generate the campaign",
    body: "One pass creates enhanced photos, listing copy, social assets and a brochure.",
    action: "Generate campaign",
    icon: Sparkles,
  },
  {
    key: "export",
    label: "Export",
    headline: "Review and export",
    body: "Look over each asset below, then export the pack for portals, social and print.",
    action: "Export campaign",
    icon: Download,
  },
];

/**
 * The page's one loud element: a graphite band that names the campaign's
 * current step and offers exactly that step's action. The rail on the right
 * shows the whole journey so the button never feels arbitrary.
 */
function NextStepBand({
  current,
  exported,
  onAction,
}: {
  current: StepKey;
  exported: boolean;
  onAction: () => void;
}) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);
  const step = STEPS[currentIndex];
  const Icon = step.icon;

  return (
    <section className="rounded-lg bg-graphite p-6 text-white shadow-card sm:p-8">
      <div className="flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <p className="fk-overline text-white/60">
            {exported ? "Campaign exported" : `Step ${currentIndex + 1} of 3`}
          </p>
          <h2 className="fk-display mt-2 text-[26px]">
            {exported ? "Export again anytime" : step.headline}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">
            {step.body}
          </p>
          <Button onClick={onAction} className="mt-5 h-10 px-4">
            <Icon className="size-4" aria-hidden />
            {step.action}
          </Button>
        </div>

        <ol className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-stretch sm:gap-2.5">
          {STEPS.map((s, i) => {
            const done = i < currentIndex || (s.key === "export" && exported);
            const active = s.key === current && !done;
            return (
              <li
                key={s.key}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md border px-3 py-2 text-[13px]",
                  active
                    ? "border-lime/40 bg-lime/10 font-medium text-lime"
                    : done
                      ? "border-white/10 text-white/70"
                      : "border-white/10 text-white/40",
                )}
              >
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px]",
                    active
                      ? "bg-lime font-semibold text-lime-ink"
                      : done
                        ? "bg-white/15"
                        : "bg-white/10",
                  )}
                >
                  {done ? <Check className="size-3" aria-hidden /> : i + 1}
                </span>
                {s.label}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

/**
 * Repaints on a clock while a run is live. Progress itself comes from the
 * job's start time, so navigating away and back picks up where things are.
 */
function LiveGeneration({ jobStartedAt }: { jobStartedAt: string }) {
  const now = useClock(true);
  const progress = computeProgress(
    { id: "", projectId: "", startedAt: jobStartedAt },
    now,
  );

  return (
    <div>
      <GenerationStatus progress={progress} />
      <p className="mt-3 text-[13px] text-ink-muted">
        You can leave this page — generation carries on and the results will be
        here when you come back.
      </p>
    </div>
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
