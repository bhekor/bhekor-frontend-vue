# Theme Builder

Laravel + Vue Theme Builder for templates, assignments, preview, and package customization.

Formal Draft: `specs/builder/THEME-BUILDER-SPECIFICATION.md` (`bhekor-builder-theme` `0.1.0`).  
Completion Draft: `specs/builder/THEME-BUILDER-COMPLETION.md` (`bhekor-builder-theme-completion` `0.1.0`).

Depends on:

- `docs/BUILDER-DOCUMENTS.md`
- `docs/BUILDER-RENDERING.md`
- `docs/VISUAL-PAGE-BUILDER.md`
- `docs/THEME-PACKAGES.md`
- `docs/GLOBAL-DESIGN-SYSTEM.md`

## Architecture

Theme templates are **Builder documents** with `document_type = template` and `meta.template_kind`.

Assignments live in `builder_template_assignments` and reference documents by FK. Document JSON is never duplicated.

| Concern | Location |
| --- | --- |
| Condition schema | `App\Domains\Builder\Schemas\ThemeAssignmentSchema` |
| Validation | `ThemeAssignmentValidator` |
| CRUD + assignment replace | `ThemeTemplateService` |
| Resolution | `TemplateResolver` + `TemplateResolutionContext` |
| Package lifecycle | `App\Domains\Themes` |
| Customization reset | `ThemeCustomizationService` |
| Installed-theme preview | `ThemePreviewService` |
| Compatibility inspection | `ThemeCompatibilityInspector` |
| API | `/api/v1/builder/templates`, `/api/v1/themes*` |
| Admin UI | `/builder/templates*`, `/themes*` |

## Template kinds

`header`, `footer`, `homepage`, `single`, `archive`, `category`, `author`, `search`, `404`

Slots:

- header ← `header`
- footer ← `footer`
- main ← remaining kinds

List/detail UI shows kind labels, publish status, assignment status (`assigned` / `unassigned` / `disabled`), and package customization badges.

## Assignment conditions

Declarative `condition_type` + `condition_data`. No expression evaluation.

Higher specificity wins. Equal-specificity duplicates for the same matching condition/slot are rejected on write (`ASSIGNMENT_CONFLICT`).

Admin UI explains specificity scores and provides a resolution probe (`GET /api/v1/builder/templates/resolve`) for homepage/search/author/404/single/archive/category contexts.

## Editing workflow

1. Theme Templates → Manage or Visual editor (`/builder/{uuid}/edit`)
2. Visual Builder saves through the existing document API
3. Saving a package template marks `theme_resources.is_customized` (copy-on-write marker)
4. Assignment changes never overwrite document JSON
5. Revisions continue to work via the document revision API
6. Unsaved Builder edits remain protected by the existing editor guard

## Preview

- Template preview: open Visual editor preview (authenticated document preview API)
- Installed theme preview: `POST /api/v1/themes/{uuid}/preview` with `template_id` — does **not** activate the theme or mutate published content
- Uninstalled ZIP preview is deferred

## Navigation in templates

Header/footer templates SHOULD place `core.navigation` widgets by menu location. See `docs/NAVIGATION.md`.

## Caching

Resolution results are cached by context hash plus `builder.theme.resolution.version`. Template, assignment, theme activation/update/reset, and design-system changes invalidate theme + public caches.

## BAC permissions

- `builder.view_templates` / `create` / `update` / `delete` / `manage_template_assignments`
- Theme package permissions under `docs/THEME-PACKAGES.md`

## API endpoints

| Method | Path |
| --- | --- |
| GET | `/api/v1/builder/templates` |
| POST | `/api/v1/builder/templates` |
| GET | `/api/v1/builder/templates/resolve` |
| GET | `/api/v1/builder/templates/{uuid}` |
| PATCH | `/api/v1/builder/templates/{uuid}` |
| DELETE | `/api/v1/builder/templates/{uuid}` |
| GET | `/api/v1/builder/templates/{uuid}/assignments` |
| PUT | `/api/v1/builder/templates/{uuid}/assignments` |

## Known limitations

- No mega marketplace / child-theme inheritance trees
- No arbitrary expression conditions
- Preview of uninstalled ZIP packages is not supported
- Compatibility inspection is structural (not cryptographic trust)
- Cache is version-based (simple); not tag-based fine-grained invalidation
