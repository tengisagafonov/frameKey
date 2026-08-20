# Design tokens

Everything visual lives in **`src/styles/tokens.css`**. No component hardcodes a
colour, radius, shadow or font. When the design direction changes, that file
changes and the screens do not.

Review changes against **`/kitchen-sink`** — every component in every state on
one page.

---

## How the layers fit together

```
src/styles/tokens.css     ← the only file with real values
        │
        ├── --fk-*        FrameKey's own names (bg, ink, accent, …)
        │
        └── bridge        maps --fk-* onto shadcn/ui's token names
                          (--background, --primary, --border, …)
                          so every shadcn primitive inherits the brand
                          without being patched individually
        │
src/app/globals.css       ← @theme inline: exposes tokens as Tailwind
                            utilities (bg-surface, text-ink, shadow-card)
                            and defines the .fk-* type classes
```

To restyle the product, edit the `--fk-*` block. The bridge and the Tailwind
theme follow automatically.

## Colour

| Token | Value | Used for |
|---|---|---|
| `--fk-bg` | `#F5F4F0` | Page background (`bg-canvas`) |
| `--fk-surface` | `#FFFFFF` | Cards, panels, inputs (`bg-surface`) |
| `--fk-surface-sunken` | `#ECEAE4` | Wells, image placeholders (`bg-sunken`) |
| `--fk-surface-dark` | `#20211F` | Overlays on photography (`bg-graphite`) |
| `--fk-text` | `#171717` | Primary text (`text-ink`) |
| `--fk-text-muted` | `#6B6B67` | Secondary text (`text-ink-muted`) |
| `--fk-border` | `#DDDCD6` | Hairlines (`border-hairline`) |
| `--fk-border-strong` | `#C7C5BC` | Hover borders, focus rings |
| `--fk-accent` | `#D9F45B` | Primary buttons, selected states, progress |
| `--fk-accent-ink` | `#1D2200` | Text on the accent |

Status colours (`success`, `warning`, `danger`, `info`) each have a solid and a
`-bg` tint.

**The accent is rationed on purpose.** Primary buttons, selected states,
progress and small labels only. It is not a decorative colour.

## Typography

Two faces, with a hard line between them.

| Role | Face | Where |
|---|---|---|
| Display | **Jean-Luc** | Page, section and card titles; price figures; wordmark |
| Interface | **Geist** | Body, labels, buttons, form fields, table data, everything small |

Use the `.fk-page-title`, `.fk-section-title`, `.fk-card-title` and `.fk-display`
classes rather than reaching for the font directly.

### Three things to know about Jean-Luc

1. **It has no lowercase.** Every glyph is a capital. The `.fk-*` display
   classes set `text-transform: uppercase` so rendering is predictable
   regardless of what the copy says.
2. **The capital I is drawn with a dot** — `LİSTİNG`, `İNSTAGRAM`. This is the
   typeface's own design, not a rendering fault, and the licence forbids
   modifying the font, so it cannot be removed.
3. **It falls apart below about 20px.** Never use it for labels, buttons, table
   cells or anything dense.

The two weights (Bold 700, Thin 300) are close in colour; Thin differs mainly in
the weight of its punctuation. Treat it as effectively one display weight.

### Licence

Jean-Luc is free of charge but **not** open source. Terms that affect this
codebase:

- Self-hosting via `@font-face` is permitted using the `.woff` the foundry
  supplies. **Do not convert it to `.woff2`** — conversion counts as
  modification, which the licence prohibits.
- The attribution comment must sit directly under the `@font-face` block. It is
  in `tokens.css`; keep it there.
- The credit line appears in the product colophon at `/settings`.
- The fonts must not be offered for download. `public/fonts/` is served as part
  of the app's own styling, which the licence permits; do not link to the files
  directly.

Source and licence: <http://www.carvalho-bernau.com/jlg/>

## Scale

| Token | Size | Role |
|---|---|---|
| `--fk-text-page` | 36px | Page title |
| `--fk-text-section` | 24px | Section title |
| `--fk-text-card` | 17px | Card title |
| `--fk-text-body` | 15px | Body |
| `--fk-text-label` | 13px | Labels |
| `--fk-text-micro` | 11px | Overlines and meta |

## Shape and depth

`--fk-radius` 6px, `--fk-radius-lg` 8px. Three shadows: `shadow-card` (resting),
`shadow-raised` (hover), `shadow-overlay` (dialogs).

## Swapping in a new direction

1. Edit the `--fk-*` values in `src/styles/tokens.css`.
2. If the display face changes, replace the `@font-face` blocks and the files in
   `public/fonts/`, then revisit the three Jean-Luc caveats above — a face with
   lowercase will want the `text-transform: uppercase` removed from the `.fk-*`
   classes in `globals.css`.
3. Check `/kitchen-sink`, then the dashboard and a project overview.

Nothing else should need touching.
