
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  Loader2,
  MoreHorizontal,
  Pencil,
  RotateCw,
  Sparkles,
  Star,
  Trash2,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BeforeAfterSlider } from "@/components/framekey/before-after-slider";
import { DisclosureNote } from "@/components/framekey/disclosure-badge";
import { EmptyState } from "@/components/framekey/empty-state";
import { PhotoCard } from "@/components/framekey/photo-card";
import { ProjectShell } from "@/components/framekey/project-shell";
import { UploadZone } from "@/components/framekey/upload-zone";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { projectPhotos, useFrameKey } from "@/lib/store";
import {
  AI_EDIT_MODULES,
  PHOTO_CATEGORY_LABELS,
  type AiEditModule,
  type Photo,
  type PhotoCategory,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type View = "original" | "enhanced" | "social";
type Shelf = "all" | "favorites" | "hidden";

const VIEWS: Array<{ key: View; label: string }> = [
  { key: "original", label: "Original" },
  { key: "enhanced", label: "Enhanced" },
  { key: "social", label: "Social crops" },
];

/** The editor modules, grouped the way the disclosure taxonomy groups them. */
const MODULE_GROUPS: Array<{ title: string; modules: AiEditModule[] }> = [
  { title: "Enhance", modules: ["magic-enhance", "perspective-correction"] },
  { title: "Clean up", modules: ["magic-eraser", "tidy"] },
  {
    title: "Virtual staging",
    modules: ["sky-replacement", "empty-room", "furnish-room"],
  },
];

const SOCIAL_CROPS = [
  { ratio: "4/5", label: "4:5 — feed" },
  { ratio: "1/1", label: "1:1 — square" },
  { ratio: "9/16", label: "9:16 — story" },
  { ratio: "16/9", label: "16:9 — landscape" },
];

function download(photo: Photo): void {
  window.open(photo.enhancedUrl ?? photo.originalUrl, "_blank", "noopener");
}

export default function PhotosPage() {
  const state = useFrameKey();
  const addPhotos = useFrameKey((s) => s.addPhotos);
  const removePhoto = useFrameKey((s) => s.removePhoto);
  const setCoverPhoto = useFrameKey((s) => s.setCoverPhoto);
  const setPhotoCategory = useFrameKey((s) => s.setPhotoCategory);
  const rotatePhoto = useFrameKey((s) => s.rotatePhoto);
  const setPhotoFavorite = useFrameKey((s) => s.setPhotoFavorite);
  const setPhotoHidden = useFrameKey((s) => s.setPhotoHidden);
  const reorderPhotos = useFrameKey((s) => s.reorderPhotos);
  const bulkPhotos = useFrameKey((s) => s.bulkPhotos);
  const autoCategorise = useFrameKey((s) => s.autoCategorise);
  const applyAiEdit = useFrameKey((s) => s.applyAiEdit);
  const revertPhotoEdits = useFrameKey((s) => s.revertPhotoEdits);
  const reconcileJobs = useFrameKey((s) => s.reconcileJobs);

  const [view, setView] = useState<View>("enhanced");
  const [shelf, setShelf] = useState<Shelf>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<PhotoCategory | "all">("all");
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [reordering, setReordering] = useState(false);
  const dragFrom = useRef<number | null>(null);

  // While any photo is off being edited, poll for the settled result.
  const processing = state.photos.some((p) => p.status === "processing");
  useEffect(() => {
    if (!processing) return;
    const timer = setInterval(reconcileJobs, 3000);
    return () => clearInterval(timer);
  }, [processing, reconcileJobs]);

  function toggleSelected(id: string): void {
    setSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <ProjectShell>
      {(project) => {
        const all = projectPhotos(state, project.id);
        const favorites = all.filter((p) => p.favorite);
        const hiddenPhotos = all.filter((p) => p.hidden);

        const shelfPhotos =
          shelf === "favorites"
            ? favorites
            : shelf === "hidden"
              ? hiddenPhotos
              : all.filter((p) => !p.hidden);
        const photos =
          filter === "all"
            ? shelfPhotos
            : shelfPhotos.filter((p) => p.category === filter);
        const open = all.find((p) => p.id === openId) ?? null;
        const lowRes = all.filter((p) => p.quality.warning);
        const selected = all.filter((p) => selection.has(p.id));
        const categories = Array.from(new Set(all.map((p) => p.category)));
        const canReorder = shelf === "all" && filter === "all";

        function onDrop(to: number): void {
          const from = dragFrom.current;
          dragFrom.current = null;
          if (from === null || from === to) return;
          const order = all.map((p) => p.id);
          const visible = photos.map((p) => p.id);
          const moved = visible[from];
          // Reinsert within the full ordering (hidden photos keep their slots).
          const without = order.filter((id) => id !== moved);
          const anchor = visible[to];
          const at = without.indexOf(anchor);
          without.splice(to > from ? at + 1 : at, 0, moved);
          reorderPhotos(project.id, without);
        }

        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex gap-1 rounded-md border border-hairline bg-surface p-0.5">
                  {VIEWS.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setView(v.key)}
                      className={cn(
                        "rounded-[4px] px-3 py-1.5 text-[13px] transition-colors",
                        view === v.key
                          ? "bg-ink text-white"
                          : "text-ink-muted hover:text-ink",
                      )}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1 rounded-md border border-hairline bg-surface p-0.5">
                  {(
                    [
                      ["all", `All ${all.filter((p) => !p.hidden).length}`],
                      ["favorites", `Favorites ${favorites.length}`],
                      ...(hiddenPhotos.length > 0
                        ? [["hidden", `Hidden ${hiddenPhotos.length}`] as const]
                        : []),
                    ] as Array<[Shelf, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setShelf(key)}
                      className={cn(
                        "rounded-[4px] px-3 py-1.5 text-[13px] transition-colors",
                        shelf === key
                          ? "bg-ink text-white"
                          : "text-ink-muted hover:text-ink",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {categories.length > 1 && (
                  <Select
                    value={filter}
                    onValueChange={(v) => setFilter(v as PhotoCategory | "all")}
                  >
                    <SelectTrigger className="h-9 w-[170px] bg-surface" size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All rooms</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c} value={c}>
                          {PHOTO_CATEGORY_LABELS[c]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {view !== "social" &&
                  all.some((p) => p.category === "other") && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        toast.promise(autoCategorise(project.id), {
                          loading: "Detecting rooms…",
                          success: (n) =>
                            n > 0
                              ? `${n} photo${n === 1 ? "" : "s"} categorised`
                              : "Couldn't detect the rooms this time",
                          error: (e: Error) => e.message,
                        });
                      }}
                    >
                      <Wand2 className="size-3.5" aria-hidden />
                      Auto-categorise
                    </Button>
                  )}

                {view !== "social" && all.length > 1 && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setSelection(
                          selection.size === photos.length
                            ? new Set()
                            : new Set(photos.map((p) => p.id)),
                        )
                      }
                    >
                      {selection.size === photos.length && photos.length > 0
                        ? "Clear selection"
                        : "Select all"}
                    </Button>
                    <Button
                      variant={reordering ? "default" : "outline"}
                      size="sm"
                      disabled={!canReorder}
                      title={
                        canReorder
                          ? undefined
                          : "Reordering works in the unfiltered All view"
                      }
                      onClick={() => setReordering((r) => !r)}
                    >
                      <GripVertical className="size-3.5" aria-hidden />
                      {reordering ? "Done" : "Reorder"}
                    </Button>
                  </>
                )}
              </div>
            </div>

            {selected.length > 0 && view !== "social" && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-hairline bg-surface px-3 py-2">
                <span className="text-[13px] font-medium">
                  {selected.length} selected
                </span>
                <span className="mx-1 h-4 w-px bg-hairline" aria-hidden />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const allFav = selected.every((p) => p.favorite);
                    bulkPhotos(
                      project.id,
                      selected.map((p) => p.id),
                      allFav ? "unfavorite" : "favorite",
                    );
                  }}
                >
                  <Star className="size-3.5" aria-hidden />
                  {selected.every((p) => p.favorite) ? "Unfavorite" : "Favorite"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const allHidden = selected.every((p) => p.hidden);
                    bulkPhotos(
                      project.id,
                      selected.map((p) => p.id),
                      allHidden ? "show" : "hide",
                    );
                  }}
                >
                  {selected.every((p) => p.hidden) ? (
                    <Eye className="size-3.5" aria-hidden />
                  ) : (
                    <EyeOff className="size-3.5" aria-hidden />
                  )}
                  {selected.every((p) => p.hidden) ? "Show" : "Hide"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    for (const p of selected) {
                      if (p.status !== "processing") {
                        applyAiEdit(p.id, "magic-enhance");
                      }
                    }
                    toast.success(
                      `Enhancing ${selected.length} photo${selected.length === 1 ? "" : "s"}…`,
                    );
                    setSelection(new Set());
                  }}
                >
                  <Sparkles className="size-3.5" aria-hidden />
                  Magic enhance
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => {
                    bulkPhotos(
                      project.id,
                      selected.map((p) => p.id),
                      "delete",
                    );
                    setSelection(new Set());
                    toast.success("Photos removed");
                  }}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  Delete
                </Button>
                <button
                  type="button"
                  onClick={() => setSelection(new Set())}
                  aria-label="Clear selection"
                  className="ml-auto flex size-6 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            )}

            {lowRes.length > 0 && (
              <Alert>
                <ImagePlus className="size-4 text-warning" />
                <AlertTitle>
                  {lowRes.length === 1
                    ? "This photo may be too small for high-quality output."
                    : `${lowRes.length} photos may be too small for high-quality output.`}
                </AlertTitle>
                <AlertDescription>
                  Keep them anyway, or replace them with larger files. Stories
                  need at least 1080px on the short edge.
                </AlertDescription>
              </Alert>
            )}

            {all.length === 0 ? (
              <UploadZone onAdd={(drafts) => addPhotos(project.id, drafts)} />
            ) : view === "social" ? (
              <SocialCrops photos={photos} />
            ) : photos.length === 0 ? (
              <EmptyState
                compact
                title={
                  shelf === "favorites"
                    ? "No favorites yet"
                    : shelf === "hidden"
                      ? "No hidden photos"
                      : "No photos in this room"
                }
                description={
                  shelf === "favorites"
                    ? "Star the photos you want quick access to."
                    : "Change the filter to see the rest."
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {photos.map((photo, index) => (
                  <div
                    key={photo.id}
                    draggable={reordering && canReorder}
                    onDragStart={() => (dragFrom.current = index)}
                    onDragOver={(e) => reordering && e.preventDefault()}
                    onDrop={() => reordering && onDrop(index)}
                  >
                    <PhotoCard
                      photo={photo}
                      variant={view === "original" ? "original" : "enhanced"}
                      draggable={reordering && canReorder}
                      selected={selection.has(photo.id)}
                      onSelect={() => toggleSelected(photo.id)}
                      onOpen={() => !reordering && setOpenId(photo.id)}
                      onToggleFavorite={() =>
                        setPhotoFavorite(photo.id, !photo.favorite)
                      }
                      onAiEdit={() => setOpenId(photo.id)}
                      onDownload={() => download(photo)}
                      actions={
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              className="flex size-6 shrink-0 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
                              aria-label="Photo actions"
                            >
                              <MoreHorizontal className="size-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onClick={() => setOpenId(photo.id)}>
                              <Sparkles className="size-4" aria-hidden />
                              Edit photo
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setCoverPhoto(photo.id)}
                            >
                              <Star className="size-4" aria-hidden />
                              Mark as cover
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => rotatePhoto(photo.id)}
                            >
                              <RotateCw className="size-4" aria-hidden />
                              Rotate
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                setPhotoHidden(photo.id, !photo.hidden)
                              }
                            >
                              {photo.hidden ? (
                                <Eye className="size-4" aria-hidden />
                              ) : (
                                <EyeOff className="size-4" aria-hidden />
                              )}
                              {photo.hidden ? "Show photo" : "Hide photo"}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => download(photo)}>
                              <Download className="size-4" aria-hidden />
                              Download
                            </DropdownMenuItem>
                            {photo.edits.length > 0 && (
                              <DropdownMenuItem
                                onClick={() => {
                                  revertPhotoEdits(photo.id);
                                  toast.success("Reverted to the original");
                                }}
                              >
                                <Undo2 className="size-4" aria-hidden />
                                Revert to original
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => {
                                removePhoto(photo.id);
                                toast.success("Photo removed");
                              }}
                            >
                              <Trash2 className="size-4" aria-hidden />
                              Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      }
                    />
                  </div>
                ))}
              </div>
            )}

            {all.length > 0 && (
              <UploadZone
                compact
                onAdd={(drafts) => addPhotos(project.id, drafts)}
              />
            )}

            <PhotoDialog
              photo={open}
              onClose={() => setOpenId(null)}
              onCategory={(category) =>
                open && setPhotoCategory(open.id, category)
              }
              onModule={(module) => {
                if (!open) return;
                applyAiEdit(open.id, module);
                toast.success(`${AI_EDIT_MODULES[module].label} started`);
              }}
              onRevert={() => {
                if (!open) return;
                revertPhotoEdits(open.id);
                toast.success("Reverted to the original");
              }}
            />
          </div>
        );
      }}
    </ProjectShell>
  );
}

