import { Controller, Post } from "@nestjs/common";
import { readdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { DbService } from "../db/db.service";

@Controller("demo")
export class DemoController {
  constructor(private readonly db: DbService) {}

  @Post("reset")
  async reset() {
    const state = this.db.reset();
    // Seeded photos live in the frontend's /mock statics. The local uploads
    // dir is only swept in single-user file mode — with Supabase, photos live
    // in Storage and other users' fallback files must not be touched.
    if (!this.db.usersEnabled()) {
      const files = await readdir(this.db.uploadsDir).catch(() => []);
      await Promise.all(
        files.map((f) =>
          unlink(join(this.db.uploadsDir, f)).catch(() => undefined),
        ),
      );
    }
    return { state };
  }
}
