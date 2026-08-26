# Stripe Credit-Pack Billing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users buy one-time credit packs via Stripe Checkout; each project generation consumes one credit; new users get 2 free credits.

**Architecture:** A new backend `billing` module owns a `BillingAccount` collection in the existing JSON `DbState` (lazily created per Supabase `userId`). Checkout Sessions are created server-side and fulfilled at redirect time by re-fetching the session from Stripe's API, idempotently per session id. The only gated action is `POST /projects/:id/generation`, which returns 402 when the balance is zero; the frontend routes that to a new `/billing` page.

**Tech Stack:** NestJS 11, official `stripe` npm SDK (backend only, injected via DI token), vitest + supertest, React 19 + React Router 7 + Zustand frontend.

**Spec:** `docs/superpowers/specs/2026-08-26-stripe-billing-design.md`

## Global Constraints

- Secret key lives ONLY in `apps/backend/.env` (gitignored); never in committed files, never sent to the frontend. The user's test keys are already available in the session — do not paste them into any committed file.
- Packs (test mode, EUR): `starter` 5 credits €19 · `standard` 20 credits €59 · `agency` 50 credits €119.
- Signup bonus: 2 credits, granted lazily on first account read.
- All new endpoints sit behind the existing global `SupabaseAuthGuard` (automatic — it's an `APP_GUARD`).
- Follow existing patterns: controllers return full-state snapshots only where they already do; billing endpoints return their own small payloads.
- Backend tests: `npm test -w backend` (vitest). Frontend has no test runner; verify with `npm run build -w frontend`.
- Commit after each task; commit messages end with `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.

---

### Task 1: Stripe SDK + product setup script + env wiring

**Files:**
- Modify: `apps/backend/package.json` (add `stripe` dependency)
- Create: `apps/backend/scripts/stripe-setup.mjs`
- Modify: `apps/backend/.env.example`
- Modify: `apps/backend/.env` (NOT committed — add real key + generated price IDs)
- Modify: `apps/frontend/.env.local` (NOT committed — publishable key, unused today)

**Interfaces:**
- Produces: env vars `STRIPE_SECRET_KEY`, `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_STANDARD`, `STRIPE_PRICE_AGENCY`, optional `FRONTEND_URL` (default `http://localhost:5173`).

- [ ] **Step 1: Install the SDK**

Run: `npm install stripe -w backend`

- [ ] **Step 2: Write the idempotent setup script**

`apps/backend/scripts/stripe-setup.mjs`:

```js
// One-time (re-runnable) setup: creates the three credit-pack products and
// EUR prices in the Stripe account, keyed by price lookup_key so re-runs
// find the existing price instead of duplicating it.
import "dotenv/config";
import Stripe from "stripe";

const PACKS = [
  { key: "starter", name: "Starter — 5 credits", credits: 5, amount: 1900 },
  { key: "standard", name: "Standard — 20 credits", credits: 20, amount: 5900 },
  { key: "agency", name: "Agency — 50 credits", credits: 50, amount: 11900 },
];

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

for (const pack of PACKS) {
  const lookupKey = `framekey_${pack.key}`;
  const existing = await stripe.prices.list({
    lookup_keys: [lookupKey],
    limit: 1,
  });
  let price = existing.data[0];
  if (!price) {
    const product = await stripe.products.create({
      name: pack.name,
      metadata: { packKey: pack.key, credits: String(pack.credits) },
    });
    price = await stripe.prices.create({
      product: product.id,
      currency: "eur",
      unit_amount: pack.amount,
      lookup_key: lookupKey,
    });
  }
  console.log(`STRIPE_PRICE_${pack.key.toUpperCase()}=${price.id}`);
}
```

- [ ] **Step 3: Run it and record the price IDs**

Run: `cd apps/backend && node scripts/stripe-setup.mjs` (requires `STRIPE_SECRET_KEY` already in `apps/backend/.env`).
Expected: three `STRIPE_PRICE_*=price_...` lines. Append them to `apps/backend/.env`. Run it a second time and confirm the SAME ids print (idempotency).

- [ ] **Step 4: Update `.env.example`**

Append to `apps/backend/.env.example`:

```
STRIPE_SECRET_KEY=
STRIPE_PRICE_STARTER=
STRIPE_PRICE_STANDARD=
STRIPE_PRICE_AGENCY=
FRONTEND_URL=http://localhost:5173
```

Append `VITE_STRIPE_PUBLISHABLE_KEY=` to `apps/frontend/.env.example`, and the real value to `apps/frontend/.env.local`.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/package.json package-lock.json apps/backend/scripts/stripe-setup.mjs apps/backend/.env.example apps/frontend/.env.example
git commit -m "feat(backend): stripe SDK and credit-pack product setup script"
```

Verify with `git show --stat` that no `.env`/`.env.local` file was committed.

---

### Task 2: `accounts` collection in DbState

**Files:**
- Modify: `apps/backend/src/shared/types.ts` (add `BillingAccount`)
- Modify: `apps/backend/src/db/db.service.ts` (`DbState.accounts`, seed default, load migration)
- Test: `apps/backend/src/db/db.service.spec.ts`

**Interfaces:**
- Produces:

```ts
export interface BillingAccount {
  userId: string;
  credits: number;
  fulfilledSessionIds: string[];
}
```

and `DbState` gains `accounts: BillingAccount[]`. Loading a `db.json` written before this change yields `accounts: []`.

- [ ] **Step 1: Write the failing test** (append to `db.service.spec.ts`, following its existing tmp-dir pattern)

```ts
it("defaults accounts to [] when loading a pre-billing db.json", async () => {
  const dir = mkdtempSync(join(tmpdir(), "framekey-db-accounts-"));
  const db1 = new DbService(dir);
  await db1.init();
  // Simulate an old snapshot: strip the accounts key and rewrite the file.
  const { accounts: _accounts, ...old } = db1.state;
  await writeFile(join(dir, "db.json"), JSON.stringify(old), "utf8");

  const db2 = new DbService(dir);
  await db2.init();
  expect(db2.state.accounts).toEqual([]);
  rmSync(dir, { recursive: true, force: true });
});
```

(Import `writeFile` from `node:fs/promises` if the spec doesn't already.)

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -w backend -- db.service`
Expected: FAIL — `accounts` does not exist on `DbState` (type error) / undefined.

- [ ] **Step 3: Implement**

In `types.ts` add the `BillingAccount` interface above. In `db.service.ts`:
- `DbState` gains `accounts: BillingAccount[];`
- In `init()`, replace `this.current = JSON.parse(raw) as DbState;` with:

```ts
const parsed = JSON.parse(raw) as DbState;
this.current = { accounts: [], ...parsed };
```

- In `seed()`, add `accounts: []` to the returned object.

- [ ] **Step 4: Run the full backend suite**

Run: `npm test -w backend`
Expected: PASS (nothing else touches `accounts` yet).

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/shared/types.ts apps/backend/src/db/db.service.ts apps/backend/src/db/db.service.spec.ts
git commit -m "feat(backend): billing accounts collection in db state"
```

---

### Task 3: Billing service (packs, Stripe DI token, account logic)

**Files:**
- Create: `apps/backend/src/billing/packs.ts`
- Create: `apps/backend/src/billing/stripe.client.ts`
- Create: `apps/backend/src/billing/billing.service.ts`
- Create: `apps/backend/src/billing/billing.module.ts`
- Test: `apps/backend/src/billing/billing.service.spec.ts`

**Interfaces:**
- Consumes: `DbService` (`state`, `mutate`), `BillingAccount` from `../shared` (re-export it from `shared/index.ts` via `types.ts` — it's already in `types.ts` so nothing extra needed).
- Produces:

```ts
// packs.ts
export interface CreditPack { key: PackKey; name: string; credits: number; priceEur: number; }
export type PackKey = "starter" | "standard" | "agency";
export const CREDIT_PACKS: CreditPack[];
export function priceIdFor(key: PackKey): string | undefined; // reads env

// stripe.client.ts
export const STRIPE_CLIENT: unique symbol token;
export interface StripeCheckout {
  checkout: { sessions: {
    create(params: Stripe.Checkout.SessionCreateParams): Promise<Stripe.Checkout.Session>;
    retrieve(id: string): Promise<Stripe.Checkout.Session>;
  }};
}
export function stripeFromEnv(): StripeCheckout | null; // null when key missing

// billing.service.ts
class BillingService {
  getAccount(userId: string): BillingAccount;            // lazy-create, 2 credits
  createCheckout(userId: string, packKey: string): Promise<{ url: string }>;
  confirm(userId: string, sessionId: string): Promise<BillingAccount>;
  consumeCredit(userId: string): void;                   // throws 402 HttpException
}
export const SIGNUP_BONUS = 2;
```

- [ ] **Step 1: Write `packs.ts`**

```ts
export type PackKey = "starter" | "standard" | "agency";

export interface CreditPack {
  key: PackKey;
  name: string;
  credits: number;
  priceEur: number;
}

/** Mirrors the products created by scripts/stripe-setup.mjs. */
export const CREDIT_PACKS: CreditPack[] = [
  { key: "starter", name: "Starter", credits: 5, priceEur: 19 },
  { key: "standard", name: "Standard", credits: 20, priceEur: 59 },
  { key: "agency", name: "Agency", credits: 50, priceEur: 119 },
];

export function packByKey(key: string): CreditPack | undefined {
  return CREDIT_PACKS.find((p) => p.key === key);
}

export function priceIdFor(key: PackKey): string | undefined {
  return process.env[`STRIPE_PRICE_${key.toUpperCase()}`];
}
```

- [ ] **Step 2: Write `stripe.client.ts`**

```ts
import Stripe from "stripe";

/**
 * The narrow slice of Stripe the app uses, behind a DI token so tests can
 * substitute a fake without touching the network.
 */
export interface StripeCheckout {
  checkout: {
    sessions: {
      create(
        params: Stripe.Checkout.SessionCreateParams,
      ): Promise<Stripe.Checkout.Session>;
      retrieve(id: string): Promise<Stripe.Checkout.Session>;
    };
  };
}

export const STRIPE_CLIENT = Symbol("STRIPE_CLIENT");

/** Null when unconfigured: billing endpoints answer 503, the rest of the app runs. */
export function stripeFromEnv(): StripeCheckout | null {
  const key = process.env.STRIPE_SECRET_KEY;
  return key ? new Stripe(key) : null;
}
```

- [ ] **Step 3: Write the failing service tests**

`billing.service.spec.ts` — use a `DbService` on a tmp dir (same pattern as `db.service.spec.ts`) and this fake:

```ts
function fakeStripe(overrides: Partial<Stripe.Checkout.Session> = {}) {
  const created: Stripe.Checkout.SessionCreateParams[] = [];
  const session = {
    id: "cs_test_1",
    url: "https://checkout.stripe.test/cs_test_1",
    payment_status: "paid",
    metadata: { userId: "user-1", packKey: "starter", credits: "5" },
    ...overrides,
  } as unknown as Stripe.Checkout.Session;
  return {
    created,
    client: {
      checkout: {
        sessions: {
          create: async (params) => {
            created.push(params);
            return session;
          },
          retrieve: async () => session,
        },
      },
    } satisfies StripeCheckout,
  };
}
```

Tests (construct `new BillingService(db, fake.client)` directly):

```ts
it("lazily creates an account with the signup bonus", () => {
  expect(service.getAccount("user-1").credits).toBe(2);
  expect(db.state.accounts).toHaveLength(1);
});

it("creates a checkout session for the pack's price with metadata", async () => {
  process.env.STRIPE_PRICE_STARTER = "price_starter_test";
  const { url } = await service.createCheckout("user-1", "starter");
  expect(url).toBe("https://checkout.stripe.test/cs_test_1");
  const params = fake.created[0];
  expect(params.line_items).toEqual([{ price: "price_starter_test", quantity: 1 }]);
  expect(params.metadata).toMatchObject({ userId: "user-1", packKey: "starter", credits: "5" });
  expect(params.mode).toBe("payment");
});

it("rejects an unknown pack", async () => {
  await expect(service.createCheckout("user-1", "mega")).rejects.toMatchObject({ status: 400 });
});

it("confirm grants credits exactly once per session", async () => {
  expect((await service.confirm("user-1", "cs_test_1")).credits).toBe(7);
  expect((await service.confirm("user-1", "cs_test_1")).credits).toBe(7);
});

it("confirm rejects an unpaid session", async () => {
  // fake with payment_status: "unpaid"
  await expect(service.confirm("user-1", "cs_test_1")).rejects.toMatchObject({ status: 400 });
});

it("confirm rejects another user's session", async () => {
  await expect(service.confirm("user-2", "cs_test_1")).rejects.toMatchObject({ status: 403 });
});

it("consumeCredit decrements and 402s at zero", () => {
  service.consumeCredit("user-1");
  service.consumeCredit("user-1");
  expect(() => service.consumeCredit("user-1")).toThrowError(
    expect.objectContaining({ status: 402 }),
  );
  expect(service.getAccount("user-1").credits).toBe(0);
});
```

- [ ] **Step 4: Run to verify they fail**

Run: `npm test -w backend -- billing`
Expected: FAIL — `BillingService` doesn't exist.

- [ ] **Step 5: Implement `billing.service.ts`**

```ts
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  Optional,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { BillingAccount } from "../shared";
import { DbService } from "../db/db.service";
import { CREDIT_PACKS, packByKey, priceIdFor } from "./packs";
import { STRIPE_CLIENT } from "./stripe.client";
import type { StripeCheckout } from "./stripe.client";

export const SIGNUP_BONUS = 2;

@Injectable()
export class BillingService {
  constructor(
    private readonly db: DbService,
    @Optional() @Inject(STRIPE_CLIENT) private readonly stripe: StripeCheckout | null,
  ) {}

  getAccount(userId: string): BillingAccount {
    const existing = this.db.state.accounts.find((a) => a.userId === userId);
    if (existing) return existing;
    const account: BillingAccount = {
      userId,
      credits: SIGNUP_BONUS,
      fulfilledSessionIds: [],
    };
    this.db.mutate((s) => ({ ...s, accounts: [...s.accounts, account] }));
    return account;
  }

  packs() {
    return CREDIT_PACKS;
  }

  async createCheckout(userId: string, packKey: string): Promise<{ url: string }> {
    const stripe = this.requireStripe();
    const pack = packByKey(packKey);
    if (!pack) throw new BadRequestException(`Unknown pack ${packKey}`);
    const price = priceIdFor(pack.key);
    if (!price) throw new ServiceUnavailableException("Billing is not configured");
    const origin = process.env.FRONTEND_URL ?? "http://localhost:5173";
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price, quantity: 1 }],
      metadata: { userId, packKey: pack.key, credits: String(pack.credits) },
      success_url: `${origin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/billing`,
    });
    if (!session.url) throw new ServiceUnavailableException("Stripe returned no checkout URL");
    return { url: session.url };
  }

  /** Idempotent: a session grants its credits at most once, ever. */
  async confirm(userId: string, sessionId: string): Promise<BillingAccount> {
    const stripe = this.requireStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.userId !== userId) {
      throw new ForbiddenException("This purchase belongs to a different account");
    }
    if (session.payment_status !== "paid") {
      throw new BadRequestException("Payment has not completed");
    }
    const credits = Number(session.metadata?.credits);
    if (!Number.isFinite(credits) || credits <= 0) {
      throw new BadRequestException("Session carries no credit amount");
    }
    const account = this.getAccount(userId);
    if (account.fulfilledSessionIds.includes(sessionId)) return account;
    const next = this.db.mutate((s) => ({
      ...s,
      accounts: s.accounts.map((a) =>
        a.userId === userId
          ? {
              ...a,
              credits: a.credits + credits,
              fulfilledSessionIds: [...a.fulfilledSessionIds, sessionId],
            }
          : a,
      ),
    }));
    return next.accounts.find((a) => a.userId === userId)!;
  }

  consumeCredit(userId: string): void {
    const account = this.getAccount(userId);
    if (account.credits < 1) {
      throw new HttpException(
        { code: "NO_CREDITS", message: "You're out of credits — buy a pack to keep generating." },
        402,
      );
    }
    this.db.mutate((s) => ({
      ...s,
      accounts: s.accounts.map((a) =>
        a.userId === userId ? { ...a, credits: a.credits - 1 } : a,
      ),
    }));
  }

  private requireStripe(): StripeCheckout {
    if (!this.stripe) throw new ServiceUnavailableException("Billing is not configured");
    return this.stripe;
  }
}
```

`billing.module.ts`:

```ts
import { Module } from "@nestjs/common";
import { DbModule } from "../db/db.module";
import { BillingService } from "./billing.service";
import { STRIPE_CLIENT, stripeFromEnv } from "./stripe.client";

