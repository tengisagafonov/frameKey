# Landing Page + Supabase Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Public marketing landing at `/`, real email/password registration and login via Supabase Auth, and a NestJS guard that rejects API requests without a valid Supabase JWT.

**Architecture:** The frontend talks to Supabase Auth directly via `@supabase/supabase-js` (session storage + refresh handled by the SDK) and sends `Authorization: Bearer <access_token>` to our API. NestJS verifies the JWT locally against Supabase's JWKS using `jose` — no network call per request. Data stays shared in the JSON-file DB (per-user data is a later phase).

**Tech Stack:** Vite + React 19 + React Router 7, NestJS 11, `@supabase/supabase-js`, `jose`, vitest (backend only — the frontend has no test runner; frontend tasks are verified with `tsc -b && vite build` and manual checks).

**Spec:** `docs/superpowers/specs/2026-08-20-supabase-auth-homepage-design.md`

## Global Constraints

- Pin new dependencies to exact versions (`npm install -E`) and commit `package-lock.json`.
- Never use or store the `service_role`/secret key anywhere; frontend uses the publishable key only.
- Never base authorization on `user_metadata`; only `sub` (user id) from a verified JWT. `user_metadata.full_name` is display-only.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (frontend `.env.local`), `SUPABASE_URL` (backend `.env`). Real env files stay untracked; `.env.example` files are committed.
- UI follows the existing design system: tokens `ink`, `ink-muted`, `hairline`, `surface`, `sunken`, `graphite`, `lime`, class `fk-page-title` / `fk-display`, components `Button`, `Input`, `Label`, `Logo`. No marketing illustrations, no new fonts.
- All commits on branch `split-frontend-backend`. `git add` specific paths — the index already holds unrelated staged deletions of root `.md` files; never commit those (`git commit <paths>` style or add-then-commit-paths as shown in steps).
- Run backend tests with `npm test -w backend`.

---

### Task 1: Supabase project + environment wiring

**Files:**
- Create: `apps/frontend/.env.local` (untracked), `apps/frontend/.env.example`
- Create: `apps/backend/.env` (untracked), `apps/backend/.env.example`
- Modify: `.gitignore` (the existing `.env*` pattern also ignores `.env.example` — add a negation)

**Interfaces:**
- Produces: a live Supabase project with email/password auth, email confirmation disabled, asymmetric JWT signing keys (JWKS endpoint returns at least one key), and the three env vars above filled in.

- [ ] **Step 1: Create the Supabase project via MCP**

