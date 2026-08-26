
import { useEffect, useState } from "react";
import { BookOpen, Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/framekey/empty-state";
import { OsmMap } from "@/components/framekey/osm-map";
import { ProjectShell } from "@/components/framekey/project-shell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  copyByKind,
  projectBrochure,
  projectPhotos,
  useFrameKey,
} from "@/lib/store";
import { apiDownload } from "@/lib/api";
import { formatArea, formatProjectPrice } from "@/lib/format";
import {
  VISUAL_STYLE_LABELS,
  type BrochurePage,
  type Photo,
  type Project,
  type VisualStyle,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export default function BrochurePage() {
  const state = useFrameKey();
  const togglePage = useFrameKey((s) => s.toggleBrochurePage);
  const setTemplate = useFrameKey((s) => s.setBrochureTemplate);
  const regeneratePage = useFrameKey((s) => s.regenerateBrochurePage);
  const [activePageId, setActivePageId] = useState<string | null>(null);

  return (
    <ProjectShell>
      {(project) => {
        const brochure = projectBrochure(state, project.id);
        const photos = projectPhotos(state, project.id);
        const brandKit = state.brandKit;

        if (!brochure) {
          return (
            <EmptyState
              icon={BookOpen}
              title="No brochure yet"
              description="The brochure is assembled during generation. Include it in the outputs and run a generation from the project overview."
            />
          );
        }

        const pages = brochure.pages.filter((p) => p.included);
        const active =
          pages.find((p) => p.id === activePageId) ?? pages[0] ?? null;

        return (
          <div className="grid gap-6 lg:grid-cols-[170px_minmax(0,1fr)_260px]">
            <EnsureGeocode project={project} />
            {/* Page thumbnails */}
            <nav className="flex gap-3 overflow-x-auto lg:flex-col lg:overflow-visible fk-scroll-x">
              {pages.map((page, i) => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => setActivePageId(page.id)}
                  className={cn(
                    "w-28 shrink-0 overflow-hidden rounded-md border text-left transition-colors lg:w-full",
                    active?.id === page.id
                      ? "border-ink ring-1 ring-ink"
                      : "border-hairline hover:border-hairline-strong",
                  )}
                >
                  <div className="aspect-[210/297] bg-surface">
                    <PagePreview
                      page={page}
                      project={project}
                      photos={photos}
                      brandKit={brandKit}
                      description={
                        copyByKind(state, project.id, "short-description")
                          ?.variants[0]?.text ?? ""
                      }
                      highlights={
                        copyByKind(state, project.id, "highlights")?.variants[0]
                          ?.text ?? ""
                      }
                      compact
                    />
                  </div>
                  <span className="block truncate px-2 py-1.5 text-[11px] text-ink-muted">
                    {i + 1}. {page.title}
                  </span>
                </button>
              ))}
            </nav>

            {/* Large preview */}
            <div className="min-w-0">
              {active ? (
                /*
                 * A4 sheet, sized to fit: width-driven on small screens,
                 * height-driven on large ones so the whole page is always
                 * visible without scrolling.
                 */
                <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-lg border border-hairline bg-surface shadow-raised lg:h-[calc(100dvh-310px)] lg:max-h-[820px] lg:min-h-[420px] lg:w-fit lg:max-w-none">
                  <div className="aspect-[210/297] lg:h-full">
                    <PagePreview
                      page={active}
                      project={project}
                      photos={photos}
                      brandKit={brandKit}
                      description={
                        copyByKind(state, project.id, "main-description")
                          ?.variants.find(
                            (v) =>
                              v.id ===
                              copyByKind(state, project.id, "main-description")
                                ?.selectedVariantId,
                          )?.text ?? ""
                      }
                      highlights={
                        copyByKind(state, project.id, "highlights")?.variants[0]
                          ?.text ?? ""
                      }
                    />
                  </div>
                </div>
              ) : (
                <EmptyState
                  compact
                  title="Every page is switched off"
                  description="Turn at least one page back on in the panel to the right."
                />
              )}
            </div>

            {/* Settings */}
            <aside className="space-y-5">
              <div className="rounded-lg border border-hairline bg-surface p-4">
                <h3 className="fk-card-title">Template</h3>
                <Select
                  value={brochure.template}
                  onValueChange={(v) =>
                    setTemplate(project.id, v as VisualStyle)
                  }
                >
                  <SelectTrigger className="mt-3 w-full bg-surface" size="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(VISUAL_STYLE_LABELS) as VisualStyle[]).map(
                      (s) => (
                        <SelectItem key={s} value={s}>
                          {VISUAL_STYLE_LABELS[s]}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-lg border border-hairline bg-surface p-4">
                <h3 className="fk-card-title">Pages</h3>
                <div className="mt-3 space-y-2.5">
                  {brochure.pages.map((page) => (
                    <label
                      key={page.id}
                      className="flex cursor-pointer items-center gap-2.5 text-[14px]"
                    >
                      <Checkbox
                        checked={page.included}
                        onCheckedChange={() =>
                          togglePage(project.id, page.id)
                        }
                      />
                      {page.title}
                    </label>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-hairline bg-surface p-4">
                <h3 className="fk-card-title">Contact details</h3>
                <div className="mt-3 space-y-1 text-[13px] text-ink-muted">
                  <p className="text-ink">{brandKit.companyName}</p>
                  <p>{brandKit.agentName}</p>
                  <p>{brandKit.phone}</p>
                  <p>{brandKit.email}</p>
                </div>
                <Label className="mt-3 block text-[12px] text-ink-muted">
                  Edit these in the Brand Kit.
                </Label>
              </div>

              <div className="flex flex-col gap-2">
                <Button
                  variant="outline"
                  disabled={!active}
                  onClick={() => {
                    if (!active) return;
                    toast.promise(regeneratePage(project.id, active.id), {
                      loading: "Re-laying the page out…",
                      success: (changed) =>
                        changed
                          ? `“${active.title}” now uses different photos`
                          : "This page has no photos to swap",
                      error: (e: Error) => e.message,
                    });
                  }}
                >
                  <RefreshCw className="size-4" aria-hidden />
                  Regenerate page
                </Button>
                <Button
                  onClick={() => {
                    toast.promise(
                      apiDownload(
                        `/projects/${project.id}/brochure/pdf`,
                        `${project.name}.pdf`,
                      ),
                      {
                        loading: "Rendering PDF…",
                        success: "Brochure downloaded",
                        error: (e: Error) => e.message,
                      },
                    );
                  }}
                >
                  <Download className="size-4" aria-hidden />
                  Download PDF
                </Button>
              </div>
            </aside>
          </div>
        );
      }}
    </ProjectShell>
  );
}

/**
 * Fires one geocode request for a project whose address hasn't been located
 * yet, so the location page's map fills in on its own.
 */
function EnsureGeocode({ project }: { project: Project }) {
  const geocodeProject = useFrameKey((s) => s.geocodeProject);
  const missing = project.latitude === undefined && !!project.address;
  useEffect(() => {
    if (missing) geocodeProject(project.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, missing]);
  return null;
}

/**
 * An HTML stand-in for a brochure page.
 *
 * Not a PDF renderer — the point is to show the user what pages exist, what is
 * on them and how the brand sits, which is what the layout decision actually
 * needs. Real output is a later job.
 */
function PagePreview({
  page,
  project,
  photos,
  brandKit,
  description,
  highlights,
  compact,
}: {
  page: BrochurePage;
  project: Project;
  photos: Photo[];
  brandKit: { companyName: string; agentName: string; phone: string; email: string; logoText: string; primaryColor: string; legalDisclaimer: string };
  description: string;
  highlights: string;
  compact?: boolean;
}) {
  const pagePhotos = page.photoIds
    .map((id) => photos.find((p) => p.id === id))
    .filter((p): p is Photo => !!p);
  const src = (p?: Photo) => p?.enhancedUrl ?? p?.originalUrl;

  const scale = compact ? "text-[5px]" : "text-[11px]";
  const title = compact ? "text-[8px]" : "text-[19px]";

  if (page.kind === "cover") {
    return (
      <div className="flex size-full flex-col bg-surface">
        <div className="relative flex-1 bg-sunken">
          {pagePhotos[0] && (
            <img
              src={src(pagePhotos[0])}
              alt=""
              className="fk-enhanced size-full object-cover"
            />
          )}
        </div>
        <div className={cn("p-[6%]", scale)}>
          <div className="fk-display" style={{ fontSize: compact ? 9 : 22, lineHeight: 1.05 }}>
            {project.name}
          </div>
          <div className="mt-[2%] text-ink-muted">{project.address}</div>
          <div className="mt-[4%] flex items-center justify-between">
            <span className="fk-display" style={{ fontSize: compact ? 7 : 15 }}>
              {formatProjectPrice(project)}
            </span>
            <span
              className="flex items-center justify-center rounded-[2px] text-white"
              style={{
                background: brandKit.primaryColor,
                width: compact ? 14 : 34,
                height: compact ? 8 : 20,
                fontSize: compact ? 4 : 10,
              }}
            >
              {brandKit.logoText}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (page.kind === "gallery") {
    return (
      <div className="grid size-full grid-cols-2 grid-rows-2 gap-[2px] bg-hairline p-[2px]">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="overflow-hidden bg-sunken">
            {pagePhotos[i] && (
              <img
                src={src(pagePhotos[i])}
                alt=""
                className="fk-enhanced size-full object-cover"
              />
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("flex size-full flex-col bg-surface p-[6%]", scale)}>
      <div className={cn("fk-display", title)} style={{ lineHeight: 1.1 }}>
        {page.title}
      </div>

      {page.kind === "overview" && (
        <>
          {pagePhotos[0] && (
            <div className="mt-[4%] h-[38%] overflow-hidden bg-sunken">
              <img
                src={src(pagePhotos[0])}
                alt=""
                className="fk-enhanced size-full object-cover"
              />
            </div>
          )}
          <p className="mt-[4%] line-clamp-[12] leading-relaxed text-ink-muted">
            {description}
          </p>
        </>
      )}

      {page.kind === "features" && (
        <pre className="mt-[4%] font-sans leading-relaxed whitespace-pre-wrap text-ink-muted">
          {highlights}
        </pre>
      )}

      {page.kind === "location" && (
        <>
          <p className="mt-[3%] font-medium">{project.address || project.name}</p>
          <p className="mt-[3%] leading-relaxed text-ink-muted">
            {page.text ??
              "The immediate area offers local amenities and transport connections — ask the agent for a detailed area guide."}
          </p>
          {project.latitude !== undefined &&
          project.longitude !== undefined &&
          !compact ? (
            <OsmMap
              lat={project.latitude}
              lon={project.longitude}
              className="mt-[4%] min-h-0 flex-1"
            />
          ) : (
            <div className="mt-[4%] flex min-h-0 flex-1 items-center justify-center border border-hairline bg-canvas text-ink-faint">
              {compact ? "Map" : "Map appears once the address is located"}
            </div>
          )}
          <div className="mt-[3%] flex flex-wrap gap-x-[6%] gap-y-[1%] text-ink-muted">
            <span>{formatProjectPrice(project)}</span>
            <span>{project.bedrooms} bed</span>
            <span>{project.bathrooms} bath</span>
            {project.floorAreaSqFt > 0 && (
              <span>{formatArea(project.floorAreaSqFt)}</span>
            )}
          </div>
        </>
      )}

      {page.kind === "agent" && (
        <div className="mt-[4%] space-y-[2%] text-ink-muted">
          <div className="text-ink">{brandKit.companyName}</div>
          <div>{brandKit.agentName}</div>
          <div>{brandKit.phone}</div>
          <div>{brandKit.email}</div>
          <p className="mt-[8%] leading-relaxed opacity-70">
            {brandKit.legalDisclaimer}
          </p>
        </div>
      )}
    </div>
  );
}