@Module({
  imports: [DbModule],
  providers: [
    BillingService,
    { provide: STRIPE_CLIENT, useFactory: stripeFromEnv },
  ],
  exports: [BillingService],
})
export class BillingModule {}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test -w backend -- billing`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/backend/src/billing
git commit -m "feat(backend): billing service — credit packs, checkout, idempotent fulfillment"
```

---

### Task 4: Billing controller + `@CurrentUser()` decorator

**Files:**
- Create: `apps/backend/src/auth/current-user.decorator.ts`
- Create: `apps/backend/src/billing/billing.controller.ts`
- Modify: `apps/backend/src/billing/billing.module.ts` (register controller)
- Modify: `apps/backend/src/app.module.ts` (import `BillingModule`)
- Test: `apps/backend/src/billing/billing.e2e.spec.ts`

**Interfaces:**
- Produces HTTP API:
  - `GET /api/billing` → `{ credits: number, packs: CreditPack[] }`
  - `POST /api/billing/checkout` body `{ pack: string }` → `{ url: string }`
  - `POST /api/billing/confirm` body `{ sessionId: string }` → `{ credits: number }`

- [ ] **Step 1: Write the decorator**

```ts
import { createParamDecorator } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { AuthUser } from "./auth.options";

/** The user the SupabaseAuthGuard attached to the request. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser =>
    context.switchToHttp().getRequest<{ user: AuthUser }>().user,
);
```

