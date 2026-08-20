# Split into React SPA + NestJS API — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single Next.js prototype into an npm-workspaces monorepo: `apps/web` (Vite + React Router SPA), `apps/api` (NestJS, JSON-file storage), `packages/shared` (domain types), preserving prototype behaviour 1:1.

**Architecture:** The Zustand store's 745 lines of actions become Nest services over a single in-memory `DbState` snapshotted to `data/db.json`. Every mutation endpoint returns the full state snapshot (small once photos are real files, not data URLs), so the web client stays a thin Zustand cache hydrated from `GET /api/state`. Generation progress stays a pure function of `startedAt` (shared code); the server reconciles finished jobs on read + a 1 s timer.

**Tech Stack:** npm workspaces, Vite 7, React 19, React Router 7, NestJS 11, multer (via `@nestjs/platform-express`), zod 4, Tailwind v4 (`@tailwindcss/vite`), vitest + supertest for API tests.

**Spec:** `docs/superpowers/specs/2026-08-20-split-frontend-backend-design.md`

## Global Constraints

- Behaviour parity with the current prototype is the acceptance bar (STRUCTURE.md documents it).
- API prefix `/api`; uploads served at `/uploads`; web dev port 5173, api port 3001; Vite proxies `/api` and `/uploads` → `http://localhost:3001`.
- Storage behind a repository seam (`DbService`) so Supabase can replace it later without touching controllers/services.
- Photo originals are never overwritten; enhanced variant is a pointer + edit records (as today).
- The original file is never replaced — only ever added to (disclosure badges derive from edit records).
- Existing demo images stay in `apps/web/public/mock/…`; seed keeps `/mock/...` URLs (same-origin for the web app).
- Package names: `@framekey/shared`, workspace apps `web` and `api`.
- Keep AGENTS.md/CLAUDE.md at repo root; the old Next app is deleted only in the final task.

---

### Task 1: Workspace + `packages/shared`

**Files:**
- Modify: `package.json` (root — becomes workspace root, no runtime deps)
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`
- Create (moved content): `packages/shared/src/types.ts` (from `src/lib/types.ts`, verbatim)
- Create: `packages/shared/src/stages.ts` (from `src/lib/generation/stages.ts`, verbatim)
- Create: `packages/shared/src/packages.ts` (from `src/lib/packages.ts`, verbatim)
- Create: `packages/shared/src/index.ts` (re-exports all three)

**Interfaces:**
- Produces: `@framekey/shared` exporting every symbol currently in `src/lib/types.ts`, plus `GENERATION_STAGES`, `TOTAL_DURATION`, `computeProgress(job)`, `PACKAGES` etc. exactly as named in the source files.
- Root scripts: `npm run dev` → `npm run dev -w api & npm run dev -w web` (use `concurrently`), `npm run build`, `npm test`.

**Steps:**
- [ ] Root `package.json`: add `"workspaces": ["apps/*", "packages/*"]`, `"private": true`, scripts `dev`/`build`/`test` via `concurrently`; keep the current Next deps for now (old app must keep running until Task 10).
- [ ] Create `packages/shared` with `"name": "@framekey/shared"`, `"type": "module"`, `"main": "src/index.ts"`, `"types": "src/index.ts"` (source-shipping package — both consumers compile TS themselves; no build step).
- [ ] Copy (`git mv` not possible while old app still imports them — copy now, delete originals in Task 10) `types.ts`, `generation/stages.ts`, `packages.ts` into `packages/shared/src/`, fix relative imports (`stages.ts` imports types via `./types`).
- [ ] `npm install` at root; verify workspaces resolve: `node -e "console.log(require.resolve('@framekey/shared/package.json'))"` from a workspace — or simply `npm ls @framekey/shared`.
- [ ] Commit: `feat: workspace root + @framekey/shared package`

### Task 2: `apps/api` scaffold (Nest 11)

**Files:**
- Create: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/nest-cli.json`
- Create: `apps/api/src/main.ts`, `apps/api/src/app.module.ts`

