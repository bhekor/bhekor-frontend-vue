# Enhanced Content Editor & Custom Fields

Implementation notes for the **current** ordinary rich-text editor, custom-field administration, autosave, and authenticated preview.

The approved direction is the Block Editor for posts and pages, with the Visual Page Builder as the advanced page option. Both use Universal Builder Documents. That editor is not built yet. See `specs/content/CONTENT-EDITING-STRATEGY.md` and `MASTER-ARCHITECTURE.md` §6.1.

This screen still writes legacy `bhekor-richtext` until that milestone replaces it.

Formal Drafts:

- `specs/content/CONTENT-EDITING-STRATEGY.md`
- `specs/content/RICH-TEXT-FORMAT.md`
- `specs/content/EDITORIAL-WORKFLOW.md`
- `specs/api/CONTENT-API.md`

## Rich-text body

- Format: `bhekor-richtext` version `1` (JSON blocks stored in `contents.body`)
- Legacy plain text remains readable; editors receive a normalized `body_document`
- Rendering: `RichTextDocument` → safe HTML via `StandardContentRenderer`
- Inline markup: `**bold**`, `*italic*`, `[label](url)` only
- Not the Universal Builder document format

## Custom fields

- Admin UI: `/content-types/{key}/fields`
- API: `/api/v1/content-types/{key}/fields` (+ reorder)
- Permission: `content.manage_fields`
- Types: text, long_text, integer, decimal, boolean, date, json, email, url, select, media
- Columns: `help_text`, `field_group` (migration `2026_12_12_360000_…`)

## Editor behaviour

- Debounced autosave (~2.5s) with `expected_updated_at` optimistic lock (`409 VERSION_CONFLICT`)
- Unsaved-changes guard retained
- Authenticated preview: `GET /api/v1/contents/{uuid}/preview` (no public URL)
- Page Builder link is shown only when `builder_document_id` is already set. The target page experience is Block Editor by default, with an explicit Visual Page Builder choice. That choice is not in this screen yet.
- Controls adapt to the content type’s `features` flags (title, body, excerpt, media, custom fields, taxonomies, revisions)
- Taxonomy selectors only list taxonomies assigned to the content type (server validates associations)
- SEO panel: optional title/description/canonical/robots/social overrides with search and social previews (guidance only — not ranking scores)

## Content type admin

- `/content-types` — list/create; `/content-types/{key}` — features, visibility, taxonomies, SEO defaults
- Permission: `content.manage_types`

See also `docs/SEO.md` and Draft `specs/frontend/SEO-SPECIFICATION.md`.

## Production notes

No new frontend editor packages were added; the block editor is Vue-native to avoid TipTap/ProseMirror dependency weight for this milestone.