function PhotoDialog({
  photo,
  onClose,
  onCategory,
  onModule,
  onRevert,
}: {
  photo: Photo | null;
  onClose: () => void;
  onCategory: (category: PhotoCategory) => void;
  onModule: (module: AiEditModule) => void;
  onRevert: () => void;
}) {
  const processing = photo?.status === "processing";

  return (
    <Dialog open={!!photo} onOpenChange={(o) => !o && onClose()}>
      {/* Capped to the viewport: the photo shrinks first, the rest scrolls. */}
      <DialogContent className="max-h-[92dvh] max-w-4xl overflow-y-auto sm:max-w-4xl">
        {photo && (
          <>
            <DialogHeader>
              <DialogTitle className="fk-section-title">
                {PHOTO_CATEGORY_LABELS[photo.category]}
              </DialogTitle>
              <DialogDescription>
                {photo.quality.width} × {photo.quality.height}
                {photo.edits.length > 0 &&
                  ` · ${photo.edits.length} edit${photo.edits.length === 1 ? "" : "s"}`}
              </DialogDescription>
            </DialogHeader>

            {photo.enhancedUrl ? (
              <BeforeAfterSlider
                originalSrc={photo.originalUrl}
                enhancedSrc={photo.enhancedUrl}
                className="max-h-[46dvh]"
              />
            ) : (
              <div className="overflow-hidden rounded-lg bg-sunken">
                <img
                  src={photo.originalUrl}
                  alt=""
                  className="aspect-4/3 max-h-[46dvh] w-full object-cover"
                />
              </div>
            )}

            {processing && (
              <Alert>
                <Loader2 className="size-4 animate-spin" />
                <AlertTitle>Working on it…</AlertTitle>
                <AlertDescription>
                  The edit usually lands within a minute. You can close this
                  dialog — the photo updates by itself.
                </AlertDescription>
              </Alert>
            )}

            {photo.status === "failed" && (
              <Alert>
                <AlertTriangle className="size-4 text-warning" />
                <AlertTitle>That edit didn't go through.</AlertTitle>
                <AlertDescription>
                  {photo.error ?? "Something went wrong."} Pick a tool to try
                  again.
                </AlertDescription>
              </Alert>
            )}

            <DisclosureNote photo={photo} />

            <div className="space-y-3 border-t border-hairline pt-4">
              {MODULE_GROUPS.map((group) => (
                <div
                  key={group.title}
                  className="flex flex-wrap items-center gap-2"
                >
                  <span className="w-28 text-[12px] font-medium text-ink-muted">
                    {group.title}
                  </span>
                  {group.modules.map((module) => (
                    <Button
                      key={module}
                      variant="outline"
                      size="sm"
                      disabled={processing}
                      onClick={() => onModule(module)}
                    >
                      <Sparkles className="size-3.5" aria-hidden />
                      {AI_EDIT_MODULES[module].label}
                    </Button>
                  ))}
                </div>
              ))}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {photo.edits.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={processing}
                    onClick={onRevert}
                  >
                    <Undo2 className="size-3.5" aria-hidden />
                    Revert to original
                  </Button>
                )}
                <div className="ml-auto">
                  <Select
                    value={photo.category}
                    onValueChange={(v) => onCategory(v as PhotoCategory)}
                  >
                    <SelectTrigger className="h-8 w-[150px] bg-surface" size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        Object.keys(PHOTO_CATEGORY_LABELS) as PhotoCategory[]
                      ).map((key) => (
                        <SelectItem key={key} value={key}>
                          {PHOTO_CATEGORY_LABELS[key]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {photo.edits.length > 0 && (
                <ol className="space-y-1 pt-2">
                  {photo.edits.map((edit) => (
                    <li
                      key={edit.id}
                      className="flex items-center gap-2 text-[12px] text-ink-muted"
                    >
                      <Pencil className="size-3" aria-hidden />
                      {edit.label}
                      <span className="text-ink-faint">
                        {new Date(edit.appliedAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The same photography re-framed for each platform's aspect ratio. */
function SocialCrops({ photos }: { photos: Photo[] }) {
  const usable = photos.filter((p) => p.category !== "floor-plan");

  if (usable.length === 0) {
    return (
      <EmptyState
        compact
        title="Nothing to crop yet"
        description="Add photos and they will be framed for each platform automatically."
      />
    );
  }

  return (
    <div className="space-y-8">
      {SOCIAL_CROPS.map((crop) => (
        <section key={crop.ratio}>
          <h3 className="fk-section-title text-[18px]">{crop.label}</h3>
          <div className="mt-3 flex gap-4 overflow-x-auto pb-2 fk-scroll-x">
            {usable.slice(0, 6).map((photo) => (
              <div
                key={photo.id}
                className="w-40 shrink-0 overflow-hidden rounded-lg border border-hairline bg-surface"
              >
                <div className="bg-sunken" style={{ aspectRatio: crop.ratio }}>
                  <img
                    src={photo.enhancedUrl ?? photo.originalUrl}
                    alt=""
                    className={cn(
                      "size-full object-cover",
                      photo.enhancedUrl &&
                        !photo.edits.some((e) => e.url) &&
                        "fk-enhanced",
                    )}
                  />
                </div>
                <p className="truncate px-2.5 py-2 text-[12px] text-ink-muted">
                  {PHOTO_CATEGORY_LABELS[photo.category]}
                </p>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