- [ ] **Step 2: Write the failing e2e test**

`billing.e2e.spec.ts`, cloned from the `auth.e2e.spec.ts` scaffold (same JWT + tmp-dir setup), additionally overriding `STRIPE_CLIENT` with the Task 3 fake:

```ts
it("rejects unauthenticated billing reads", async () => {
  await request(app.getHttpServer()).get("/api/billing").expect(401);
});

it("returns balance and packs for a fresh user", async () => {
  const res = await request(app.getHttpServer())
    .get("/api/billing")
    .set("Authorization", `Bearer ${token}`)
    .expect(200);
  expect(res.body.credits).toBe(2);
  expect(res.body.packs.map((p) => p.key)).toEqual(["starter", "standard", "agency"]);
});

it("creates a checkout and confirms it", async () => {
  process.env.STRIPE_PRICE_STARTER = "price_starter_test";
  const checkout = await request(app.getHttpServer())
    .post("/api/billing/checkout")
    .set("Authorization", `Bearer ${token}`)
    .send({ pack: "starter" })
    .expect(201);
  expect(checkout.body.url).toContain("checkout.stripe.test");

  const confirm = await request(app.getHttpServer())
    .post("/api/billing/confirm")
    .set("Authorization", `Bearer ${token}`)
    .send({ sessionId: "cs_test_1" })
    .expect(201);
  expect(confirm.body.credits).toBe(7);
});
```

