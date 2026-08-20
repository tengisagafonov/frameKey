"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { AppHeader } from "@/components/framekey/app-header";
import { EmptyState } from "@/components/framekey/empty-state";
import { ProjectCard } from "@/components/framekey/project-card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { assetCount, coverPhoto, useFrameKey } from "@/lib/store";
import { useHydrated } from "@/lib/store/hooks";
import type { ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type Filter = "all" | "drafts" | "generating" | "ready" | "archived";
type Sort = "updated" | "newest" | "name";

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: "all", label: "All" },
  { key: "drafts", label: "Drafts" },
  { key: "generating", label: "Generating" },
  { key: "ready", label: "Ready" },
  { key: "archived", label: "Archived" },
];

const FILTER_STATUSES: Record<Filter, ProjectStatus[] | null> = {
  all: null,
  drafts: ["draft", "uploading"],
  generating: ["generating"],
  ready: ["ready", "needs-review", "exported"],
  archived: ["archived"],
};

export default function ProjectsPage() {
  const hydrated = useHydrated();
  const state = useFrameKey();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("updated");

  const visible = useMemo(() => {
    const statuses = FILTER_STATUSES[filter];
    const query = search.trim().toLowerCase();

    const list = state.projects.filter((project) => {
      // Archived work stays out of the way unless it is asked for.
      if (filter === "all" && project.status === "archived") return false;
      if (statuses && !statuses.includes(project.status)) return false;
      if (!query) return true;
      return (
        project.name.toLowerCase().includes(query) ||
        project.address.toLowerCase().includes(query)
      );
    });

    return list.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      const key = sort === "newest" ? "createdAt" : "updatedAt";
      return new Date(b[key]).getTime() - new Date(a[key]).getTime();
    });
  }, [state.projects, filter, search, sort]);

  const counts = useMemo(() => {
    const map = {} as Record<Filter, number>;
    for (const { key } of FILTERS) {
      const statuses = FILTER_STATUSES[key];
      map[key] = state.projects.filter((p) =>
        key === "all"
          ? p.status !== "archived"
          : statuses!.includes(p.status),
      ).length;
    }
    return map;
  }, [state.projects]);

  const noProjectsAtAll = hydrated && state.projects.length === 0;

  return (
    <>
      <AppHeader search={search} onSearchChange={setSearch} />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1400px]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="fk-page-title">Properties</h1>
              <p className="mt-1.5 text-[14px] text-ink-muted">
                One property in. Every marketing asset out.
              </p>
            </div>
          </div>

          {!noProjectsAtAll && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
              <div className="flex flex-wrap gap-1">
                {FILTERS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFilter(item.key)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-[13px] transition-colors",
                      filter === item.key
                        ? "bg-ink text-white"
                        : "text-ink-muted hover:bg-sunken hover:text-ink",
                    )}
                  >
                    {item.label}
                    <span
                      className={cn(
                        "ml-1.5 tabular-nums",
                        filter === item.key ? "text-white/60" : "text-ink-muted/70",
                      )}
                    >
                      {counts[item.key]}
                    </span>
                  </button>
                ))}
              </div>

              <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
                <SelectTrigger className="h-9 w-[190px] bg-surface" size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="updated">Recently updated</SelectItem>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="name">Property name</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {!hydrated ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="overflow-hidden rounded-lg border border-hairline bg-surface">
                  <Skeleton className="aspect-4/3 rounded-none" />
                  <div className="space-y-2 p-4">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : noProjectsAtAll ? (
            <EmptyState
              className="mt-8"
              icon={Building2}
              title="Create your first property campaign"
              description="Upload the property details and photos. FrameKey will generate the complete marketing package."
              action={
                <Button asChild className="h-10">
                  <Link href="/projects/new">Create property</Link>
                </Button>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              className="mt-8"
              compact
              icon={Building2}
              title="Nothing here"
              description={
                search
                  ? `No properties match “${search}”.`
                  : "No properties with this status yet."
              }
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visible.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  cover={coverPhoto(state, project.id)}
                  assetCount={assetCount(state, project.id)}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
