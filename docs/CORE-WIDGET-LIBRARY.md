# Core Widget Library

Practical Branble Builder widgets for real-world page composition.

Backend registry: `App\Domains\Builder\Widgets\CoreStructuralWidgetsProvider`  
Renderers: `App\Domains\Builder\Rendering\Renderers\*`  
Editor UI: `resources/js/components/builder/editor/SettingsPanel.vue`, `builder-widgets-ui.ts`

## Widgets

| Type | Category | Children | Notes |
| --- | --- | --- | --- |
| `core.container` | structure | yes | Flex layout via styles; semantic `tag`. Block Editor label: Group |
| `core.grid` | structure | yes | `columns` / tablet / mobile → grid-template-columns. Block Editor label: Columns |
| `core.spacer` | structure | no | `height` length. Block Editor enabled |
| `core.divider` | structure | no | `<hr>`; Block Editor label: Separator |
| `core.heading` | basic | no | H1–H6; `typography_preset`; bindings on `text`. Block Editor enabled |
| `core.text` | basic | no | Escaped text by default; optional `inlines` for bold/italic/safe links. Block Editor label: Paragraph |
| `core.image` | media | no | MediaPicker / URL; `caption`; bindings via `media_id` / `src` |
| `core.button` | basic | no | Label + sanitized URL; variants use design-system button tokens; bindings on `label` / `href` |
| `core.icon` | media | no | Allow-listed SVG icons only. Visual-only |
| `core.gallery` | media | no | `media_ids[]`; responsive columns. Block Editor enabled |
| `core.video` | media | no | `self` URL or YouTube/Vimeo id embeds (no raw iframe HTML). Block Editor enabled |
| `core.alert` | basic | no | info/success/warning/danger; dismissible is display-only. Visual-only |
| `core.list` | basic | no | Ordered/unordered string items. Block Editor enabled |
| `core.quote` | basic | no | Blockquote + attribution + sanitized `cite`. Block Editor enabled |
| `core.navigation` | structure | no | Menu by location (or optional menu UUID); nested lists; `aria-current`. Visual-only |

### `core.navigation` settings

| Setting | Notes |
| --- | --- |
| `location` | `primary` / `footer` / `mobile` / `secondary` (preferred) |
| `menu_id` | Optional menu UUID override |
| `orientation` | `horizontal` \| `vertical` |
| `align` | `start` \| `center` \| `end` |
| `show_dropdowns` | Nested submenu lists when true |
| `aria_label` | Accessible `<nav>` label |

Resolved via `PublicNavigationResolver` / `NavigationRenderer`. Prefer locations over hardcoded menu UUIDs. Not a mega-menu system.

## Responsive behaviour

- Style groups remain the responsive surface (`desktop` base + `tablet` / `mobile` overrides).
- `core.grid` / `core.gallery` column settings are enriched into `layout.gridTemplateColumns` (including breakpoint overrides) by `WidgetStyleEnricher`.
- Spacer height and divider borders can also be overridden via styles.

## Design tokens

Use `$token:` references in styles (colors, spacing, radii, shadows, typography presets). Button variants resolve `buttons.{variant}.*` from the Global Design System when rendering.

## Marketplace widgets

Third-party widgets install as declarative `bhekor-widget-package` archives (see `docs/WIDGET-PACKAGES.md`). They register into the same `WidgetRegistry` / renderer pipeline and must not override `core.*` types.

## Limitations

- No form builder, e-commerce checkout, or arbitrary HTML/JS widgets.
- Marketplace widgets are declarative JSON only (no PHP/Rust/Go/JS execution).
- Icon set is fixed; no SVG upload.
- Video embeds are limited to YouTube/Vimeo ids or sanitized self-hosted URLs.
- Alert dismissible control does not ship client JavaScript.
- Internal `content_id` on buttons is reserved for future permalink resolution; use `href` for now.