(The e2e token's subject is `user-1`, matching the fake session's metadata.)

- [ ] **Step 3: Run to verify it fails**

Run: `npm test -w backend -- billing.e2e`
Expected: FAIL — 404 on `/api/billing`.

- [ ] **Step 4: Implement the controller and wire modules**

`billing.controller.ts`:

```ts
import { Body, Controller, Get, Post } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.options";
import { BillingService } from "./billing.service";

@Controller("billing")
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser) {
    return {
      credits: this.billing.getAccount(user.userId).credits,
      packs: this.billing.packs(),
    };
  }

  @Post("checkout")
  checkout(@CurrentUser() user: AuthUser, @Body() body: { pack: string }) {
    return this.billing.createCheckout(user.userId, body.pack);
  }

  @Post("confirm")
  async confirm(@CurrentUser() user: AuthUser, @Body() body: { sessionId: string }) {
    const account = await this.billing.confirm(user.userId, body.sessionId);
    return { credits: account.credits };
  }
}
```

Add `controllers: [BillingController]` to `BillingModule`; add `BillingModule` to `AppModule` imports.

- [ ] **Step 5: Run the full backend suite**

Run: `npm test -w backend`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/auth/current-user.decorator.ts apps/backend/src/billing apps/backend/src/app.module.ts
git commit -m "feat(backend): billing endpoints behind supabase auth"
```

---

### Task 5: Gate generation on credits

**Files:**
- Modify: `apps/backend/src/generation/generation.controller.ts`
- Modify: `apps/backend/src/generation/generation.module.ts` (import `BillingModule`)
- Test: `apps/backend/src/generation/generation.credits.e2e.spec.ts`

**Interfaces:**
- Consumes: `BillingService.consumeCredit(userId)`, `CurrentUser`.
- Produces: `POST /api/projects/:id/generation` → 402 `{ code: "NO_CREDITS", ... }` at zero balance; still 404 for unknown projects; response body unchanged (`{ state }`) on success.

- [ ] **Step 1: Write the failing e2e test** (same scaffold as Task 4; seed data ships a project — read its id from `GET /api/state` first)

```ts
it("consumes one credit per generation and 402s at zero", async () => {
  const state = await request(app.getHttpServer())
    .get("/api/state")
    .set("Authorization", `Bearer ${token}`)
    .expect(200);
  const projectId = state.body.projects[0].id;

  const start = () =>
    request(app.getHttpServer())
      .post(`/api/projects/${projectId}/generation`)
      .set("Authorization", `Bearer ${token}`);

  await start().expect(201); // credit 2 → 1
  await start().expect(201); // credit 1 → 0
  const blocked = await start().expect(402);
  expect(blocked.body.code).toBe("NO_CREDITS");

  const billing = await request(app.getHttpServer())
    .get("/api/billing")
    .set("Authorization", `Bearer ${token}`)
    .expect(200);
  expect(billing.body.credits).toBe(0);
});

