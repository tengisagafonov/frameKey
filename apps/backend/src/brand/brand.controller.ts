import { Body, Controller, Get, Patch } from "@nestjs/common";
import type { BrandKit } from "@framekey/shared";
import { DbService } from "../db/db.service";

@Controller("brand-kit")
export class BrandController {
  constructor(private readonly db: DbService) {}

  @Get()
  get() {
    return this.db.state.brandKit;
  }

  @Patch()
  patch(@Body() patch: Partial<BrandKit>) {
    return {
      state: this.db.mutate((s) => ({
        ...s,
        brandKit: { ...s.brandKit, ...patch },
      })),
    };
  }
}