Authenticate the Supabase MCP server (`mcp__plugin_supabase_supabase__authenticate`, then `complete_authentication`; the user finishes the OAuth flow in the browser). After auth, use the MCP tools that become available to create a new project named `framekey` (any region close to the user; let Supabase generate the DB password — we don't need it for this task). If project creation is not available through MCP, ask the user to create the project at https://supabase.com/dashboard and continue once it exists.

- [ ] **Step 2: Configure auth settings**

Via MCP (or ask the user to do it in Dashboard → Authentication → Sign In / Providers):
- Email provider: enabled (default).
- "Confirm email": **disabled** — after `signUp` the user must be signed in immediately.

- [ ] **Step 3: Verify the JWKS endpoint is non-empty**

Run: `curl -s https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`
Expected: JSON with a non-empty `keys` array.
If `keys` is empty, the project is still on the legacy HS256 shared secret: in Dashboard → Project Settings → JWT Keys, migrate to asymmetric signing keys (create a new ECC key and make it current), then re-run the curl until `keys` is non-empty. The backend guard depends on this.

- [ ] **Step 4: Write env files**

`apps/frontend/.env.local` (real values from the project's API settings — URL + `sb_publishable_...` key, NOT the legacy anon key, NOT `sb_secret_...`):

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

`apps/frontend/.env.example`:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

`apps/backend/.env` (real value):

```
SUPABASE_URL=https://<project-ref>.supabase.co
```

`apps/backend/.env.example`:

```
SUPABASE_URL=
```

- [ ] **Step 5: Un-ignore the example files**

In `.gitignore`, replace:

```
# env files (can opt-in for committing if needed)
.env*
```

with:

```
# env files (can opt-in for committing if needed)
.env*
!.env.example
```

- [ ] **Step 6: Verify git sees exactly the right files**

Run: `git status --short`
Expected: `.gitignore` modified, the two `.env.example` files untracked-new; `.env` / `.env.local` absent from the list.

- [ ] **Step 7: Commit**

```bash
git add .gitignore apps/frontend/.env.example apps/backend/.env.example
git commit .gitignore apps/frontend/.env.example apps/backend/.env.example -m "chore: Supabase env wiring and examples"
```

---

### Task 2: Backend JWT guard (TDD)

**Files:**
- Create: `apps/backend/src/auth/auth.options.ts`
- Create: `apps/backend/src/auth/auth.guard.ts`
- Test: `apps/backend/src/auth/auth.guard.spec.ts`
- Modify: `apps/backend/package.json` (deps)

**Interfaces:**
- Produces:
  - `AUTH_OPTIONS: symbol` DI token; `interface AuthOptions { issuer: string; getKey: JWTVerifyGetKey }`; `optionsFromEnv(): AuthOptions` (throws if `SUPABASE_URL` unset).
  - `class SupabaseAuthGuard implements CanActivate` — constructor takes `AuthOptions` (via `@Inject(AUTH_OPTIONS)`); on success sets `request.user: { userId: string; email?: string }`; otherwise throws `UnauthorizedException`.

- [ ] **Step 1: Install dependencies**

```bash
npm install -E jose dotenv -w backend
```

- [ ] **Step 2: Write the options module (small, no test cycle of its own beyond the env-guard test below)**

`apps/backend/src/auth/auth.options.ts`:

```ts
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
```

- [ ] **Step 3: Write the failing tests**

`apps/backend/src/auth/auth.guard.spec.ts`:

```ts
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
```

- [ ] **Step 4: Run tests to verify they fail**

Run: `npm test -w backend -- src/auth/auth.guard.spec.ts`
Expected: FAIL — `auth.guard` module not found.

- [ ] **Step 5: Implement the guard**

`apps/backend/src/auth/auth.guard.ts`:

```ts
import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { jwtVerify } from "jose";
import { AUTH_OPTIONS } from "./auth.options";
import type { AuthOptions, AuthUser } from "./auth.options";

type AuthedRequest = {
  headers: Record<string, string | undefined>;
  user?: AuthUser;
};

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(@Inject(AUTH_OPTIONS) private readonly options: AuthOptions) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException();

    try {
      const { payload } = await jwtVerify(token, this.options.getKey, {
        issuer: this.options.issuer,
      });
      request.user = {
        userId: String(payload.sub),
        email: typeof payload.email === "string" ? payload.email : undefined,
      };
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test -w backend -- src/auth/auth.guard.spec.ts`
Expected: PASS (6 tests).

- [ ] **Step 7: Commit**

```bash
git add apps/backend/src/auth apps/backend/package.json package-lock.json
git commit apps/backend/src/auth apps/backend/package.json package-lock.json -m "feat(backend): Supabase JWT guard verified against JWKS"
```

---

### Task 3: Wire the guard globally + integration test

**Files:**
- Create: `apps/backend/src/auth/auth.module.ts`
- Test: `apps/backend/src/auth/auth.e2e.spec.ts`
- Modify: `apps/backend/src/app.module.ts`
- Modify: `apps/backend/src/main.ts` (load `.env`)

**Interfaces:**
- Consumes: `SupabaseAuthGuard`, `AUTH_OPTIONS`, `optionsFromEnv` from Task 2.
- Produces: every controller route (including `/health` and `/demo/*`) returns 401 without a valid Bearer token. No `@Public()` decorator exists.

- [ ] **Step 1: Write the failing integration test**

`apps/backend/src/auth/auth.e2e.spec.ts`:

```ts
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module";
import { DbService } from "../db/db.service";
import { AUTH_OPTIONS } from "./auth.options";

const ISSUER = "https://example.supabase.co/auth/v1";

describe("API auth (e2e)", () => {
  let app: INestApplication;
  let dataDir: string;
  let token: string;

  beforeAll(async () => {
    const { publicKey, privateKey } = await generateKeyPair("ES256");
    const jwk = await exportJWK(publicKey);
    jwk.kid = "test-key";
    token = await new SignJWT({ email: "agent@example.com" })
      .setProtectedHeader({ alg: "ES256", kid: "test-key" })
      .setIssuer(ISSUER)
      .setSubject("user-1")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);

    dataDir = mkdtempSync(join(tmpdir(), "framekey-auth-e2e-"));
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_OPTIONS)
      .useValue({ issuer: ISSUER, getKey: createLocalJWKSet({ keys: [jwk] }) })
      .overrideProvider(DbService)
      .useValue(new DbService(dataDir))
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  it("rejects a request without a token", async () => {
    await request(app.getHttpServer()).get("/state").expect(401);
  });

  it("rejects the health endpoint too — no public routes", async () => {
    await request(app.getHttpServer()).get("/health").expect(401);
  });

  it("accepts a request with a valid token", async () => {
    const res = await request(app.getHttpServer())
      .get("/state")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.projects).toBeDefined();
  });
});
```

Note: the test module has no `api` global prefix (that lives in `main.ts`), so paths are `/state`, `/health`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -w backend -- src/auth/auth.e2e.spec.ts`
Expected: FAIL — `AUTH_OPTIONS` has no provider to override / requests return 200 without a token.

- [ ] **Step 3: Create the auth module and register it**

`apps/backend/src/auth/auth.module.ts`:

```ts
import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { SupabaseAuthGuard } from "./auth.guard";
import { AUTH_OPTIONS, optionsFromEnv } from "./auth.options";

@Module({
  providers: [
    { provide: AUTH_OPTIONS, useFactory: optionsFromEnv },
    { provide: APP_GUARD, useClass: SupabaseAuthGuard },
  ],
})
export class AuthModule {}
```

In `apps/backend/src/app.module.ts`, add `import { AuthModule } from "./auth/auth.module";` and put `AuthModule` first in the `imports` array.

In `apps/backend/src/main.ts`, add as the very first import line:

```ts
import "dotenv/config";
```

(`nest start` does not load `.env`; tests don't need it because they override `AUTH_OPTIONS`.)

- [ ] **Step 4: Run the full backend suite**

Run: `npm test -w backend`
Expected: PASS — new e2e tests plus all pre-existing tests (`db.service.spec.ts`, `compose.spec.ts` don't hit controllers, so they are unaffected).

- [ ] **Step 5: Sanity-check the running server**

```bash
npm run build -w backend
SUPABASE_URL=$(grep SUPABASE_URL apps/backend/.env | cut -d= -f2) node apps/backend/dist/main.js &
sleep 2
curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/api/state   # expect 401
kill %1
```

Expected: `401`.

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/auth apps/backend/src/app.module.ts apps/backend/src/main.ts
git commit apps/backend/src/auth apps/backend/src/app.module.ts apps/backend/src/main.ts -m "feat(backend): enforce Supabase JWT on every API route"
```

---

### Task 4: Frontend Supabase client, AuthProvider, API token

**Files:**
- Create: `apps/frontend/src/lib/supabase.ts`
- Create: `apps/frontend/src/lib/auth.tsx`
- Modify: `apps/frontend/src/lib/api.ts`
- Modify: `apps/frontend/src/vite-env.d.ts` (create if absent)
- Modify: `apps/frontend/package.json` (dep)

**Interfaces:**
- Produces:
  - `supabase` — the singleton `SupabaseClient` (`src/lib/supabase.ts`).
  - `AuthProvider({ children })` and `useAuth(): { session: Session | null; loading: boolean }` (`src/lib/auth.tsx`).
  - `apiGet`/`apiSend`/`apiUpload` now attach `Authorization` and force sign-out + redirect on 401 (signatures unchanged).

- [ ] **Step 1: Install the dependency**

```bash
npm install -E @supabase/supabase-js -w frontend
```

- [ ] **Step 2: Type the env vars**

`apps/frontend/src/vite-env.d.ts` (create the file if it does not exist; if it exists, add the interface below to it):

```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

- [ ] **Step 3: Create the client**

`apps/frontend/src/lib/supabase.ts`:

```ts
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
```

- [ ] **Step 4: Create the auth context**

`apps/frontend/src/lib/auth.tsx`:

```tsx
import { createContext, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

interface AuthState {
  session: Session | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });

  useEffect(() => {
    void supabase.auth
      .getSession()
      .then(({ data }) => setState({ session: data.session, loading: false }));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false });
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
```

- [ ] **Step 5: Send the token from api.ts and handle 401**

Rewrite `apps/frontend/src/lib/api.ts` as:

```ts
/**
 * Thin client for the FrameKey backend.
 *
 * Every mutation endpoint responds with the full state snapshot, so callers
 * apply what the server returns rather than predicting it locally.
 */

import { supabase } from "./supabase";

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    // The session is gone or the token was rejected; drop the local session
    // and start over at the login page.
    await supabase.auth.signOut();
    window.location.assign("/login");
    throw new Error("Session expired");
  }
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (typeof body?.message === "string") message = body.message;
      else if (Array.isArray(body?.message)) message = body.message.join("; ");
    } catch {
      // Non-JSON error body; the status line is all we have.
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  return parse<T>(await fetch(`/api${path}`, { headers: await authHeaders() }));
}