it("does not burn a credit on an unknown project", async () => {
  await request(app.getHttpServer())
    .post("/api/projects/nope/generation")
    .set("Authorization", `Bearer ${token}`)
    .expect(404);
  const billing = await request(app.getHttpServer())
    .get("/api/billing")
    .set("Authorization", `Bearer ${token}`)
    .expect(200);
  expect(billing.body.credits).toBe(2);
});
```

(Use a distinct JWT subject per test, or fresh app per test, so balances don't interfere — simplest is two tokens, `user-gen-1` and `user-gen-2`.)

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -w backend -- generation.credits`
Expected: FAIL — second/third starts succeed with 201, no 402.

- [ ] **Step 3: Implement the gate**

`generation.controller.ts` becomes:

```ts
import { Controller, NotFoundException, Param, Post } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.options";
import { BillingService } from "../billing/billing.service";
import { DbService } from "../db/db.service";
import { GenerationService } from "./generation.service";

@Controller("projects/:id/generation")
export class GenerationController {
  constructor(
    private readonly generation: GenerationService,
    private readonly billing: BillingService,
    private readonly db: DbService,
  ) {}

  @Post()
  start(@CurrentUser() user: AuthUser, @Param("id") projectId: string) {
    // 404 before 402 so a bad id never burns a credit.
    if (!this.db.state.projects.some((p) => p.id === projectId)) {
      throw new NotFoundException(`No project ${projectId}`);
    }
    this.billing.consumeCredit(user.userId);
    return { state: this.generation.start(projectId) };
  }
}
```

