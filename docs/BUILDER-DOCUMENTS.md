# Builder Documents

Laravel implementation of the Universal Builder Document foundation.

Formal Draft specification: `specs/builder/BUILDER-DOCUMENT-FORMAT.md` (`bhekor-builder-document-format` `0.1.0`).

## Universal document structure

Documents are backend-neutral JSON objects:

- `format`: always `bhekor-builder-document`
- `format_version`: semantic version (initial: `1.0.0`)
- `id`: public UUID (matches persisted `public_id`)
- `type`: `page` | `template` | `reusable_component`
- `title`, optional `description`, optional `meta`
- `styles`: document-scoped style maps
- `root`: element tree

Elements include `id`, `type` (namespaced widget id), `settings`, `styles`, `responsive`, `bindings`, and optional `children`.

Theme template classifications (`header`, `footer`, `homepage`, `single`, `archive`, `category`, `author`, `search`, `404`) live in `meta.template_kind` when `type` is `template`. Assignments and resolution: `docs/THEME-BUILDER.md`.

## Supported document types

| Type | Use |
| --- | --- |
| `page` | Page layouts |
| `template` | Theme/template layouts |
| `reusable_component` | Reusable Builder fragments |

Types share one storage model and remain logically distinct via `document_type`.

## Versioning strategy

- Document schema version is stored as `format_version` inside JSON and mirrored on the DB row.
- Supported versions are listed in `config/builder.php` (`supported_format_versions`).
- Unsupported versions are rejected on write.
- Persistence revisions are independent of `format_version` (see below).

## Widget registry

`App\Domains\Builder\Services\WidgetRegistry` loads providers from `config/builder.php`.

Each definition includes: type, name, description, category, schema version, settings schema, default settings, `allows_children`, registration source, optional `editing_profiles` (`block` and/or `visual`; omitted means visual-only), and optional `block_label` (Block Editor display name; stored `type` is unchanged).

Core widgets are listed in `docs/CORE-WIDGET-LIBRARY.md` (container, grid, spacer, divider, heading, text, image, button, icon, gallery, video, alert, list, quote).

Duplicate type registration raises `DuplicateWidgetRegistrationException`.

Document persistence and validation are covered here. HTML/CSS rendering is documented in `docs/BUILDER-RENDERING.md`. The visual editor is documented in `docs/VISUAL-PAGE-BUILDER.md`.

## Validation architecture

`App\Domains\Builder\Validation\BuilderDocumentValidator` validates documents independently of Laravel FormRequest so the same rules can later be reproduced in Rust and Go.

It checks metadata, format version, element hierarchy, unique element IDs, registered widgets, settings schemas, responsive breakpoints, bindings, nesting depth (20), element count (2000), and JSON byte size (1 MiB).

Invalid content is rejected with field-level errors; nothing is silently discarded.

API FormRequests validate the HTTP envelope (`type`, `title`, `document` presence). Universal document rules run in `BuilderDocumentWriter` before persistence.

## Database persistence

| Table | Role |
| --- | --- |
| `builder_documents` | Current document rows |
| `builder_document_revisions` | Historical snapshots |

`builder_documents` columns include UUID `public_id`, `document_type`, `title`, `description`, `status` (`draft`/`published`), `format_version`, `revision_number`, JSON `document`, JSON `meta`, author FKs, timestamps, soft deletes.

Internal BIGINT ids are never exposed by the API.

Ownership linkage to `contents` / theme `templates` (OD-DB-08) is deferred; documents are standalone in this milestone.

## Revision behaviour

Builder revisions are **not** content revisions:

| Concern | Content revisions | Builder revisions |
| --- | --- | --- |
| Payload | Content field snapshot | Universal Builder JSON document |
| Public id | Revision number only | UUID + revision number |
| Table | `content_revisions` | `builder_document_revisions` |
| Restore permission | `content.update` | `builder.restore_revisions` |

Saves that change tracked document data create a new revision inside a DB transaction. Restore copies a historical snapshot into the current row and appends a new revision. No retention limit is enforced in this milestone.

## API endpoints

Base path: `/api/v1/builder` (session `auth:web`).

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/builder/documents` | `builder.view` |
| POST | `/builder/documents` | `builder.create` |
| GET | `/builder/documents/{uuid}` | `builder.view` |
| PATCH | `/builder/documents/{uuid}` | `builder.update` |
| DELETE | `/builder/documents/{uuid}` | `builder.delete` |
| POST | `/builder/documents/{uuid}/publish` | `builder.publish` |
| GET | `/builder/documents/{uuid}/revisions` | `builder.view` |
| GET | `/builder/documents/{uuid}/revisions/{revisionUuid}` | `builder.view` |
| POST | `/builder/documents/{uuid}/revisions/{revisionUuid}/restore` | `builder.restore_revisions` |
| GET | `/builder/widgets` | `builder.view` |

Responses use the shared API envelope. Validation failures return `VALIDATION_FAILED` with field details.

## BAC permissions

Registered via `BuilderPermissionProvider`:

- `builder.view`
- `builder.create`
- `builder.update`
- `builder.delete`
- `builder.publish`
- `builder.restore_revisions`

Policies live in `App\Domains\Builder\Policies\BuilderDocumentPolicy`.

## Admin UI

Inertia pages under `/builder`:

- Document list
- Create document (type, title, JSON body)
- Document detail / overview with JSON editor
- Revision history, inspect, and restore

Sidebar **Builder** section is gated by `builder.view` / `builder.create`.

No drag-and-drop visual editor in this milestone.

## Domain structure

```text
app/Domains/Builder/
  Models/{BuilderDocument,BuilderDocumentRevision}
  Services/{BuilderDocumentWriter,WidgetRegistry}
  Validation/BuilderDocumentValidator.php
  Schemas/BuilderDocumentSchema.php
  Widgets/CoreStructuralWidgetsProvider.php
  Contracts/WidgetDefinitionProvider.php
  Permissions/BuilderPermissionProvider.php
  Policies/BuilderDocumentPolicy.php
  Exceptions/
```

## Known limitations

- Visual editor is first-milestone only (see `docs/VISUAL-PAGE-BUILDER.md`); JSON editing remains available on the document show screen
- Theme Builder foundation exists (`docs/THEME-BUILDER.md`); public site theme composition is not live yet
- No public site frontend mounting beyond authenticated render/preview APIs
- No theme packages / marketplace tables yet
- No content/template ownership FK linkage yet
- No format migration tooling
- No revision retention cleanup

## Open architectural decisions

1. Exact draft vs published storage model (status on current row vs separate published snapshot).
2. Physical ownership columns for content and template linkage (OD-DB-08).
3. Whether unknown widgets may be soft-warned on read during migrations (writes currently reject).