export async function apiSend<T>(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = await authHeaders();
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return parse<T>(
    await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  return parse<T>(
    await fetch(`/api${path}`, {
      method: "POST",
      headers: await authHeaders(),
      body: form,
    }),
  );
}
```

- [ ] **Step 6: Verify the build**

Run: `npm run build -w frontend`
Expected: clean `tsc -b && vite build`.

- [ ] **Step 7: Commit**

```bash
git add apps/frontend/src/lib/supabase.ts apps/frontend/src/lib/auth.tsx apps/frontend/src/lib/api.ts apps/frontend/src/vite-env.d.ts apps/frontend/package.json package-lock.json
git commit apps/frontend/src/lib apps/frontend/src/vite-env.d.ts apps/frontend/package.json package-lock.json -m "feat(frontend): Supabase client, auth context, bearer token on API calls"
```

---

### Task 5: Login rework + register page

**Files:**
- Create: `apps/frontend/src/lib/auth-errors.ts`
- Create: `apps/frontend/src/routes/register.tsx`
- Modify: `apps/frontend/src/routes/login.tsx` (full rewrite)

**Interfaces:**
- Consumes: `supabase` from Task 4.
- Produces: `LoginPage` (default export, unchanged name), `RegisterPage` (default export of `register.tsx`), `authErrorMessage(error: AuthError): string`.
- Note: routes `/register` and guards are wired in Task 6; until then the new page is reachable only by direct import — that's fine.

- [ ] **Step 1: Error mapping**

`apps/frontend/src/lib/auth-errors.ts`:

```ts
import type { AuthError } from "@supabase/supabase-js";

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Incorrect email or password.",
  email_exists: "An account with this email already exists.",
  user_already_exists: "An account with this email already exists.",
  weak_password: "Password is too weak — use at least 8 characters.",
  over_request_rate_limit: "Too many attempts. Try again in a minute.",
};