Add `BillingModule` (and `DbModule` if not already) to `GenerationModule` imports.

- [ ] **Step 4: Run the full backend suite**

Run: `npm test -w backend`
Expected: PASS, including the pre-existing auth e2e suite. If an existing test starts generation and now trips the gate, give that test's token enough credits by buying nothing — the 2-credit bonus covers single starts; fix only if a test starts >2 generations for one subject.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/generation
git commit -m "feat(backend): generation consumes a credit, 402 when out"
```

---

### Task 6: Frontend plumbing — typed API errors, billing client, sidebar entry

**Files:**
- Modify: `apps/frontend/src/lib/api.ts` (`ApiError` with `status`/`code`)
- Create: `apps/frontend/src/lib/billing.ts`
- Modify: `apps/frontend/src/components/framekey/app-sidebar.tsx` (nav item + credit badge)
- Modify: `apps/frontend/src/lib/store/index.ts` (402 handling in `startGeneration`)

**Interfaces:**
- Produces:

```ts
// api.ts
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string);
}

// billing.ts
export interface CreditPack { key: string; name: string; credits: number; priceEur: number; }
export interface BillingOverview { credits: number; packs: CreditPack[]; }
export function fetchBilling(): Promise<BillingOverview>;        // GET /billing
export function startCheckout(pack: string): Promise<{ url: string }>;
export function confirmCheckout(sessionId: string): Promise<{ credits: number }>;
```

- [ ] **Step 1: Add `ApiError` to `api.ts`**

Above `parse`:

```ts
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}
```

In `parse`'s `!res.ok` branch, capture `body?.code` and end with `throw new ApiError(message, res.status, code)` instead of `throw new Error(message)`. Keep the 401 branch as-is.

- [ ] **Step 2: Create `lib/billing.ts`**

```ts
import { apiGet, apiSend } from "./api";

