import { createRemoteJWKSet } from "jose";
import type { JWTVerifyGetKey } from "jose";

export const AUTH_OPTIONS = Symbol("AUTH_OPTIONS");

export interface AuthOptions {
  issuer: string;
  getKey: JWTVerifyGetKey;
}

export interface AuthUser {
  userId: string;
  email?: string;
}

/** Fail fast: a missing SUPABASE_URL must never mean a silently open API. */
export function optionsFromEnv(): AuthOptions {
  const url = process.env.SUPABASE_URL;
  if (!url) {
    throw new Error(
      "SUPABASE_URL is not set — refusing to start with an unprotected API",
    );
  }
  return {
    issuer: `${url}/auth/v1`,
    getKey: createRemoteJWKSet(
      new URL(`${url}/auth/v1/.well-known/jwks.json`),
    ),
  };
}
