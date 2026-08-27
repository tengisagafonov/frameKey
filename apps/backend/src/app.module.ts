import {
  Controller,
  Get,
  MiddlewareConsumer,
  Module,
  NestModule,
} from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { BillingModule } from "./billing/billing.module";
import { StateMiddleware } from "./db/state.middleware";
import { BrandModule } from "./brand/brand.module";
import { BrochureModule } from "./brochure/brochure.module";
import { CopyModule } from "./copy/copy.module";
import { DbModule } from "./db/db.module";
import { DemoModule } from "./demo/demo.module";
import { ExportsModule } from "./exports/exports.module";
import { GenerationModule } from "./generation/generation.module";
import { KeysModule } from "./keys/keys.module";
import { PhotosModule } from "./photos/photos.module";
import { PlaygroundModule } from "./playground/playground.module";
import { ProjectsModule } from "./projects/projects.module";
import { SocialModule } from "./social/social.module";
import { StateModule } from "./state/state.module";

@Controller("health")
class HealthController {
  @Get()
  health() {
    return { ok: true };
  }
}

@Module({
  imports: [
    AuthModule,
    BillingModule,
    DbModule,
    StateModule,
    ProjectsModule,
    PhotosModule,
    GenerationModule,
    KeysModule,
    PlaygroundModule,
    CopyModule,
    SocialModule,
    BrochureModule,
    ExportsModule,
    BrandModule,
    DemoModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(StateMiddleware).forRoutes("*");
  }
}
