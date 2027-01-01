# Visual Page Builder

First-milestone visual drag-and-drop editor for Universal Builder Documents.

This is the advanced page workspace. Ordinary posts and pages will default to the Block Editor (`specs/content/CONTENT-EDITING-STRATEGY.md`). Both edit the same document format.

Depends on:

- Document foundation: `docs/BUILDER-DOCUMENTS.md`
- Rendering pipeline: `docs/BUILDER-RENDERING.md`
- Global Design System tokens: `docs/GLOBAL-DESIGN-SYSTEM.md`
- Core widget library: `docs/CORE-WIDGET-LIBRARY.md`
- Formal drafts: `specs/builder/BUILDER-DOCUMENT-FORMAT.md`, `specs/builder/BUILDER-RENDERING-SPECIFICATION.md`, `specs/builder/GLOBAL-DESIGN-SYSTEM-SPECIFICATION.md`

## Editor architecture

The editor is a Vue 3 + TypeScript Inertia screen that treats the **universal JSON document** as the only editable source of truth.

| Layer | Location | Role |
| --- | --- | --- |
| Route / shell | `GET /builder/{id}/edit` → `pages/builder/Edit.vue` | Auth + BAC gated workspace |
| State | `composables/useBuilderEditor.ts` | Document, selection, history, viewport, preview, save |
| Document utils | `lib/builder-document.ts` | Tree ops, IDs, nesting limits |
| UI metadata | `lib/builder-widgets-ui.ts` | Icons/hints only (not schema) |
| Types | `types/builder-document.ts` | Frontend mirror of universal format |
| API | `lib/builder-api.ts` | Documents, widgets, `POST /api/v1/builder/render`, preview session |
| Components | `components/builder/editor/*` | Toolbar, panels, canvas, preview, settings |

The backend PHP widget registry remains authoritative for widget types and default settings. The frontend does not invent a parallel document format.

## Workspace layout

1. **Top toolbar** — back to documents, title, save status, save, undo/redo, full-page preview in a new tab, desktop/tablet/mobile viewport.
2. **Left panel** — Elements (widget palette from registry) and Structure (navigator tree).
3. **Center** — structural canvas (selection + DnD) with sandbox iframe from the render API.
4. **Right panel** — settings for the selected element, scoped to the active viewport.

## Widget integration

Supported identifiers must match the backend registry. See `docs/CORE-WIDGET-LIBRARY.md` for the full core set (layout, basic, media).

Widgets are loaded via `GET /api/v1/builder/widgets`. Frontend UI metadata (`builder-widgets-ui.ts`) only supplies presentation hints.

Settings controls expose only fields the document schema and renderer already understand, including design-token pickers and MediaPicker where applicable.

## Drag-and-drop behaviour

Uses native HTML5 drag-and-drop (no extra dependency).

- New widgets: drag from Elements panel onto a container drop zone.
- Move/reorder: drag existing canvas nodes between containers or sibling slots.
- Duplicate / delete: settings panel actions (root container protected).
- Stable IDs preserved on move; new IDs generated for create/duplicate (`createElementId` / `rekeyElementTree`).
- Invalid parents rejected via registry `allows_children`.
- Nesting/depth capped by document limits (`BUILDER_MAX_DEPTH` / `BUILDER_MAX_ELEMENTS`).

## Responsive editing

Breakpoints match the rendering specification:

- Desktop (base)
- Tablet ≤ 1024px canvas width
- Mobile ≤ 767px canvas width

Desktop edits write base `styles`. Tablet/mobile edits write `responsive.tablet` / `responsive.mobile` overrides. Inherited values are labeled; overrides can be reset.

## Preview integration

The canvas keeps calling authenticated `POST /api/v1/builder/render` with the current in-memory document (`mode: preview`) so editing stays visually accurate.

- Debounced (~400ms) after document changes
- Sequence tokens discard stale responses
- Sandboxed iframe surfaces HTML+CSS from the backend renderer
- Canvas remains a lightweight structural editor; it is not a replacement renderer

**Preview** stores the current editor document (`POST /api/v1/builder/documents/{id}/preview-session`) and opens `GET /builder/{id}/preview` in a new tab. That page is a full-viewport HTML document. When the public site is rendered by Builder templates, page and homepage layouts include published header and footer chrome. Unsaved edits are included through a short-lived, user-bound snapshot, so previewing a live page does not publish those edits.

## Undo / redo

Bounded document-state history (default limit 50 snapshots). Undo/redo restore full document JSON. History clears after successful load or save.

## Saving and revisions

Save uses `PATCH /api/v1/builder/documents/{id}` with title + document body. Backend validation and revision creation remain authoritative. Saving a draft does **not** publish.

Unsaved changes warn on browser unload and Inertia navigation (`useUnsavedChanges`).

Optimistic concurrency / expected-revision checks are **not** implemented on the Builder update API yet; last write wins at the API layer. Reload after save refreshes revision metadata from the response.

## Permissions

| Capability | Behaviour |
| --- | --- |
| `builder.view` | Open editor / load document |
| `builder.update` | Mutate canvas, settings, save |
| `builder.create` / `builder.publish` | Unchanged (create/publish flows outside this screen) |

Without `builder.update`, the workspace is view-only.

## Known limitations

- Not a full Elementor replacement (no Theme Builder, global design system, animations, marketplace, collaboration, or AI generation)
- No optimistic locking / revision conflict UI yet
- Canvas is structural; pixel-perfect output is preview-only via backend HTML/CSS
- Arbitrary custom HTML/CSS/JS editing is intentionally unsupported
- Responsive settings editing focuses on style overrides (not full settings override UI for every key)
- Form builder, marketplace widgets, and arbitrary HTML/JS remain out of scope
