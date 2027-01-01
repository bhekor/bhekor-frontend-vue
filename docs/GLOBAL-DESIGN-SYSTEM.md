# Global Design System

Implementation notes for the website-wide design token store used by Visual Page Builder, Theme Builder, widgets, and public rendering.

Formal Draft: `specs/builder/GLOBAL-DESIGN-SYSTEM-SPECIFICATION.md` (`bhekor-builder-design-system` `0.1.0`).

## Architecture

- Domain: `App\Domains\Builder` (services under `Services\`, schema under `Schemas\DesignSystemSchema`, defaults under `Design\DesignSystemDefaults`).
- Persistence: singleton JSON row in `builder_design_systems` (`tokens` JSON + content `version` hash).
- Rendering: `DesignTokenResolver` is attached to `RenderContext`; `StyleResolver` / `ResponsiveStyleCompiler` resolve `$token:` values before CSS emission. `DesignSystemCssGenerator` prepends `:root` CSS variables.
- Cache: design-system payload cache key `builder.design_system.effective`; updates invalidate public render cache and theme resolution cache. Public cache keys include `design_system_version`.

## Token reference format

```
$token:colors.primary
$token:spacing.lg
$token:typography.h1.fontSize
$token:buttons.primary.background
```

Literal style values remain valid. Missing tokens omit the declaration and add a render warning.

Token path segments may be camelCase (`fontSize`, `mutedText`). Paths must still start with a lowercase letter.

## Theme inheritance

When a theme is active, `GET /api/v1/builder/design-system` includes `theme_tokens` metadata:

- `inherited` — package defaults currently apply (resource not customized)
- `is_customized` — administrator has edited tokens while the theme is active

`POST /api/v1/builder/design-system/reset-theme-tokens` restores package defaults for the active theme’s design-token resource only.

## API

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/api/v1/builder/design-system` | `builder.view_design_system` |
| PUT | `/api/v1/builder/design-system` | `builder.update_design_system` |
| POST | `/api/v1/builder/design-system/reset-theme-tokens` | `builder.update_design_system` |
| GET | `/api/v1/builder/design-system/{category}` | `builder.view_design_system` |
| PUT | `/api/v1/builder/design-system/{category}` | `builder.update_design_system` |

Body for PUT: `{ "tokens": { ... } }` (full document or category map for category PUT).

## Admin UI

Inertia route: `/builder/design-system` (`builder.design-system`). Shows inherited vs customized theme token status and a reset control when customized. Vue Page Builder style fields can pick global color / spacing / radius tokens.

## BAC

- `builder.view_design_system`
- `builder.update_design_system`

## Limitations

See the formal Draft specification for out-of-scope items (font uploads, marketplace, multisite, etc.).