export function authErrorMessage(error: AuthError): string {
  return (error.code && MESSAGES[error.code]) || error.message;
}
```

- [ ] **Step 2: Rewrite the login page**

Replace `apps/frontend/src/routes/login.tsx` entirely with:

```tsx
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/framekey/logo";
import { authErrorMessage } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";

const schema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema) });

  async function onSubmit(values: Values) {
    setServerError(null);
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      setServerError(authErrorMessage(error));
      return;
    }
    navigate("/projects");
  }

  return (
    <main className="flex min-h-svh flex-1 items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" className="focus-visible:outline-none">
          <Logo className="mb-8" />
        </Link>

        <h1 className="fk-page-title text-[30px]">Sign in</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">
          Welcome back. Sign in to open your campaigns.
        </p>

        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-[13px]">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@agency.co.uk"
              className="h-10 bg-surface"
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <p className="text-[12px] text-danger">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-[13px]">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              className="h-10 bg-surface"
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p className="text-[12px] text-danger">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          {serverError && (
            <p className="text-[13px] text-danger">{serverError}</p>
          )}

          <Button
            type="submit"
            className="h-10 w-full"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <p className="mt-8 text-[13px] text-ink-muted">
          New to FrameKey?{" "}
          <Link
            to="/register"
            className="font-medium text-ink underline underline-offset-4"
          >
            Create account
          </Link>
        </p>
      </div>
    </main>
  );
}
```

(The Google button and the "interface prototype" footnote are gone per the spec. If the `text-danger` token doesn't exist as a Tailwind class, use `text-[var(--fk-danger)]` — check `globals.css` first: `--color-danger` is mapped, so `text-danger` should work.)

- [ ] **Step 3: Create the register page**

`apps/frontend/src/routes/register.tsx`:

```tsx
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/framekey/logo";
import { authErrorMessage } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";

