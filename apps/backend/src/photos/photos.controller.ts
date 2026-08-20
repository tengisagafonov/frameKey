import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  Post,
  UploadedFiles,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import type { EditKind, Photo, PhotoUploadMeta } from "@framekey/shared";
import { PhotosService } from "./photos.service";

@Controller()
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post("projects/:id/photos")
  @UseInterceptors(FilesInterceptor("files", 40))
  async upload(
    @Param("id") projectId: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Body("meta") metaRaw: string,
  ) {
    let meta: PhotoUploadMeta[];
    try {
      meta = JSON.parse(metaRaw ?? "[]");
    } catch {
      throw new BadRequestException("meta must be a JSON array");
    }
    return { state: await this.photos.add(projectId, files ?? [], meta) };
  }

  @Patch("photos/:id")
  patch(
    @Param("id") id: string,
    @Body()
    body: { category?: Photo["category"]; isCover?: boolean; rotate?: boolean },
  ) {
    return { state: this.photos.patch(id, body) };
  }

  @Delete("photos/:id")
  async remove(@Param("id") id: string) {
    return { state: await this.photos.remove(id) };
  }

  @Post("photos/:id/edits")
  applyEdit(
    @Param("id") id: string,
    @Body() body: { kind: EditKind; label: string },
  ) {
    return { state: this.photos.applyEdit(id, body.kind, body.label) };
  }

  @Delete("photos/:id/edits")
  revert(@Param("id") id: string) {
    return { state: this.photos.revertEdits(id) };
  }
}