export interface CreditPack {
  key: string;
  name: string;
  credits: number;
  priceEur: number;
}

export interface BillingOverview {
  credits: number;
  packs: CreditPack[];
}

export function fetchBilling(): Promise<BillingOverview> {
  return apiGet<BillingOverview>("/billing");
}

export function startCheckout(pack: string): Promise<{ url: string }> {
  return apiSend<{ url: string }>("POST", "/billing/checkout", { pack });
}

export function confirmCheckout(sessionId: string): Promise<{ credits: number }> {
  return apiSend<{ credits: number }>("POST", "/billing/confirm", { sessionId });
}
```

- [ ] **Step 3: Sidebar nav item + badge**

In `app-sidebar.tsx`: add `CreditCard` to the lucide imports; add `{ href: "/billing", label: "Billing", icon: CreditCard }` to the nav items before Settings. Add a small `CreditsBadge` component in the same file that fetches on mount and on route change:

```tsx
function CreditsBadge() {
  const location = useLocation();
  const [credits, setCredits] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    fetchBilling()
      .then((b) => live && setCredits(b.credits))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [location.pathname]);
  if (credits === null) return null;
  return (
    <span className="ml-auto rounded-full bg-sunken px-2 py-0.5 text-[11px] text-ink-muted">
      {credits}
    </span>
  );
}
```

Render it inside the Billing nav link only (match the row layout the file already uses; reuse its class conventions).

- [ ] **Step 4: 402 handling in the store**

In `store/index.ts` `startGeneration`:

```ts
startGeneration(projectId) {
  apiSend<{ state: Snapshot }>("POST", `/projects/${projectId}/generation`)
    .then(({ state }) => apply(state))
    .catch((error: Error) => {
      if (error instanceof ApiError && error.code === "NO_CREDITS") {
        toast.error(error.message);
        window.location.assign("/billing");
        return;
      }
      toast.error(error.message);
    });
},
```

(Import `ApiError` from `@/lib/api`.)

- [ ] **Step 5: Verify by building**

Run: `npm run build -w frontend`
Expected: clean build, no type errors.

- [ ] **Step 6: Commit**

```bash
git add apps/frontend/src/lib/api.ts apps/frontend/src/lib/billing.ts apps/frontend/src/components/framekey/app-sidebar.tsx apps/frontend/src/lib/store/index.ts
git commit -m "feat(frontend): billing client, credit badge, out-of-credits handling"
```

---

### Task 7: Billing pages

**Files:**
- Create: `apps/frontend/src/routes/billing.tsx`
- Create: `apps/frontend/src/routes/billing-success.tsx`
- Modify: `apps/frontend/src/main.tsx` (register both under the authed layout)

**Interfaces:**
- Consumes: `fetchBilling`, `startCheckout`, `confirmCheckout` from `@/lib/billing`.
- Produces routes `/billing` and `/billing/success`.

- [ ] **Step 1: Build `/billing`**

`billing.tsx` — follow the visual conventions of a simple existing page (`settings.tsx`): page header, then balance line ("You have N credits — each generation uses one."), then three pack cards from `overview.packs` showing name, credits, `€{priceEur}`, and a Buy button:

```tsx
const [buying, setBuying] = useState<string | null>(null);

