import "dotenv/config";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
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
  await app.listen(3001);
}
bootstrap();
