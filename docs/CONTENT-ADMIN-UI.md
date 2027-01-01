# Content Management UI

Vue 3 + Inertia screens for the administrative Content API and editorial workflow.

Formal Draft: `specs/content/EDITORIAL-WORKFLOW.md`.

## Screens

| Route | Page | Purpose |
| --- | --- | --- |
| `GET /content` | `content/Index` | List, search, status/author filters, status counts, review queue shortcut |
| `GET /content?type=post` | `PostsManagement` (via `content/Index`) | Posts-specific list UI: tabs, category/tag/author filters, list/grid, bulk actions, pagination |
| `GET /content/create` | `content/Create` | Create draft content |
| `GET /content/{uuid}/edit` | `content/Edit` | Rich-text body, custom fields, publishing panel, preview, revisions |
| `GET /content-types` | `content-types/Index` | List / create content types |
| `GET /content-types/{key}` | `content-types/Show` | Configure features, visibility, taxonomies |
| `GET /content-types/{key}/fields` | `content-types/Fields` | Manage custom field definitions |

## Publishing panel

`ContentPublishSidebar` shows status, author, updated/published/scheduled times, optional editorial note, and permission-aware actions:

- Save draft
- Submit for review / reject review
- Schedule (datetime-local → ISO-8601)
- Publish now / unpublish / archive / restore archived

Consequential actions (publish, unpublish, archive) ask for confirmation.

## Directory filters

- Status: draft, pending_review, scheduled, published, archived
- Awaiting review shortcut (reviewers)
- My content (author public UUID)
- `include_counts` status summary

## Posts management (`?type=post`)

- Tabs: All / Published / Drafts / Scheduled / Trash (counts from `meta.status_counts`)
- Search (`q`), category, tag, and author filters are sent to `GET /api/v1/contents`
- List and grid views, per-row publish/trash/restore, bulk publish/trash/restore
- Pagination + per-page size
- Create/Edit use the shared content editor routes
- Import and Export controls remain visible but disabled until those features ship

## Pages management (`?type=page`)

- Same Content API with `content_type=page`
- Tabs, search, template/status filters, list/grid, pagination, bulk actions
- Per-row edit/preview icons plus publish/trash/restore menu
- Preview links use `/pages/{slug}`
- Import / Export grouped into a disabled dropdown (same as Posts)
- List/grid loading uses `ContentListSkeleton` shimmer placeholders
- Reuses shared UI primitives (`Select`, `Checkbox`, `ConfirmDialog`, `EmptyState`, `DropdownMenu`, `ContentListSkeleton`)

## API integration

Browser calls `/api/v1/*` with session cookies and `X-XSRF-TOKEN` via `resources/js/lib/api.ts`.

Shared helpers:

- `resources/js/lib/content-api.ts` — endpoint wrappers including workflow actions
- `resources/js/types/content.ts` — TypeScript resource shapes
- `resources/js/composables/useCmsPermissions.ts` — UI permission affordances

## Authorization-aware UI

`HandleInertiaRequests` shares `auth.permissions` from BAC effective permissions.

Missing permissions hide or disable create/edit/publish/review/archive actions. The API remains authoritative.

## Editor notes

- Main body uses a plain textarea (no new rich-text dependency).
- Custom fields render from content-type field definitions.
- Revision restore appends a new revision; workflow actions also create revisions.
