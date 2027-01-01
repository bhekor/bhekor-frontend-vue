# Media Library Admin UI

Vue 3 + Inertia screens for the Media Library API.

## Screens

| Route | Page | Purpose |
| --- | --- | --- |
| `GET /media` | `media/Index` | Library grid/list, upload, filters, details |

## Library features

- Grid and list views
- Search by title / filename
- Filter by category, visibility, and created date range
- Sort by date, title, size
- Category tab counts and storage usage from `include_counts`
- Folders sidebar (All Files / Trash via API; named folders via local assignments)
- Pagination
- Bulk download / copy / soft-delete / restore with confirm dialogs
- Detail panel: metadata, usage, replace file, soft-delete / restore

## Key components

- `MediaLibraryGrid`, `MediaList`, `MediaUploader`, `MediaDetailsPanel`, `MediaPreview`
- `MediaPicker` — reusable dialog (search, category filter, clear selection, single/multi)
- `ContentMediaSection` — associations on create/edit content
- Rich-text image blocks and Builder image/gallery widgets reuse `MediaPicker`

## Preview

Image cards and details use `GET /api/v1/media/{id}/file` (optional `?variant=`) with the browser session cookie. See `MEDIA-LIBRARY.md`.

## Permissions

UI affordances follow `auth.permissions` (`media.view|upload|update|delete|restore`). The API remains authoritative.