async function buy(pack: string) {
  setBuying(pack);
  try {
    const { url } = await startCheckout(pack);
    window.location.assign(url);
  } catch (error) {
    toast.error((error as Error).message);
    setBuying(null);
  }
}
```

Load the overview with a `useEffect` + `fetchBilling()` on mount; render a muted "Loading…" until it arrives. If the query string contains `reason=no-credits` is NOT needed — the toast already explained; keep the page stateless.

- [ ] **Step 2: Build `/billing/success`**

`billing-success.tsx`:

```tsx
export default function BillingSuccessPage() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const [state, setState] = useState<
    { kind: "working" } | { kind: "done"; credits: number } | { kind: "error"; message: string }
  >({ kind: "working" });

  useEffect(() => {
    if (!sessionId) {
      setState({ kind: "error", message: "Missing checkout session" });
      return;
    }
    confirmCheckout(sessionId)
      .then(({ credits }) => setState({ kind: "done", credits }))
      .catch((error: Error) => setState({ kind: "error", message: error.message }));
  }, [sessionId]);
  // done → "Payment received — you now have N credits." + Link to /projects
  // error → message + Link to /billing
}
```

Confirm is idempotent server-side, so refreshing this page is harmless.

- [ ] **Step 3: Register routes**

In `main.tsx`, inside the authed layout children next to `/settings`:

```tsx
{ path: "/billing", element: <BillingPage /> },
{ path: "/billing/success", element: <BillingSuccessPage /> },
```

- [ ] **Step 4: Verify by building**

Run: `npm run build -w frontend`
Expected: clean build.

- [ ] **Step 5: Commit**

```bash
git add apps/frontend/src/routes/billing.tsx apps/frontend/src/routes/billing-success.tsx apps/frontend/src/main.tsx
git commit -m "feat(frontend): billing page with credit packs and checkout success"
```

---

### Task 8: End-to-end acceptance (manual, real test mode)

**Files:** none (verification only)

- [ ] **Step 1:** `npm run dev` at the repo root; sign in at `http://localhost:5173`.
- [ ] **Step 2:** Sidebar shows Billing with the free-credit badge (2 for a fresh user).
- [ ] **Step 3:** Start generations until credits hit 0; the next start toasts and lands on `/billing`.
- [ ] **Step 4:** Buy Starter with card `4242 4242 4242 4242` (any future expiry, any CVC); land on `/billing/success`; balance reads 5. Refresh the success page; balance still 5 (idempotency).
- [ ] **Step 5:** Start a generation; it runs; badge drops to 4.
- [ ] **Step 6:** `npm test -w backend` one final time; then use superpowers:verification-before-completion before reporting done.
