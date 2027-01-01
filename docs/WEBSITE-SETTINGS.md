# Website Settings

Centralized website-wide configuration for Branble CMS (single-site installation).

Distinct from user account settings under `/{admin_path}/settings/*` (profile, password, appearance).

CMS admin Inertia routes (including auth) live under a configurable prefix. Default: `/console` (for example `/console/dashboard`, `/console/login`).

## Domain

Namespace: `App\Domains\Settings`

| Area | Location |
| --- | --- |
| Model | `Models/Setting.php` |
| Registry | `Services/SettingsRegistry.php` |
| Service | `Services/SettingsService.php` |
| Site reset | `Services/SiteResetService.php` |
| Cache | `Services/SettingsCache.php` |
| Definitions | `Definitions/CoreWebsiteSettingsProvider.php` |
| Admin path | `Services/AdminPathResolver.php` |
| Contract | `Contracts/SettingsDefinitionProvider.php` |
| Permissions | `Permissions/SettingsPermissionProvider.php` |
| Policy | `Policies/SettingPolicy.php` |

HTTP adapters live under `App\Http` (API + Inertia admin controllers).

## Database

Table: `settings`

| Column | Purpose |
| --- | --- |
| `key` | Stable unique setting key (for example `general.site_name`) |
| `group` | Section key (`general`, `branding`, `seo`, `reading`, `security`) |
| `type` | Value type used for casting/presentation |
| `value` | JSON-encoded saved value (nullable) |
| timestamps | `created_at` / `updated_at` |

Only administrator-saved values are stored. Definitions, defaults, and validation live in the registry (code), not in the table.

No `site_id`. No secrets in this store — sensitive credentials require a separate protected mechanism (out of scope).

## Settings registration

Providers implement `SettingsDefinitionProvider` and are listed in `config/settings.php`:

```php
'definition_providers' => [
    CoreWebsiteSettingsProvider::class,
],
```

Registration rules:

- Idempotent: first definition for a key wins; re-boot does not duplicate.
- Re-registration never overwrites saved DB values.
- Unregistered keys cannot be written through the public Settings API.

### Future domains / extensions

1. Create a provider class implementing `SettingsDefinitionProvider`.
2. Append it to `config/settings.php` → `definition_providers`.
3. Use a dedicated group key and dotted setting keys (`{group}.{name}`).
4. Mark secrets with `'sensitive' => true` so API responses redact values.

## Supported groups and keys

### General

| Key | Type |
| --- | --- |
| `general.site_name` | string |
| `general.tagline` | string |
| `general.site_url` | url |
| `general.admin_email` | email |
| `general.timezone` | timezone |
| `general.locale` | locale |
| `general.date_format` | string |
| `general.time_format` | string |
| `general.week_starts_on` | enum (`Monday` / `Sunday` / `Saturday`) |

### Branding

| Key | Type |
| --- | --- |
| `branding.logo_media_id` | media_uuid |
| `branding.favicon_media_id` | media_uuid |

Media references use Media Library public UUIDs.

### SEO

| Key | Type |
| --- | --- |
| `seo.meta_title` | string (default SEO title) |
| `seo.title_separator` | string (default `\|`) |
| `seo.meta_description` | text |
| `seo.social_image_media_id` | media_uuid |
| `seo.organization_name` | string (structured-data identity) |
| `seo.indexable` | boolean |
| `seo.default_robots` | enum (`index,follow` / `index,nofollow` / `noindex,follow` / `noindex,nofollow`) |
| `seo.sitemap_enabled` | boolean |
| `seo.robots_additional` | text (sanitized Allow/Disallow/Crawl-delay lines) |

Content, content-type, taxonomy, and term SEO overrides remain owned by those domains. Global keys are resolved last in the SEO precedence chain (see Draft SEO specification).

### Reading

| Key | Type |
| --- | --- |
| `reading.homepage_display` | enum (`latest_posts`) |
| `reading.posts_per_page` | integer |
| `reading.default_category_term_id` | term_uuid |

Static homepage page assignment is deferred.

### Security

| Key | Type |
| --- | --- |
| `security.admin_path` | string (URL segment) |

Default: `console` (or `CMS_ADMIN_PATH` / `config('cms.admin_path')` when unset).

Rules:

- Lowercase single segment: `^[a-z0-9]+(?:-[a-z0-9]+)*$`, length 3–64
- Reserved segments are rejected (`api`, `admin`, `backend`, `login`, `media`, `pages`, …)
- Changing the value immediately affects login and all admin pages
- This is **URL obscurity only** — not a substitute for strong auth, BAC, HTTPS, or rate limiting
- After `php artisan route:cache`, run `php artisan route:clear` (or rebuild the cache) when the path changes so routes match the saved setting
- Public catch-all routes `/{type}` and `/{type}/{slug}` are registered **after** the admin prefix group in `routes/web.php`, and exclude the admin segment, so `/console/*` is never treated as a content-type URL

When `security.admin_path` changes, the Settings API response includes:

```json
{
  "meta": {
    "admin_path_changed": true,
    "admin_path": "secure-desk",
    "admin_base_url": "https://example.test/secure-desk",
    "admin_redirect_url": "https://example.test/secure-desk/website-settings/security"
  }
}
```

## BAC permissions

| Key | Ability |
| --- | --- |
| `settings.view` | Read settings catalogue / groups |
| `settings.update` | Update registered group values |
| `settings.manage` | Reset individual settings to defaults |
| `settings.site_reset` | Factory-reset the entire site (content, media, packages) |

Registered via `SettingsPermissionProvider` and synced by `IdentitySeeder` / `PermissionSynchronizer`. Administrators receive all permissions (`*`). Editors do **not** get `settings.site_reset`.

## API

Base: `/api/v1/settings` (session `auth:web`)

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/settings` | `settings.view` |
| GET | `/settings/{group}` | `settings.view` |
| PUT | `/settings/{group}` | `settings.update` |
| POST | `/settings/{key}/reset` | `settings.manage` |
| GET | `/settings/site-reset` | `settings.site_reset` |
| POST | `/settings/site-reset` | `settings.site_reset` |

`POST /settings/site-reset` requires body `{ "confirmation": "RESET SITE" }`. It clears posts/pages, menus, media, builder documents, custom types/taxonomies/terms, website settings (back to defaults), themes, extensions, and widget packages. Users, roles, permissions, and built-in Post/Page + Categories/Tags definitions are preserved.

Request body for PUT:

```json
{
  "values": {
    "general.site_name": "Acme"
  }
}
```

Responses use the shared success envelope. Setting payloads include label, description, type, effective value, default, `is_set`, `read_only`, and UI metadata. Sensitive values are returned as `null`.

## Admin UI

Inertia routes (prefixed by admin path; not user-account settings):

- `/{admin_path}/website-settings/general`
- `/{admin_path}/website-settings/branding`
- `/{admin_path}/website-settings/seo`
- `/{admin_path}/website-settings/reading`
- `/{admin_path}/website-settings/security`
- `/{admin_path}/website-settings/danger` (site factory reset; requires `settings.site_reset`)

Sidebar group **Settings** is gated by `settings.view`. Danger Zone appears when the user can reset the site.

Frontend:

- `resources/js/types/settings.ts`
- `resources/js/lib/settings-api.ts`
- `resources/js/lib/admin-url.ts`
- `resources/js/components/website-settings/*`
- `resources/js/pages/website-settings/*`

## Cache behaviour

- Cache key: `config('settings.cache_key')` (default `cms:website_settings`)
- Stores the full effective key → value map
- Invalidated on every successful group update and individual reset
- Defaults are merged when no saved row exists

## Public website identity

Guest clients read non-private General and Branding values from `GET /api/v1/public/site`:

- `site_name`, `tagline`, `site_url`
- `locale`, `html_lang`, `timezone`, `date_format`, `time_format`, `week_starts_on`
- `logo_url`, `favicon_url` when the Media Library file is publicly servable

Administrator email is never included. Framework SPA shells also receive the same payload on `window.__BHEKOR_THEME__.website`, set `<html lang>` from the saved locale, and use the site name as the document title.

The public Journal site uses that identity for the header name, tagline, logo, favicon, document language, masthead date/time, article timestamps, news week groupings (`week_starts_on`), and share URLs (`site_url`). Logo and favicon files must be public Media Library images.

## Known limitations

- No theme/plugin settings UI
- No secret/credential management UI
- Homepage static page selection deferred
- Sitemap / SEO analysis out of scope
- Multisite not supported