**Interfaces:**
- Produces: running server on `:3001`; `GET /api/health` → `{ ok: true }`; static files from `apps/api/data/uploads` at `/uploads/*`.

**Steps:**
- [ ] `apps/api/package.json`: deps `@nestjs/common@^11 @nestjs/core@^11 @nestjs/platform-express@^11 reflect-metadata rxjs zod @framekey/shared`; devDeps `@nestjs/cli typescript vitest supertest @types/supertest @types/multer @types/express`; scripts: `dev: nest start --watch`, `build: nest build`, `test: vitest run`.
- [ ] `main.ts`:
```ts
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
  await app.listen(3001);
}
bootstrap();
```
- [ ] `app.module.ts` with a `HealthController` (`@Controller("health")`, `@Get()` → `{ ok: true }`).
- [ ] Verify: `npm run dev -w api` in background, `curl :3001/api/health` → `{"ok":true}`.
- [ ] Commit: `feat(api): NestJS scaffold with health endpoint and /uploads statics`

### Task 3: Storage layer + ported domain logic

**Files:**
- Create: `apps/api/src/db/db.service.ts`, `apps/api/src/db/db.module.ts` (global module)
- Create: `apps/api/src/domain/seed.ts` (port of `src/lib/mock/seed.ts` — imports from `@framekey/shared`)
- Create: `apps/api/src/domain/compose.ts` (port of `src/lib/generation/compose.ts`)
- Create: `apps/api/src/domain/copywriting.ts` (port of `src/lib/mock/copywriting.ts` if compose imports it)
- Test: `apps/api/src/db/db.service.spec.ts`, `apps/api/src/domain/compose.spec.ts`

**Interfaces:**
- Produces:
```ts
export interface DbState {
  projects: Project[]; photos: Photo[]; copyAssets: CopyAsset[];
  socialAssets: SocialAsset[]; brochures: BrochureDoc[];
  exports: ExportJob[]; jobs: GenerationJob[]; brandKit: BrandKit;
}
class DbService {
  get state(): DbState;                       // current in-memory state
  mutate(fn: (s: DbState) => DbState): DbState; // applies + schedules debounced save
  reset(): DbState;                            // reseed demo data + save
  uid(prefix: string): string;                 // ported uid()
}
```
- `DbService` boot: load `data/db.json` if present, else `buildSeed()`. Save: `writeFile` debounced 300 ms, atomic (`tmp` + rename).
- `compose.ts` exports keep source names: `composeBrochure`, `composeCopyAssets`, `composeSocialAssets`, `enhancePhoto`.

**Steps:**
- [ ] Write failing vitest for `DbService`: fresh service (temp dir) seeds 6 demo projects; `mutate` persists; new instance over same dir reloads mutated state.
- [ ] Port `seed.ts` / `copywriting.ts` / `compose.ts` verbatim, swapping `@/lib/types` → `@framekey/shared` (and `@/lib/generation/stages` → `@framekey/shared`).
- [ ] Implement `DbService` (constructor takes data dir, default `process.cwd()/data`), register `DbModule` as `@Global()`.
- [ ] Write compose test: `composeCopyAssets(project, at)` returns assets for each requested output; `enhancePhoto` sets `enhancedUrl` and appends an `enhancement` edit.
- [ ] Run `npm test -w api` → green. Commit: `feat(api): file-backed DbService and ported domain logic`

### Task 4: State + projects + photos endpoints

**Files:**
- Create: `apps/api/src/state/state.controller.ts` (+module)
- Create: `apps/api/src/projects/projects.controller.ts`, `projects.service.ts` (+module)
- Create: `apps/api/src/photos/photos.controller.ts`, `photos.service.ts` (+module)
- Test: `apps/api/test/api.e2e.spec.ts` (supertest against the Nest app)

**Interfaces:**
- Every mutation returns the **full `DbState`** (JSON). `GET /api/state` returns it too (after job reconcile — Task 5 adds that; until then plain).
- Projects (service methods mirror store actions of the same name):
  - `POST /api/projects` body `{ input: NewProjectInput }` → creates project (no photos; photos uploaded separately) → `{ projectId, state }`
  - `PATCH /api/projects/:id` body `Partial<Project>`; `DELETE /api/projects/:id` (cascades like store `deleteProject`)
