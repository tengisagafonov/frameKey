# Nodalview-style asset mechanics for FrameKey

Date: 2026-08-26. Approved scope: "assets целиком" — photo library mechanics,
Supabase Storage for photo files, AI photo editor via fal.ai. Smartlinks and
attractiveness score are explicitly out of scope for this iteration.

## What we copy from Nodalview (observed in their app)

- Photo grid: per-card quick actions (download, AI edit, favorite, menu),
  multi-select with Select all + bulk operations, All/Favorites filter,
  manual reorder, import, per-photo status (processing → ready).
- Photo model: original never replaced; edits produce new files; before/after;
  AI-edited flagging (FrameKey already has the stricter disclosure taxonomy).
- AI editor: named modules (magic enhance, sky replacement, magic eraser,
  empty room, furnish room, tidy, perspective correction), some bulk-editable;
  every generative module carries a disclosure.

## Design

### Domain (`shared/types.ts`, mirrored in frontend)

- `Photo` gains: `name`, `favorite`, `hidden`, `sortOrder`, `status`
  (`"processing" | "ready" | "failed"`), `error?`.
- `EditRecord` gains `url?` — the image produced by that edit. `enhancedUrl`
  always points at the newest edit's file. Revert = clear edits; original kept.

### Storage

- Photo binaries go to the private Supabase bucket `photos` (already created),
  path `{userId}/{projectId}/{photoId}{ext}`; edits at
  `{userId}/{projectId}/{photoId}/edit-{editId}.jpg`.
- The backend uploads with the caller's own JWT (storage RLS owner policies
  already enforce the path prefix). URLs stored in state are long-lived signed
  URLs. When Supabase is unreachable or the request carries no token (tests),
  fall back to the existing local `data/uploads` flow.

### Backend endpoints

- `PATCH /photos/:id` additionally accepts `favorite`, `hidden`, `name`.
- `POST /projects/:id/photos/reorder` `{ order: photoId[] }`.
- `POST /projects/:id/photos/bulk` `{ ids, action }` where action ∈
  favorite | unfavorite | hide | show | delete.
- `POST /photos/:id/ai` `{ module }` — sets `status: "processing"`, returns the
  snapshot immediately, runs the fal.ai call in the background, uploads the
  result, appends the `EditRecord` and flips `status` back. No key / failure →
  photo marked back `ready` with `error` set (UI offers retry); module map:
  magic_enhance + perspective_correction → enhancement; magic_eraser + tidy →
  cleanup; sky_replacement + empty_room + furnish_room → virtual-staging.
- fal.ai: queue API with `FAL_KEY`; model id via `FAL_EDIT_MODEL` env with an
  instruction-editing default; per-module prompt templates.

### Frontend (project photos page)

- Toolbar: All / Favorites tabs with counts, Select all, Reorder toggle,
  Import photos; selection bar with bulk favorite/hide/delete + bulk enhance.
- Cards: hover quick actions (download, AI edit, favorite star), checkbox
  select, processing overlay, hidden badge; drag-to-reorder in reorder mode.
- AI dialog: module buttons grouped by disclosure kind, before/after slider
  (existing component), edit history with revert; disclosure note (existing).
- Store polls `/state` while any photo of the open project is processing.

### Supabase schema sync

`photos` table: add `name`, `favorite`, `hidden`, `sort_order`, `status`,
`error` to stay aligned with the domain (state still lives in db.json for now;
the table sync keeps the future cutover mechanical).

## Testing

- Backend vitest: reorder, bulk actions, favorite/hidden patch, AI edit
  fallback path (no FAL_KEY → failed edit marked, state consistent).
- Frontend: `tsc` build; manual pass through the grid mechanics.
