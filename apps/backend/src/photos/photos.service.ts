import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { writeFile, unlink } from "node:fs/promises";
import { extname, join } from "node:path";
import type { EditKind, Photo, PhotoUploadMeta } from "@framekey/shared";
import { DbService, DbState } from "../db/db.service";
import { nowIso } from "../domain/time";

@Injectable()
export class PhotosService {
  constructor(private readonly db: DbService) {}

  async add(
    projectId: string,
    files: Express.Multer.File[],
    meta: PhotoUploadMeta[],
  ): Promise<DbState> {
    if (!this.db.state.projects.some((p) => p.id === projectId)) {
      throw new NotFoundException(`No project ${projectId}`);
    }
    if (files.length !== meta.length) {
      throw new BadRequestException(
        `Got ${files.length} files but metadata for ${meta.length}.`,
      );
    }

    const existing = this.db.state.photos.filter(
      (p) => p.projectId === projectId,
    );
    const at = nowIso();
    const photos: Photo[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const m = meta[i];
      const id = this.db.uid(`${projectId}-ph`);
      const ext = extname(m.name || file.originalname || "").toLowerCase() || ".jpg";
      const fileName = `${id}${ext}`;
      await writeFile(join(this.db.uploadsDir, fileName), file.buffer);

      photos.push({
        id,
        projectId,
        originalUrl: `/uploads/${fileName}`,
        category: m.category,
        isCover: existing.length === 0 && i === 0,
        rotation: m.rotation ?? 0,
        quality: {
          width: m.width,
          height: m.height,
          warning:
            m.width < 1080
              ? "This photo may be too small for high-quality output."
              : undefined,
        },
        edits: [],
        createdAt: at,
      });
    }

    return this.db.mutate((s) => ({
      ...s,
      photos: [...s.photos, ...photos],
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, updatedAt: at } : p,
      ),
    }));
  }

  private photo(photoId: string): Photo {
    const photo = this.db.state.photos.find((p) => p.id === photoId);
    if (!photo) throw new NotFoundException(`No photo ${photoId}`);
    return photo;
  }

  patch(
    photoId: string,
    body: { category?: Photo["category"]; isCover?: boolean; rotate?: boolean },
  ): DbState {
    const photo = this.photo(photoId);
    return this.db.mutate((s) => ({
      ...s,
      photos: s.photos.map((p) => {
        if (body.isCover && p.projectId === photo.projectId) {
          p = { ...p, isCover: p.id === photoId };
        }
        if (p.id !== photoId) return p;
        if (body.category) p = { ...p, category: body.category };
        if (body.rotate) {
          p = { ...p, rotation: ((p.rotation + 90) % 360) as Photo["rotation"] };
        }
        return p;
      }),
    }));
  }

  async remove(photoId: string): Promise<DbState> {
    const photo = this.photo(photoId);

    let state = this.db.mutate((s) => ({
      ...s,
      photos: s.photos.filter((p) => p.id !== photoId),
    }));

    // If the cover was removed, promote the next photo so the card and
    // brochure never end up without an image.
    if (photo.isCover) {
      const next = state.photos.find((p) => p.projectId === photo.projectId);
      if (next) state = this.patch(next.id, { isCover: true });
    }

    if (photo.originalUrl.startsWith("/uploads/")) {
      await unlink(
        join(this.db.uploadsDir, photo.originalUrl.slice("/uploads/".length)),
      ).catch(() => undefined);
    }
    return state;
  }

  applyEdit(photoId: string, kind: EditKind, label: string): DbState {
    this.photo(photoId);
    const at = nowIso();
    const editId = this.db.uid("edit");
    return this.db.mutate((s) => ({
      ...s,
      photos: s.photos.map((p) =>
        p.id === photoId
          ? {
              ...p,
              // The original is never overwritten — only the processed
              // variant is (re)pointed and the edit recorded.
              enhancedUrl: p.originalUrl,
              edits: [...p.edits, { id: editId, kind, label, appliedAt: at }],
            }
          : p,
      ),
    }));
  }

  revertEdits(photoId: string): DbState {
    this.photo(photoId);
    return this.db.mutate((s) => ({
      ...s,
      photos: s.photos.map((p) =>
        p.id === photoId ? { ...p, enhancedUrl: undefined, edits: [] } : p,
      ),
    }));
  }
}
