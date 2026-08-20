import { Module } from "@nestjs/common";
import { GenerationModule } from "../generation/generation.module";
import { StateController } from "./state.controller";

@Module({
  imports: [GenerationModule],
  controllers: [StateController],
})
export class StateModule {}
