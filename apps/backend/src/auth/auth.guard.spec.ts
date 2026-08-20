import { UnauthorizedException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { createLocalJWKSet } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { SupabaseAuthGuard } from "./auth.guard";
import { optionsFromEnv } from "./auth.options";
import type { AuthOptions } from "./auth.options";

const ISSUER = "https://example.supabase.co/auth/v1";

type MutableRequest = {
  headers: Record<string, string | undefined>;
  user?: { userId: string; email?: string };
};

function contextFor(request: MutableRequest): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe("SupabaseAuthGuard", () => {
  let options: AuthOptions;
  let sign: (
    overrides?: Partial<{ issuer: string; expires: string }>,
  ) => Promise<string>;
  let signWithForeignKey: () => Promise<string>;
  let signWithoutSubject: () => Promise<string>;

  beforeAll(async () => {
    const { publicKey, privateKey } = await generateKeyPair("ES256");
    const foreign = await generateKeyPair("ES256");
    const jwk = await exportJWK(publicKey);
    jwk.kid = "test-key";
    options = {
      issuer: ISSUER,
      getKey: createLocalJWKSet({ keys: [jwk] }),
    };
    sign = async (overrides = {}) =>
      new SignJWT({ email: "agent@example.com" })
        .setProtectedHeader({ alg: "ES256", kid: "test-key" })
        .setIssuer(overrides.issuer ?? ISSUER)
        .setSubject("user-1")
        .setIssuedAt()
        .setExpirationTime(overrides.expires ?? "5m")
        .sign(privateKey);
    signWithForeignKey = async () =>
      new SignJWT({})
        .setProtectedHeader({ alg: "ES256", kid: "test-key" })
        .setIssuer(ISSUER)
        .setSubject("user-1")
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(foreign.privateKey);
    signWithoutSubject = async () =>
      new SignJWT({ email: "agent@example.com" })
        .setProtectedHeader({ alg: "ES256", kid: "test-key" })
        .setIssuer(ISSUER)
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(privateKey);
  });

  it("accepts a valid token and attaches the user", async () => {
    const guard = new SupabaseAuthGuard(options);
    const request: MutableRequest = {
      headers: { authorization: `Bearer ${await sign()}` },
    };
    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toEqual({
      userId: "user-1",
      email: "agent@example.com",
    });
  });

  it("rejects a missing token", async () => {
    const guard = new SupabaseAuthGuard(options);
    await expect(
      guard.canActivate(contextFor({ headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects an expired token", async () => {
    const guard = new SupabaseAuthGuard(options);
    const token = await sign({ expires: "-5m" });
    await expect(
      guard.canActivate(contextFor({ headers: { authorization: `Bearer ${token}` } })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects a token signed with a different key", async () => {
    const guard = new SupabaseAuthGuard(options);
    const token = await signWithForeignKey();
    await expect(
      guard.canActivate(contextFor({ headers: { authorization: `Bearer ${token}` } })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects a token from another issuer", async () => {
    const guard = new SupabaseAuthGuard(options);
    const token = await sign({ issuer: "https://evil.example.com/auth/v1" });
    await expect(
      guard.canActivate(contextFor({ headers: { authorization: `Bearer ${token}` } })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects a token without a subject claim", async () => {
    const guard = new SupabaseAuthGuard(options);
    const token = await signWithoutSubject();
    await expect(
      guard.canActivate(contextFor({ headers: { authorization: `Bearer ${token}` } })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe("optionsFromEnv", () => {
  it("throws when SUPABASE_URL is unset", () => {
    const prev = process.env.SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    try {
      expect(() => optionsFromEnv()).toThrow(/SUPABASE_URL/);
    } finally {
      if (prev !== undefined) process.env.SUPABASE_URL = prev;
    }
  });
});
