import { Module } from "@nestjs/common";
import { KeysModule } from "../keys/keys.module";
import { PhotoAiService } from "./ai.service";
import { PhotoClassifyService } from "./classify.service";
import { PhotosController } from "./photos.controller";
import { PhotosService } from "./photos.service";
import { StorageService } from "./storage.service";

@Module({
  imports: [KeysModule],
  controllers: [PhotosController],
  providers: [PhotosService, PhotoAiService, PhotoClassifyService, StorageService],
  exports: [PhotosService, StorageService],
})
export class PhotosModule {}
