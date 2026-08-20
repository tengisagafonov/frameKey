"use client";

import { useState } from "react";
import {
  Crop,
  Download,
  Eraser,
  ImagePlus,
  MoreHorizontal,
  RotateCw,
  Ruler,
  Sparkles,
  Star,
  Sun,
  SunMoon,
  Trash2,
  Undo2,
  Wand2,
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
  PHOTO_CATEGORY_LABELS,
  type EditKind,
  type Photo,
  type PhotoCategory,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type View = "original" | "enhanced" | "social";

const VIEWS: Array<{ key: View; label: string }> = [
  { key: "original", label: "Original" },
  { key: "enhanced", label: "Enhanced" },
  { key: "social", label: "Social crops" },
];

/**
 * The actions offered on a photo, grouped by how much they change the truth of
 * the image. Enhancement is presentational; cleanup and staging alter what is
 * shown and therefore carry a disclosure.
 */
const ACTIONS: Array<{
  label: string;
  kind: EditKind;
  icon: typeof Wand2;
}> = [
  { label: "Improve", kind: "enhancement", icon: Wand2 },
  { label: "Adjust lighting", kind: "enhancement", icon: Sun },
  { label: "Correct perspective", kind: "enhancement", icon: Ruler },
  { label: "Remove clutter", kind: "cleanup", icon: Eraser },
  { label: "Replace sky", kind: "enhancement", icon: Sun },
  { label: "Create twilight version", kind: "virtual-staging", icon: SunMoon },
];

const SOCIAL_CROPS = [
  { ratio: "4/5", label: "4:5 — feed" },
  { ratio: "1/1", label: "1:1 — square" },
  { ratio: "9/16", label: "9:16 — story" },
  { ratio: "16/9", label: "16:9 — landscape" },
];

export default function PhotosPage() {
  const state = useFrameKey();
  const addPhotos = useFrameKey((s) => s.addPhotos);
  const removePhoto = useFrameKey((s) => s.removePhoto);
  const setCoverPhoto = useFrameKey((s) => s.setCoverPhoto);
  const setPhotoCategory = useFrameKey((s) => s.setPhotoCategory);
  const rotatePhoto = useFrameKey((s) => s.rotatePhoto);
  const applyPhotoEdit = useFrameKey((s) => s.applyPhotoEdit);
  const revertPhotoEdits = useFrameKey((s) => s.revertPhotoEdits);

  const [view, setView] = useState<View>("enhanced");
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<PhotoCategory | "all">("all");

  return (
    <ProjectShell>
      {(project) => {
        const all = projectPhotos(state, project.id);
        const photos =
          filter === "all" ? all : all.filter((p) => p.category === filter);
        const open = all.find((p) => p.id === openId) ?? null;
        const lowRes = all.filter((p) => p.quality.warning);

        const categories = Array.from(new Set(all.map((p) => p.category)));

        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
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
                <span className="text-[13px] text-ink-muted">
                  {photos.length} of {all.length}
                </span>
              </div>
            </div>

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
              <UploadZone
                onAdd={(drafts) => addPhotos(project.id, drafts)}
              />
            ) : view === "social" ? (
              <SocialCrops photos={photos} />
            ) : photos.length === 0 ? (
              <EmptyState
                compact
                title="No photos in this room"
                description="Change the filter to see the rest."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {photos.map((photo) => (
                  <PhotoCard
                    key={photo.id}
                    photo={photo}
                    variant={view === "original" ? "original" : "enhanced"}
                    onOpen={() => setOpenId(photo.id)}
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
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuItem onClick={() => setOpenId(photo.id)}>
                            <Sparkles className="size-4" aria-hidden />
                            Compare
                          </DropdownMenuItem>
                          {ACTIONS.map((action) => (
                            <DropdownMenuItem
                              key={action.label}
                              onClick={() => {
                                applyPhotoEdit(
                                  photo.id,
                                  action.kind,
                                  action.label,
                                );
                                toast.success(`${action.label} applied`);
                              }}
                            >
                              <action.icon className="size-4" aria-hidden />
                              {action.label}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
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
                          <DropdownMenuItem disabled>
                            <Crop className="size-4" aria-hidden />
                            Crop — not in this prototype
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              toast.info(
                                "Download is simulated in this prototype.",
                              )
                            }
                          >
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
              onEdit={(kind, label) => {
                if (!open) return;
                applyPhotoEdit(open.id, kind, label);
                toast.success(`${label} applied`);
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
  onEdit,
  onRevert,
}: {
  photo: Photo | null;
  onClose: () => void;
  onCategory: (category: PhotoCategory) => void;
  onEdit: (kind: EditKind, label: string) => void;
  onRevert: () => void;
}) {
  return (
    <Dialog open={!!photo} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl sm:max-w-4xl">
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
              />
            ) : (
              <div className="overflow-hidden rounded-lg bg-sunken">
                <img
                  src={photo.originalUrl}
                  alt=""
                  className="aspect-4/3 w-full object-cover"
                />
              </div>
            )}

            <DisclosureNote photo={photo} />

            <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
              {ACTIONS.slice(0, 4).map((action) => (
                <Button
                  key={action.label}
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(action.kind, action.label)}
                >
                  <action.icon className="size-3.5" aria-hidden />
                  {action.label}
                </Button>
              ))}

              {photo.edits.length > 0 && (
                <Button variant="ghost" size="sm" onClick={onRevert}>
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
                <div
                  className="bg-sunken"
                  style={{ aspectRatio: crop.ratio }}
                >
                  <img
                    src={photo.enhancedUrl ?? photo.originalUrl}
                    alt=""
                    className={cn(
                      "size-full object-cover",
                      photo.enhancedUrl && "fk-enhanced",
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
