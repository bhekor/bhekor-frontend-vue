# Navigation Management

Pragmatic DDD module for named menus, hierarchical menu items, and public menu locations.

## Domain ownership

| Concern | Owner |
| --- | --- |
| Menu definitions, items, location assignments | `App\Domains\Navigation` |
| Linked content records | `App\Domains\Content` (referenced by FK only) |
| Linked taxonomy terms | `App\Domains\Taxonomy` (referenced by FK only) |
| Public resolution / HTML | `App\Domains\Frontend\Services\PublicNavigationResolver` |
| Builder widget | `core.navigation` via Widget Registry + `NavigationRenderer` |

Navigation may reference content/terms by internal BIGINT ids while APIs expose public UUIDs. Permalinks are resolved at read/render time.

## Domain structure

```text
app/Domains/Navigation/
  Models/{Menu,MenuItem,MenuLocationAssignment}
  Services/NavigationWriter.php
  Support/MenuLocations.php
  Policies/MenuPolicy.php
  Permissions/NavigationPermissionProvider.php
```

## Tables

### `menus`

Named menus (`key`, `name`, `description`, legacy nullable `location`, `is_enabled`).

### `menu_location_assignments`

| Column | Notes |
| --- | --- |
| `location` | Unique location key (`primary`, `footer`, `mobile`, `secondary`) |
| `menu_id` | FK → menus, cascade delete |

One menu per location. One menu may be assigned to multiple locations.

### `menu_items`

Adds optional `term_id` for taxonomy destinations. Types: `content`, `taxonomy`, `external`, `custom`.

## Public locations

Core catalogue (always available):

| Key | Use |
| --- | --- |
| `primary` | Header / main navigation |
| `footer` | Footer links |
| `mobile` | Mobile-focused navigation |
| `secondary` | Utility / secondary nav |

Themes may declare additional locations in `theme.config.json` (`navigation_locations`). When a theme is active, `GET /api/v1/navigation/locations` returns the resolved catalogue (core + theme) and assignments are stored per-theme. Themes may also assign menus via `PUT`/`DELETE` `/api/v1/themes/{theme}/locations/{location}`.

Empty locations render an empty safe state.

## Public resolution

`PublicNavigationResolver`:

- Resolves by location (assignments, with legacy `menus.location` fallback)
- Builds nested trees without N+1
- Omits disabled/unpublished/deleted/unsafe destinations
- Marks `current` from the request path
- Caches per menu with versioned invalidation

Theme Builder templates should use `core.navigation` with a location. The public composer injects primary navigation only when templates do not already include `core.navigation`.

## Widget (`core.navigation`)

Settings: `location`, optional `menu_id`, `orientation`, `align`, `show_dropdowns`, `aria_label`.

Semantic `<nav>` markup with nested lists, `aria-current="page"`, and keyboard-friendly links (no arbitrary JS).

## API (`/api/v1`)

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/navigation/locations` | `navigation.view` |
| PUT | `/navigation/locations/{key}` | `navigation.update` (`menu_id`) |
| DELETE | `/navigation/locations/{key}` | `navigation.update` |
| … | existing menu/item routes | unchanged |

## Admin UI

- `/navigation` — menus list + location assignment panel
- `/navigation/{uuid}` — item editor (content, taxonomy, URLs, hierarchy/reorder)

## Known limitations

- No mega-menu designer or complex mobile drawer JS
- Taxonomy items use term UUID input (picker polish deferred)
