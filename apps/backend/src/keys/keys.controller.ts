import { Body, Controller, Get, Put } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.options";
import { KeysService } from "./keys.service";

@Controller("keys")
export class KeysController {
  constructor(private readonly keys: KeysService) {}

  @Get()
  status(@CurrentUser() user: AuthUser) {
    return this.keys.status(user.userId);
  }

  @Put()
  set(
    @CurrentUser() user: AuthUser,
    @Body() body: { openrouterKey?: string; falKey?: string },
  ) {
    return this.keys.set(user.userId, {
      openrouterKey:
        typeof body.openrouterKey === "string" ? body.openrouterKey : undefined,
      falKey: typeof body.falKey === "string" ? body.falKey : undefined,
    });
  }
}
