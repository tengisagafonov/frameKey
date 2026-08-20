"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { DraftPhotoInput } from "@/lib/store";
import { ACCEPTED_EXTENSIONS, readImageFiles } from "@/lib/upload";
import { cn } from "@/lib/utils";

export function UploadZone({
  onAdd,
  compact,
  className,
}: {
  onAdd: (photos: DraftPhotoInput[]) => void;
  compact?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);

  async function handleFiles(files: FileList | File[]) {
    setReading(true);
    const { photos, errors } = await readImageFiles(files);
    setReading(false);

    if (photos.length > 0) {
      onAdd(photos);
      toast.success(
        `${photos.length} photo${photos.length === 1 ? "" : "s"} added`,
      );
    }
    errors.forEach((message) => toast.error(message));
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files);
      }}
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border-2 border-dashed text-center transition-colors",
        dragging
          ? "border-ink bg-lime/20"
          : "border-hairline bg-surface hover:border-hairline-strong",
        compact ? "px-6 py-8" : "px-8 py-16",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS}
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <span className="mb-4 flex size-11 items-center justify-center rounded-full bg-sunken">
        {reading ? (
          <Loader2 className="size-5 animate-spin text-ink-muted" aria-hidden />
        ) : (
          <ImagePlus className="size-5 text-ink-muted" aria-hidden />
        )}
      </span>

      <h3 className={compact ? "fk-card-title" : "fk-section-title"}>
        {reading ? "Reading photos" : "Drag photos here"}
      </h3>
      <p className="mt-2 max-w-sm text-[14px] text-ink-muted">
        JPG, PNG, HEIC and WEBP. Add at least 5 photos for a complete campaign.
      </p>

      <Button
        type="button"
        variant="outline"
        className="mt-5"
        disabled={reading}
        onClick={() => inputRef.current?.click()}
      >
        Choose files
      </Button>
    </div>
  );
}