- Photos:
  - `POST /api/projects/:id/photos` — multipart `files[]` + parallel arrays `categories[]`, `widths[]`, `heights[]`, `names[]`, `rotations[]`; saves to `data/uploads/<uuid>.<ext>`, `originalUrl = "/uploads/<file>"`; first photo of an empty project becomes cover (port of `addPhotos`/`draftToPhoto`).
  - `PATCH /api/photos/:id` body `{ category? , isCover?: true, rotate?: true }` → ports `setPhotoCategory` / `setCoverPhoto` / `rotatePhoto`.
  - `DELETE /api/photos/:id` → ports `removePhoto` incl. cover promotion.
  - `POST /api/photos/:id/edits` body `{ kind: EditKind, label: string }` → ports `applyPhotoEdit`.
  - `DELETE /api/photos/:id/edits` → ports `revertPhotoEdits`.

**Steps:**
- [ ] Write failing e2e: create project → returned state contains it, status `draft`; upload 1 png (supertest `.attach`) → photo appears with `/uploads/` URL and `isCover: true`; PATCH category; DELETE photo.
- [ ] Implement services as direct ports of the store actions (same field logic, `updatedAt` handling, warning at width < 1080).
- [ ] Run e2e → green. Commit: `feat(api): state, projects and photos endpoints`

### Task 5: Generation, copy, social, brochure, exports, brand, demo

**Files:**
- Create: `apps/api/src/generation/generation.controller.ts`, `generation.service.ts` (+module)
- Create: `apps/api/src/copy/copy.controller.ts` (+service/module)
- Create: `apps/api/src/social/social.controller.ts` (+service/module)
- Create: `apps/api/src/brochure/brochure.controller.ts` (+service/module)
- Create: `apps/api/src/exports/exports.controller.ts` (+service/module)
- Create: `apps/api/src/brand/brand.controller.ts` (+service/module)
- Create: `apps/api/src/demo/demo.controller.ts` (+module)
- Modify: `apps/api/src/state/state.controller.ts` (reconcile before returning)
- Test: extend `apps/api/test/api.e2e.spec.ts`

**Interfaces:**
- `POST /api/projects/:id/generation` → ports `startGeneration` (replaces unsettled job, status `generating`).
- `GenerationService.reconcile()` → verbatim port of `reconcileJobs()`; called from `GET /api/state` and `setInterval(1000)` started in `onModuleInit` (cleared in `onModuleDestroy`).
- Copy: `POST /api/copy/:assetId/select` `{ variantId }`; `POST /api/copy/:assetId/text` `{ text, reason }`; `POST /api/copy/:assetId/restore` `{ index }`; `POST /api/copy/:assetId/regenerate` — ports of the four store actions.
- Social: `POST /api/social/:assetId/reorder` `{ from, to }`; `DELETE /api/social/:assetId/slides/:slideId`; `PATCH /api/social/:assetId/slides/:slideId` `{ headline?, subline?, photoId? }`; `POST /api/social/:assetId/retry`.
- Brochure: `POST /api/projects/:id/brochure/pages/:pageId/toggle`; `PATCH /api/projects/:id/brochure` `{ template }`.
- Exports: `POST /api/projects/:id/exports` `{ selection, formats }` → `{ exportId, state }` (port incl. fileCount/sizeLabel math).
- Brand: `GET /api/brand-kit` → `BrandKit`; `PATCH /api/brand-kit` → state.
- Demo: `POST /api/demo/reset` → `DbService.reset()`; deletes files in `data/uploads` not referenced by seed.

**Steps:**
- [ ] Failing e2e for the generation loop with a shortened clock: start generation → status `generating`; monkey-patch job `startedAt` back by `TOTAL_DURATION` seconds via direct `DbService.mutate` in the test → `GET /api/state` → project `ready`/`needs-review`, copy/social/brochure present, job `settledAt` set.
- [ ] e2e for copy text update (history grows, capped 10) and social retry (fails while photo < 1080 wide).
- [ ] Implement all services as ports; wire modules into `AppModule`.
- [ ] `npm test -w api` green. Commit: `feat(api): generation, copy, social, brochure, exports, brand, demo endpoints`

