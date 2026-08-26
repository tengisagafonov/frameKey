# Stripe Credit-Pack Billing — Design

**Date:** 2026-08-26
**Status:** Approved (chat), pending implementation

## Purpose

FrameKey generations burn real AI spend (OpenRouter, FAL). Users buy
one-time **credit packs** via Stripe Checkout; each project generation
consumes one credit. New users get 2 free credits so they can try the
product before paying.

## Decisions (made with the user)

- **Model:** one-time credit packs, not subscriptions, not pay-per-run.
- **Free tier:** 2 credits granted lazily on a user's first billing touch.
- **Packs (EUR, test mode):** Starter 5 — €19 · Standard 20 — €59 ·
  Agency 50 — €119.
- **Fulfillment:** redirect-time verification against Stripe's API
  (no webhooks yet). Fulfillment is idempotent per Checkout Session, so
  a `checkout.session.completed` webhook can be added later without
  schema change.

## Stripe account setup (one-time)

Create three test-mode Products, each with one EUR Price, via the API.
Record the price IDs in `apps/backend/.env`:

```
STRIPE_SECRET_KEY=sk_test_…
STRIPE_PRICE_STARTER=price_…
STRIPE_PRICE_STANDARD=price_…
STRIPE_PRICE_AGENCY=price_…
```

`apps/backend/.env.example` gains the same keys with empty values.
The publishable key is stored in `apps/frontend/.env.local` as
`VITE_STRIPE_PUBLISHABLE_KEY` for future Stripe.js use; nothing reads
it today (hosted Checkout only needs the session URL). `.gitignore`
already excludes `.env*` except `.env.example`.

## Backend

### Data (`DbState`)

New collection `accounts: BillingAccount[]`:

```ts
interface BillingAccount {
  userId: string;            // Supabase sub
  credits: number;
  fulfilledSessionIds: string[]; // Checkout Sessions already granted
}
```

Lazily created with `credits: 2` the first time a user's account is
read. Existing `db.json` files without `accounts` are migrated to
`accounts: []` on load (same pattern as any missing-collection default).

### Billing module (`apps/backend/src/billing/`)

- `packs.ts` — pack definitions `{ key, name, credits, priceEur }` plus
  a resolver that maps pack key → env price ID. Shared shape is vendored
  into the frontend like the other shared types.
- `stripe.client.ts` — DI token `STRIPE_CLIENT` wrapping the official
  `stripe` SDK, so services receive an injected client and unit tests
  substitute a fake. Only the backend ever holds the secret key.
- `billing.service.ts`
  - `getAccount(userId)` — lazy-create with signup bonus.
  - `createCheckout(userId, packKey, origin)` — Checkout Session with
    `mode: "payment"`, `line_items: [{ price, quantity: 1 }]`,
    `metadata: { userId, packKey, credits }`,
    `success_url: {origin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    `cancel_url: {origin}/billing`. Returns `{ url }`.
  - `confirm(userId, sessionId)` — retrieves the session from Stripe
    (never trusts the client), requires `payment_status === "paid"` and
    `metadata.userId === userId`, then grants `metadata.credits` unless
    `sessionId` is already in `fulfilledSessionIds`. Returns the account.
  - `consumeCredit(userId)` — decrements or throws the 402 error below.
- `billing.controller.ts` (behind the global Supabase guard)
  - `GET /api/billing` → `{ account: { credits }, packs }`
  - `POST /api/billing/checkout` `{ pack }` → `{ url }`
  - `POST /api/billing/confirm` `{ sessionId }` → `{ account }`

A `@CurrentUser()` param decorator in the auth module exposes the
`AuthUser` the guard already attaches to the request.

### Enforcement

`POST /api/projects/:id/generation` calls `consumeCredit(userId)`
before `GenerationService.start`. Zero balance → HTTP **402** with
body `{ code: "NO_CREDITS", message: … }`. This is the only gated
action; regenerating within a finished project's assets stays free.

## Frontend

- **`/billing`** — credit balance, three pack cards, Buy button →
  `POST /billing/checkout` → `window.location.assign(url)`. Shown in
  the app sidebar next to Settings.
- **`/billing/success`** — reads `session_id` from the query string,
  calls `POST /billing/confirm`, shows the updated balance; confirm is
  idempotent so refreshing the page is safe.
- **Credit badge** — current balance in the app layout header/sidebar,
  refreshed after generation start and after confirm.
- **402 handling** — generation-start callers detect `NO_CREDITS` and
  navigate to `/billing` with an explanatory notice.

## Error handling

- Unknown pack key → 400. Unpaid session, foreign session (metadata
  userId mismatch), or unknown session → 400/403; no credits granted.
- Stripe API failures surface as 502 with the existing error-body shape
  (`message`), which the frontend `parse()` already renders.
- Missing `STRIPE_SECRET_KEY`/price env → billing endpoints return 503
  ("billing not configured"); the rest of the app is unaffected.

## Testing

Vitest with a fake Stripe client via DI:

1. Account lazily created with 2 credits.
2. Checkout session created with correct price ID and metadata.
3. Confirm grants credits once; double-confirm grants nothing more.
4. Confirm rejects unpaid sessions and other users' sessions.
5. Generation consumes a credit; at zero balance it returns 402 and
   does not start a job.
6. Existing e2e-style controller tests extended for the new routes'
   auth requirement.

Manual acceptance: one real test-mode purchase with `4242 4242 4242
4242` end to end (buy → redirect → confirm → generate).

## Out of scope (deliberate)

Webhooks, refunds, VAT/receipt configuration, subscriptions, per-user
project ownership (the rest of the data layer is still the shared
prototype JSON store).