const schema = z.object({
  name: z.string().optional(),
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
});

type Values = z.infer<typeof schema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema) });

  async function onSubmit(values: Values) {
    setServerError(null);
    const { error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: values.name ? { full_name: values.name } : undefined,
      },
    });
    if (error) {
      setServerError(authErrorMessage(error));
      return;
    }
    // Email confirmation is disabled, so signUp leaves the user signed in.
    navigate("/projects");
  }

  return (
    <main className="flex min-h-svh flex-1 items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" className="focus-visible:outline-none">
          <Logo className="mb-8" />
        </Link>

        <h1 className="fk-page-title text-[30px]">Create your account</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">
          One account for photos, copy, social assets and brochures.
        </p>

        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="name" className="text-[13px]">
              Name <span className="text-ink-muted">(optional)</span>
            </Label>
            <Input
              id="name"
              autoComplete="name"
              placeholder="Alex Marlow"
              className="h-10 bg-surface"
              {...form.register("name")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-[13px]">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@agency.co.uk"
              className="h-10 bg-surface"
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <p className="text-[12px] text-danger">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-[13px]">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              className="h-10 bg-surface"
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p className="text-[12px] text-danger">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          {serverError && (
            <p className="text-[13px] text-danger">{serverError}</p>
          )}

          <Button
            type="submit"
            className="h-10 w-full"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? "Creating account…" : "Create account"}
          </Button>
        </form>

        <p className="mt-8 text-[13px] text-ink-muted">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-ink underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Verify the build**

Run: `npm run build -w frontend`
Expected: clean build. (`/register` is not routed yet — Task 6.)

- [ ] **Step 5: Commit**

```bash
git add apps/frontend/src/routes/login.tsx apps/frontend/src/routes/register.tsx apps/frontend/src/lib/auth-errors.ts
git commit apps/frontend/src/routes/login.tsx apps/frontend/src/routes/register.tsx apps/frontend/src/lib/auth-errors.ts -m "feat(frontend): real Supabase login and registration pages"
```

---

### Task 6: Router guards + sidebar sign-out

**Files:**
- Modify: `apps/frontend/src/main.tsx`
- Modify: `apps/frontend/src/components/framekey/app-sidebar.tsx`

**Interfaces:**
- Consumes: `AuthProvider`, `useAuth` (Task 4); `RegisterPage` (Task 5); `HomePage` arrives in Task 7 — main.tsx here still routes `/` to `Navigate to="/projects"`; Task 7 swaps it.
- Produces: `RequireAuth` and `GuestOnly` wrapper components (local to `main.tsx`).

- [ ] **Step 1: Add guards and the register route**

Rewrite `apps/frontend/src/main.tsx` as:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/lib/auth";
import AppLayout from "@/routes/app-layout";
import BrandKitPage from "@/routes/brand-kit";
import ExportsPage from "@/routes/exports";
import KitchenSinkPage from "@/routes/kitchen-sink";
import LoginPage from "@/routes/login";
import ProjectBrochurePage from "@/routes/project-brochure";
import ProjectCopyPage from "@/routes/project-copy";
import ProjectExportsPage from "@/routes/project-exports";
import ProjectOverviewPage from "@/routes/project-overview";
import ProjectPhotosPage from "@/routes/project-photos";
import ProjectSocialPage from "@/routes/project-social";
import ProjectsPage from "@/routes/projects";
import ProjectsNewPage from "@/routes/projects-new";
import RegisterPage from "@/routes/register";
import SettingsPage from "@/routes/settings";
import TemplatesPage from "@/routes/templates";
import "@/styles/globals.css";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (session) return <Navigate to="/projects" replace />;
  return children;
}

