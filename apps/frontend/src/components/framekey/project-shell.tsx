
import { useState } from "react";
import { Link } from "react-router";
import { useLocation, useParams } from "react-router";
import {
  ArrowLeft,
  Archive,
  Copy as CopyIcon,
  Download,
  MoreHorizontal,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "./app-header";
import { StatusBadge } from "./status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { assetCount, useFrameKey } from "@/lib/store";
import { useHydrated } from "@/lib/store/hooks";
import { formatProjectPrice } from "@/lib/format";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";

const TABS = [
  { segment: "", label: "Overview" },
  { segment: "photos", label: "Photos" },
  { segment: "copy", label: "Copy" },
  { segment: "social", label: "Social" },
  { segment: "brochure", label: "Brochure" },
  { segment: "exports", label: "Exports" },
];

export function useProjectId(): string {
  const params = useParams<{ id: string }>();
  return params.id!;
}

/**
 * Chrome shared by every screen inside a project: identity at the top, tabs
 * underneath. The property never leaves the user's sight while they work on
 * its assets.
 */
export function ProjectShell({
  children,
  onExport,
}: {
  children: (project: Project) => React.ReactNode;
  onExport?: () => void;
}) {
  const id = useProjectId();
  const { pathname } = useLocation();
  const hydrated = useHydrated();
  const project = useFrameKey((s) => s.projects.find((p) => p.id === id));
  const archiveProject = useFrameKey((s) => s.archiveProject);
  const startGeneration = useFrameKey((s) => s.startGeneration);
  const hasAssets = useFrameKey((s) => assetCount(s, id) > 0);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  function generate() {
    startGeneration(id);
    toast.success(
      hasAssets ? "Regenerating the campaign" : "Generating your campaign",
    );
  }

  if (!hydrated) {
    return (
      <>
        <AppHeader />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px] space-y-4">
            <Skeleton className="h-8 w-72" />
            <Skeleton className="h-4 w-96" />
            <Skeleton className="h-64 w-full" />
          </div>
        </main>
      </>
    );
  }

  if (!project) {
    return (
      <>
        <AppHeader />
        <main className="flex-1 px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-md text-center">
            <h1 className="fk-section-title">Property not found</h1>
            <p className="mt-2 text-[14px] text-ink-muted">
              It may have been deleted, or the link is out of date.
            </p>
            <Button asChild className="mt-6">
              <Link to="/projects">Back to properties</Link>
            </Button>
          </div>
        </main>
      </>
    );
  }

  const base = `/projects/${project.id}`;

  return (
    <>
      <AppHeader />

      <div className="border-b border-hairline bg-surface">
        <div className="mx-auto w-full max-w-[1400px] px-4 pt-4 sm:px-6 lg:px-8">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Properties
          </Link>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="fk-page-title text-[28px]">{project.name}</h1>
                <StatusBadge status={project.status} />
              </div>
              <p className="mt-1.5 text-[14px] text-ink-muted">
                {project.address || "No address yet"} ·{" "}
                {formatProjectPrice(project)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                className="h-9"
                onClick={() => {
                  void navigator.clipboard?.writeText(
                    `${window.location.origin}${base}`,
                  );
                  toast.success("Share link copied");
                }}
              >
                <Share2 className="size-4" aria-hidden />
                Share
              </Button>

              {onExport ? (
                <Button variant="outline" className="h-9" onClick={onExport}>
                  <Download className="size-4" aria-hidden />
                  Export
                </Button>
              ) : (
                <Button variant="outline" className="h-9" asChild>
                  <Link to={`${base}/exports`}>
                    <Download className="size-4" aria-hidden />
                    Export
                  </Link>
                </Button>
              )}

              <Button
                className="h-9"
                onClick={() => {
                  if (hasAssets) setConfirmRegenerate(true);
                  else generate();
                }}
              >
                <Sparkles className="size-4" aria-hidden />
                {hasAssets ? "Regenerate" : "Generate"}
              </Button>

              <Dialog
                open={confirmRegenerate}
                onOpenChange={setConfirmRegenerate}
              >
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Regenerate the campaign?</DialogTitle>
                    <DialogDescription>
                      FrameKey will rebuild the copy, social assets and
                      brochure from the current property details. Manual
                      changes — edited copy, slide order, brochure pages —
                      will be replaced. Photos stay as they are.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setConfirmRegenerate(false)}
                    >
                      Keep my edits
                    </Button>
                    <Button
                      onClick={() => {
                        setConfirmRegenerate(false);
                        generate();
                      }}
                    >
                      Regenerate
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    aria-label="More actions"
                  >
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => {
                      void navigator.clipboard?.writeText(project.address);
                      toast.success("Address copied");
                    }}
                  >
                    <CopyIcon className="size-4" aria-hidden />
                    Copy address
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      archiveProject(project.id);
                      toast.success("Property archived");
                    }}
                  >
                    <Archive className="size-4" aria-hidden />
                    Archive property
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled>
                    <Trash2 className="size-4" aria-hidden />
                    Delete — not in this prototype
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <nav className="-mb-px mt-5 flex gap-1 overflow-x-auto fk-scroll-x">
            {TABS.map((tab) => {
              const href = tab.segment ? `${base}/${tab.segment}` : base;
              const active = pathname === href;
              return (
                <Link
                  key={tab.label}
                  to={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "border-b-2 px-3 py-2.5 text-[14px] whitespace-nowrap transition-colors",
                    active
                      ? "border-ink font-medium text-ink"
                      : "border-transparent text-ink-muted hover:text-ink",
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1400px]">{children(project)}</div>
      </main>
    </>
  );
}
