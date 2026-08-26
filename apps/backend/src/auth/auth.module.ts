import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { SupabaseAuthGuard } from "./auth.guard";
import { AUTH_OPTIONS, optionsFromEnv } from "./auth.options";

@Module({
  providers: [
    { provide: AUTH_OPTIONS, useFactory: optionsFromEnv },
    { provide: APP_GUARD, useClass: SupabaseAuthGuard },
  ],
  exports: [AUTH_OPTIONS],
})
export class AuthModule {}