const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/projects" replace /> },
  {
    path: "/login",
    element: (
      <GuestOnly>
        <LoginPage />
      </GuestOnly>
    ),
  },
  {
    path: "/register",
    element: (
      <GuestOnly>
        <RegisterPage />
      </GuestOnly>
    ),
  },
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/projects/new", element: <ProjectsNewPage /> },
      { path: "/projects/:id", element: <ProjectOverviewPage /> },
      { path: "/projects/:id/photos", element: <ProjectPhotosPage /> },
      { path: "/projects/:id/copy", element: <ProjectCopyPage /> },
      { path: "/projects/:id/social", element: <ProjectSocialPage /> },
      { path: "/projects/:id/brochure", element: <ProjectBrochurePage /> },
      { path: "/projects/:id/exports", element: <ProjectExportsPage /> },
      { path: "/templates", element: <TemplatesPage /> },
      { path: "/exports", element: <ExportsPage /> },
      { path: "/brand-kit", element: <BrandKitPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "/kitchen-sink", element: <KitchenSinkPage /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
      <Toaster position="bottom-right" />
    </AuthProvider>
  </StrictMode>,
);
```

- [ ] **Step 2: Sidebar user block with sign-out**

In `apps/frontend/src/components/framekey/app-sidebar.tsx`:

Add imports:

```tsx
import { LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
```

(add `LogOut` to the existing `lucide-react` import list.)

Replace the footer block

```tsx
      <div className="border-t border-hairline p-3">
        <p className="text-[11px] leading-relaxed text-ink-muted">
          Prototype — generation is simulated and no data leaves this browser.
        </p>
      </div>
```

with:

```tsx
      <SidebarUser />
```

and add at the bottom of the file:

```tsx
export function SidebarUser() {
  const { session } = useAuth();
  const email = session?.user.email;

  return (
    <div className="flex items-center justify-between gap-2 border-t border-hairline p-3">
      <p className="min-w-0 truncate text-[12px] text-ink-muted" title={email}>
        {email}
      </p>
      <button
        type="button"
        onClick={() => void supabase.auth.signOut()}
        className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] text-ink-muted transition-colors hover:bg-sunken/60 hover:text-ink"
        aria-label="Sign out"
      >
        <LogOut className="size-3.5" aria-hidden />
        Sign out
      </button>
    </div>
  );
}
```

After `signOut`, `onAuthStateChange` clears the session and `RequireAuth` redirects to `/login` — no manual navigation needed.

- [ ] **Step 3: Verify the build**

Run: `npm run build -w frontend`
Expected: clean build.

- [ ] **Step 4: Manual smoke test**

Run `npm run dev` (root). In the browser:
- `/projects` while signed out → lands on `/login`.
- Register a fresh account at `/register` → lands on `/projects`, data loads (backend accepts the token).
- Sidebar shows the email; Sign out → back to `/login`.
- `/login` while signed in → bounces to `/projects`.

- [ ] **Step 5: Commit**

```bash
git add apps/frontend/src/main.tsx apps/frontend/src/components/framekey/app-sidebar.tsx
git commit apps/frontend/src/main.tsx apps/frontend/src/components/framekey/app-sidebar.tsx -m "feat(frontend): auth-gated routes and sidebar sign-out"
```

---

### Task 7: Landing page

**Files:**
- Create: `apps/frontend/src/routes/home.tsx`
- Modify: `apps/frontend/src/main.tsx` (route `/` to the landing)

**Interfaces:**
- Consumes: `useAuth` (Task 4).
- Produces: `HomePage` (default export) at `/`; signed-in visitors see "Open app" instead of Sign in / Get started (no redirect).

- [ ] **Step 1: Create the landing page**

`apps/frontend/src/routes/home.tsx`:

```tsx
import { Link } from "react-router";
import { BookOpen, Camera, PenLine, Share2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/framekey/logo";
import { useAuth } from "@/lib/auth";

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Camera,
    title: "Photos",
    text: "Upload the listing photos — FrameKey enhances and orders them into a coherent set.",
  },
  {
    icon: PenLine,
    title: "Copy",
    text: "Listing descriptions, headlines and key features written from the property details.",
  },
  {
    icon: Share2,
    title: "Social",
    text: "Ready-to-post assets for every channel, sized and captioned.",
  },
  {
    icon: BookOpen,
    title: "Brochure",
    text: "A print-ready brochure assembled from the same photos and copy.",
  },
];

