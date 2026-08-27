import { Module } from "@nestjs/common";
import { KeysModule } from "../keys/keys.module";
import { PhotosModule } from "../photos/photos.module";
import { FlowService } from "./flow.service";
import { PlaygroundController } from "./playground.controller";
import { PlaygroundService } from "./playground.service";

@Module({
  imports: [KeysModule, PhotosModule],
  controllers: [PlaygroundController],
  providers: [PlaygroundService, FlowService],
})
export class PlaygroundModule {}
