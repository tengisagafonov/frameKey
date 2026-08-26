import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { writeFile, unlink } from "node:fs/promises";
import { extname, join } from "node:path";
import type { Photo, PhotoUploadMeta } from "../shared";
import { DbService, DbState } from "../db/db.service";
import { nowIso } from "../domain/time";
import { PhotoClassifyService } from "./classify.service";
import { StorageService } from "./storage.service";

export type BulkPhotoAction =
  | "favorite"
  | "unfavorite"
  | "hide"
  | "show"
  | "delete";

/** Auth context threaded through so Storage writes run as the caller. */
export interface Caller {
  token: string;
  userId: string;
}

@Injectable()
export class PhotosService {
  constructor(
    private readonly db: DbService,
    private readonly storage: StorageService,
    private readonly classifier: PhotoClassifyService,
  ) {}

  async add(
    projectId: string,
    files: Express.Multer.File[],
    meta: PhotoUploadMeta[],
    caller?: Caller,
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
    const nextOrder =
      existing.reduce((max, p) => Math.max(max, p.sortOrder), -1) + 1;
    const at = nowIso();
    const photos: Photo[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const m = meta[i];
      const id = this.db.uid(`${projectId}-ph`);
      const ext =
        extname(m.name || file.originalname || "").toLowerCase() || ".jpg";

      // Supabase Storage first; the local uploads directory is the fallback
      // so tests and keyless environments keep working.
      let originalUrl: string | null = null;
      if (caller && this.storage.available) {
        originalUrl = await this.storage.upload(
          caller.token,
          `${caller.userId}/${projectId}/${id}${ext}`,
          file.buffer,
          file.mimetype || "image/jpeg",
        );
      }
      if (!originalUrl) {
        const fileName = `${id}${ext}`;
        await writeFile(join(this.db.uploadsDir, fileName), file.buffer);
        originalUrl = `/uploads/${fileName}`;
      }

      photos.push({
        id,
        projectId,
        name: m.name || `photo${ext}`,
        originalUrl,
        category: m.category,
        isCover: existing.length === 0 && i === 0,
        favorite: false,
        hidden: false,
        sortOrder: nextOrder + i,
        status: "ready",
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

    // Photos uploaded without an explicit room get one from the vision
    // model, so the grid never fills up with "Other". Best-effort: a miss
    // keeps the upload flowing.
    const unlabelled = photos.filter((p) => p.category === "other");
    if (unlabelled.length > 0) {
      const labels = await this.classifier.classify(unlabelled);
      for (const photo of photos) {
        const category = labels.get(photo.id);
        if (category) photo.category = category;
      }
    }

    return this.db.mutate((s) => ({
      ...s,
      photos: [...s.photos, ...photos],
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, updatedAt: at } : p,
      ),
    }));
  }

  /** Re-runs the classifier over a project's "Other" photos. */
  async autoCategorise(
    projectId: string,
  ): Promise<{ state: DbState; updated: number }> {
    const targets = this.db.state.photos.filter(
      (p) => p.projectId === projectId && p.category === "other",
    );
    const labels = await this.classifier.classify(targets);
    const state = this.db.mutate((s) => ({
      ...s,
      photos: s.photos.map((p) => {
        const category = labels.get(p.id);
        return category ? { ...p, category } : p;
      }),
    }));
    return { state, updated: labels.size };
  }

  private photo(photoId: string): Photo {
    const photo = this.db.state.photos.find((p) => p.id === photoId);
    if (!photo) throw new NotFoundException(`No photo ${photoId}`);
    return photo;
  }

  patch(
    photoId: string,
    body: {
      category?: Photo["category"];
      isCover?: boolean;
      rotate?: boolean;
      favorite?: boolean;
      hidden?: boolean;
      name?: string;
    },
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
        if (body.favorite !== undefined) p = { ...p, favorite: body.favorite };
        if (body.hidden !== undefined) p = { ...p, hidden: body.hidden };
        if (body.name !== undefined && body.name.trim()) {
          p = { ...p, name: body.name.trim() };
        }
        if (body.rotate) {
          p = { ...p, rotation: ((p.rotation + 90) % 360) as Photo["rotation"] };
        }
        return p;
      }),
    }));
  }

  /** Applies the given full ordering of a project's photos. */
  reorder(projectId: string, order: string[]): DbState {
    const ids = new Set(
      this.db.state.photos
        .filter((p) => p.projectId === projectId)
        .map((p) => p.id),
    );
    if (order.length !== ids.size || order.some((id) => !ids.has(id))) {
      throw new BadRequestException(
        "order must list every photo of the project exactly once",
      );
    }
    const position = new Map(order.map((id, i) => [id, i]));
    return this.db.mutate((s) => ({
      ...s,
      photos: s.photos.map((p) =>
        p.projectId === projectId
          ? { ...p, sortOrder: position.get(p.id)! }
          : p,
      ),
    }));
  }

  async bulk(
    projectId: string,
    ids: string[],
    action: BulkPhotoAction,
    caller?: Caller,
  ): Promise<DbState> {
    const targets = this.db.state.photos.filter(
      (p) => p.projectId === projectId && ids.includes(p.id),
    );
    if (targets.length === 0) {
      throw new BadRequestException("No matching photos to act on");
    }

    if (action === "delete") {
      let state = this.db.state;
      for (const photo of targets) {
        state = await this.remove(photo.id, caller);
      }
      return state;
    }

    const patch: Partial<Photo> =
      action === "favorite"
        ? { favorite: true }
        : action === "unfavorite"
          ? { favorite: false }
          : action === "hide"
            ? { hidden: true }
            : { hidden: false };

    return this.db.mutate((s) => ({
      ...s,
      photos: s.photos.map((p) =>
        p.projectId === projectId && ids.includes(p.id) ? { ...p, ...patch } : p,
      ),
    }));
  }

  async remove(photoId: string, caller?: Caller): Promise<DbState> {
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

    await this.deleteFile(photo.originalUrl, caller);
    for (const edit of photo.edits) {
      if (edit.url) await this.deleteFile(edit.url, caller);
    }
    return state;
  }

  applyEdit(photoId: string, kind: Photo["edits"][number]["kind"], label: string): DbState {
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

  async revertEdits(photoId: string, caller?: Caller): Promise<DbState> {
    const photo = this.photo(photoId);
    for (const edit of photo.edits) {
      if (edit.url) await this.deleteFile(edit.url, caller);
    }
    return this.db.mutate((s) => ({
      ...s,
      photos: s.photos.map((p) =>
        p.id === photoId
          ? { ...p, enhancedUrl: undefined, edits: [], status: "ready", error: undefined }
          : p,
      ),
    }));
  }

  private async deleteFile(url: string, caller?: Caller): Promise<void> {
    if (url.startsWith("/uploads/")) {
      await unlink(
        join(this.db.uploadsDir, url.slice("/uploads/".length)),
      ).catch(() => undefined);
      return;
    }
    const path = this.storage.storagePath(url);
    if (path && caller) await this.storage.remove(caller.token, path);
  }
}
