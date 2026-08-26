import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  Post,
  Req,
  UploadedFiles,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import type { AiEditModule, EditKind, Photo, PhotoUploadMeta } from "../shared";
import type { AuthUser } from "../auth/auth.options";
import { PhotoAiService } from "./ai.service";
import { PhotosService, type BulkPhotoAction, type Caller } from "./photos.service";

type AuthedRequest = {
  headers: Record<string, string | undefined>;
  user?: AuthUser;
};

/** The verified caller, for Storage writes that must run as the user. */
function caller(req: AuthedRequest): Caller | undefined {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token || !req.user) return undefined;
  return { token, userId: req.user.userId };
}

@Controller()
export class PhotosController {
  constructor(
    private readonly photos: PhotosService,
    private readonly ai: PhotoAiService,
  ) {}

  @Post("projects/:id/photos")
  @UseInterceptors(FilesInterceptor("files", 40))
  async upload(
    @Param("id") projectId: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Body("meta") metaRaw: string,
    @Req() req: AuthedRequest,
  ) {
    let meta: PhotoUploadMeta[];
    try {
      meta = JSON.parse(metaRaw ?? "[]");
    } catch {
      throw new BadRequestException("meta must be a JSON array");
    }
    return {
      state: await this.photos.add(projectId, files ?? [], meta, caller(req)),
    };
  }

  @Post("projects/:id/photos/auto-categorise")
  async autoCategorise(@Param("id") projectId: string) {
    return this.photos.autoCategorise(projectId);
  }

  @Post("projects/:id/photos/reorder")
  reorder(@Param("id") projectId: string, @Body() body: { order: string[] }) {
    if (!Array.isArray(body.order)) {
      throw new BadRequestException("order must be an array of photo ids");
    }
    return { state: this.photos.reorder(projectId, body.order) };
  }

  @Post("projects/:id/photos/bulk")
  async bulk(
    @Param("id") projectId: string,
    @Body() body: { ids: string[]; action: BulkPhotoAction },
    @Req() req: AuthedRequest,
  ) {
    if (!Array.isArray(body.ids) || body.ids.length === 0) {
      throw new BadRequestException("ids must be a non-empty array");
    }
    return {
      state: await this.photos.bulk(projectId, body.ids, body.action, caller(req)),
    };
  }

  @Patch("photos/:id")
  patch(
    @Param("id") id: string,
    @Body()
    body: {
      category?: Photo["category"];
      isCover?: boolean;
      rotate?: boolean;
      favorite?: boolean;
      hidden?: boolean;
      name?: string;
    },
  ) {
    return { state: this.photos.patch(id, body) };
  }

  @Delete("photos/:id")
  async remove(@Param("id") id: string, @Req() req: AuthedRequest) {
    return { state: await this.photos.remove(id, caller(req)) };
  }

  @Post("photos/:id/ai")
  aiEdit(
    @Param("id") id: string,
    @Body() body: { module: AiEditModule },
    @Req() req: AuthedRequest,
  ) {
    const who = caller(req);
    if (!who) throw new BadRequestException("Missing auth context");
    return { state: this.ai.start(id, body.module, who.token, who.userId) };
  }

  @Post("photos/:id/edits")
  applyEdit(
    @Param("id") id: string,
    @Body() body: { kind: EditKind; label: string },
  ) {
    return { state: this.photos.applyEdit(id, body.kind, body.label) };
  }

  @Delete("photos/:id/edits")
  async revert(@Param("id") id: string, @Req() req: AuthedRequest) {
    return { state: await this.photos.revertEdits(id, caller(req)) };
  }
}