### Task 6: `apps/web` scaffold (Vite, Tailwind v4, moved code)

**Files:**
- Create: `apps/web/package.json`, `apps/web/vite.config.ts`, `apps/web/tsconfig.json`, `apps/web/index.html`
- Create: `apps/web/src/` — copied `src/components/**`, `src/lib/{utils,format,upload,copy-transforms}.ts`, `src/lib/mock/**` (web keeps its own seed only if still imported — otherwise skip), `src/app/globals.css` → `apps/web/src/styles/globals.css`, `src/styles/tokens.css`
- Create: `apps/web/public/**` (moved from `public/`)

**Interfaces:**
- Vite alias `@` → `apps/web/src`; `@framekey/shared` resolves via workspaces.
- `vite.config.ts` proxy: `"/api"` and `"/uploads"` → `http://localhost:3001`.
- Fonts: Geist via Google Fonts `<link>` in `index.html` with `--font-geist-sans/mono` CSS variables defined in `globals.css`; local JeanLuc `@font-face` files under `public/fonts` (path unchanged).

**Steps:**
- [ ] Scaffold Vite app manually (package.json deps: react, react-dom, react-router@^7, zustand, zod, all current UI deps from root package.json; devDeps: vite, @vitejs/plugin-react, @tailwindcss/vite, tailwindcss, typescript).
- [ ] Copy components/lib/styles/public as listed; replace every `@/lib/types` import with `@framekey/shared`, `@/lib/generation/stages` → `@framekey/shared`, `@/lib/packages` → `@framekey/shared`; strip `"use client"` lines (harmless but dead).
- [ ] `sonner.tsx`: keep `next-themes` (framework-agnostic) — it works under Vite without a provider (falls back to `system`).
- [ ] Verify `npm run build -w web` compiles CSS + TS with a placeholder `main.tsx` rendering `<div>ok</div>` (router lands in Task 7).
- [ ] Commit: `feat(web): Vite scaffold with migrated components, styles, assets`

### Task 7: Router shell + page ports

**Files:**
- Create: `apps/web/src/main.tsx`, `apps/web/src/routes/root-layout.tsx`, `apps/web/src/routes/app-layout.tsx`
- Create: `apps/web/src/routes/*.tsx` — one file per page, ported from `src/app/**/page.tsx`
- Modify: ported components using next/link|navigation (`app-sidebar`, `app-header`, `project-shell`, `project-card`, `asset-card`)

**Interfaces:**
- Route table (react-router `createBrowserRouter`):
  - `/` → `<Navigate to="/projects" replace />`
  - `/login`
  - layout route (app-layout + `useJobReconciler`): `/projects`, `/projects/new`, `/projects/:id` (+ `/photos`, `/copy`, `/social`, `/brochure`, `/exports` children as they exist today), `/templates`, `/exports`, `/brand-kit`, `/settings`, `/kitchen-sink`
- Mechanical transforms: `next/link` `Link href=` → `react-router` `Link to=`; `useRouter().push/replace` → `useNavigate()`; `usePathname()` → `useLocation().pathname`; `useParams<{id:string}>()` → react-router `useParams()`; `redirect()` in `src/app/page.tsx` → `<Navigate>`.

**Steps:**
- [ ] Port `layout.tsx` → `root-layout.tsx` (`<Outlet />` + `<Toaster position="bottom-right" />`; font variables move to CSS).
- [ ] Port all 15 pages + 5 nav components with the transforms above.
- [ ] `npm run build -w web` → clean; `npm run dev -w web`, open `/projects` — screens render with old localStorage store still in place (store swap is Task 8).
- [ ] Commit: `feat(web): React Router shell and ported pages`

### Task 8: API-backed store