export default function HomePage() {
  const { session, loading } = useAuth();

  return (
    <main className="min-h-svh">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          {!loading && session ? (
            <Button asChild className="h-9">
              <Link to="/projects">Open app</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" className="h-9">
                <Link to="/login">Sign in</Link>
              </Button>
              <Button asChild className="h-9">
                <Link to="/register">Get started</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto max-w-5xl px-6 pt-20 pb-16 lg:pt-28">
        <h1 className="fk-page-title max-w-2xl text-[40px] leading-[1.1] lg:text-[52px]">
          Turn every property into a complete marketing campaign.
        </h1>
        <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-ink-muted">
          Upload the property details and photos. FrameKey generates the
          photography, the copy, the social assets and the brochure — one
          campaign, minutes of work.
        </p>
        <div className="mt-8 flex items-center gap-3">
          <Button asChild className="h-10 px-4">
            <Link to={session ? "/projects" : "/register"}>Get started</Link>
          </Button>
          <Button asChild variant="outline" className="h-10 px-4">
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      </section>

      <section className="border-t border-hairline bg-surface">
        <div className="mx-auto grid max-w-5xl gap-8 px-6 py-16 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => (
            <div key={step.title}>
              <span className="flex size-9 items-center justify-center rounded-md bg-graphite text-lime">
                <step.icon className="size-4" aria-hidden />
              </span>
              <h2 className="mt-4 text-[15px] font-medium text-ink">
                {step.title}
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
                {step.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-hairline">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-8">
          <Logo showMark={false} />
          <p className="text-[12px] text-ink-muted">© 2026 FrameKey</p>
        </div>
      </footer>
    </main>
  );
}
```

(If `Button` doesn't support `asChild`, wrap: check `components/ui/button.tsx` — it imports `Slot` from radix-ui, so `asChild` exists. If it turns out otherwise, use `<Link>` styled via `buttonVariants()` instead.)

- [ ] **Step 2: Route `/` to the landing**

In `apps/frontend/src/main.tsx`:
- add `import HomePage from "@/routes/home";`
- replace `{ path: "/", element: <Navigate to="/projects" replace /> },` with `{ path: "/", element: <HomePage /> },`

- [ ] **Step 3: Verify the build**

Run: `npm run build -w frontend`
Expected: clean build.

- [ ] **Step 4: Manual check**

With `npm run dev`: `/` renders the landing signed out (Sign in / Get started); after signing in, revisiting `/` shows "Open app" and no redirect.

- [ ] **Step 5: Commit**

```bash
git add apps/frontend/src/routes/home.tsx apps/frontend/src/main.tsx
git commit apps/frontend/src/routes/home.tsx apps/frontend/src/main.tsx -m "feat(frontend): marketing landing page at /"
```

---

### Task 8: Final verification

**Files:** none new.

- [ ] **Step 1: Full test + build**

```bash
npm test -w backend
npm run build
```

Expected: all backend tests pass; shared, backend and frontend build cleanly.

- [ ] **Step 2: End-to-end manual pass**

With `npm run dev`:
1. `curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/api/state` → `401`.
2. Register a brand-new user → lands in `/projects`, projects list loads.
3. Reload the page → still signed in (session persisted).
4. Sign out → `/login`; deep-link `/projects/…` → bounced to `/login`.
5. Sign back in with the same credentials → works.
6. Register with the same email again → readable "already exists" error under the form.
7. Wrong password on login → "Incorrect email or password."

- [ ] **Step 3: Report**

Report results honestly, including anything skipped or failing.
