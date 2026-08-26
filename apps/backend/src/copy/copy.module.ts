import { Module } from "@nestjs/common";
import { KeysModule } from "../keys/keys.module";
import { CopyController } from "./copy.controller";
import { CopyService } from "./copy.service";

@Module({
  imports: [KeysModule],
  controllers: [CopyController],
  providers: [CopyService],
})
export class CopyModule {}