**Files:**
- Create: `apps/web/src/lib/api.ts`
- Create: `apps/web/src/lib/store/index.ts` (rewrite of current store; same exported names)
- Create: `apps/web/src/lib/store/hooks.ts` (rewrite: `useHydrated`, `useClock`, `useJobReconciler`)
- Modify: `apps/web/src/components/framekey/upload-zone.tsx` + wizard photo step + `upload.ts` (attach `File` object)

**Interfaces:**
- `api.ts`:
```ts
export async function apiGet<T>(path: string): Promise<T>;
export async function apiSend<T>(method: string, path: string, body?: unknown): Promise<T>;
export async function apiUpload(path: string, form: FormData): Promise<DbStateDto>;
```
  Errors → thrown `Error` with server message; callers surface via existing `sonner` toasts.
- Store keeps the exact `FrameKeyState` action names/signatures with two changes:
  - `DraftPhotoInput` gains `file: File` (dataUrl stays for local preview only, never sent);
  - actions become `async` (existing call sites don't await, fire-and-forget is fine — state lands via the returned snapshot `set()`).
- Hydration: module-level `hydrate()` fetches `GET /api/state` → `set(snapshot)`; `useHydrated()` reflects it.
- `useJobReconciler`: while an unsettled job exists → poll `GET /api/state` every 1000 ms; also refetch on `window` focus.
- `createProject(input, photos)`: `POST /api/projects` → then if photos, `apiUpload` to `/api/projects/:id/photos` → returns id (action becomes `Promise<string>`; the wizard's call site awaits it already synchronously navigating — adjust to `.then(navigate)`).

**Steps:**
- [ ] Write `api.ts`; rewrite store: every action = API call + `set(stateFromServer)`; `resetDemo` → `POST /api/demo/reset`.
- [ ] Rewrite hooks; delete `persist` usage.
- [ ] Update upload path: `readImageFile` keeps preview dataUrl but adds `file`; wizard/photos page pass `FormData`.
- [ ] Manual smoke in browser: create project with 2 photos → generate → watch progress → ready; reload mid-generation → progress correct; copy edit history; export.
- [ ] Commit: `feat(web): store backed by the API instead of localStorage`

### Task 9: Root dev experience

**Files:**
- Modify: root `package.json` (final scripts; drop Next deps)
- Create: `.gitignore` additions (`apps/api/data/`)

**Steps:**
- [ ] Root: `dev` = `concurrently -n api,web "npm:dev -w api" "npm:dev -w web"`; `build` = both; `test` = api tests.
- [ ] Ignore `apps/api/data/` (runtime state) in git.
- [ ] Fresh-clone dry run: `rm -rf node_modules && npm install && npm run dev` — both servers up; `curl :5173` serves SPA; `/api/health` proxied ok.
- [ ] Commit: `chore: root dev scripts for the two-app workspace`

### Task 10: Delete the old Next app + docs

**Files:**
- Delete: `src/`, `next.config.ts`, `next-env.d.ts`, `postcss.config.mjs`, `components.json` (move to `apps/web` if shadcn CLI still wanted), root `tsconfig.json` Next bits, `.next/`
- Modify: `STRUCTURE.md`, `README.md` (new layout, run instructions, storage location `apps/api/data/`)

**Steps:**
- [ ] Remove Next files; keep AGENTS.md/CLAUDE.md (root), keep `docs/`.
- [ ] Update STRUCTURE.md §2 (запуск), §3 (данные теперь в `apps/api/data/db.json` + `data/uploads/`), add короткий раздел про API.
- [ ] Full verification: `npm install` from clean, `npm test -w api`, `npm run build`, manual browser pass of the main scenario, reset demo works.
- [ ] Commit: `feat!: replace Next.js app with web+api workspace`

## Self-Review Notes

- Spec coverage: repo layout (T1), shared (T1), all endpoint groups (T4–T5), storage seam (T3), web port (T6–T8), проверка (T3–T5 tests + T8/T10 manual) — covered.
- Types referenced (`NewProjectInput`, `DraftPhotoInput`, `EditKind`, `DbState`) are defined in shared/T3.
- Naming consistent: `DbService.mutate/reset/uid`, compose export names match source.
