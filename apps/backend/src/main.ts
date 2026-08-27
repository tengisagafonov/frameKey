import "dotenv/config";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import type { Request, Response } from "express";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix("api");
  app.useStaticAssets(join(process.cwd(), "data", "uploads"), {
    prefix: "/uploads/",
  });
  // Uploaded photos are small; the state snapshot itself carries no binaries.
  app.useBodyParser("json", { limit: "5mb" });

  // In the Docker deployment one container serves everything: FRONTEND_DIST
  // points at the built frontend, and every route the API doesn't own falls
  // back to the SPA's index.html. The regex keeps /api and /uploads with
  // Nest; it must be registered before init() or Nest's own 404 handler
  // answers first.
  const dist = process.env.FRONTEND_DIST;
  if (dist && existsSync(dist)) {
    app.useStaticAssets(dist);
    const server = app.getHttpAdapter().getInstance();
    server.get(/^\/(?!api\/|uploads\/).*/, (_req: Request, res: Response) => {
      res.sendFile(join(dist, "index.html"));
    });
  }

  await app.listen(Number(process.env.PORT) || 3001);
}
bootstrap();
