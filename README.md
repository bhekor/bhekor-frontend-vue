# Branble Vue administration

Vue uses framework-independent domain clients and types in `packages/admin-core/src` via local re-exports. Keep component and lifecycle code in this adapter. Run both suites after shared contract changes. See [React verification](../../docs/REACT-FEATURE-PARITY.md).

Laravel now selects this application by default. See the [integration guide](../../docs/ADMIN-FRONTENDS.md) for the active paths and commands. This directory is the authoritative Vue source. The former Laravel-hosted copy was removed after integration verification.

## Historical copy report

The inventory below describes the initial copy from `96ec7db` before integration. Since then, the HTTP client, API envelope types, shortcut styling and notification engine have moved into `packages/admin-core`. Local re-exports preserve existing imports. Vue-specific adapters remain here.

## Copy inventory

478 files came from the PHP application. Of those, 469 are byte-identical. All Vue single-file components, composables, tests, CSS, images and the font catalog are unchanged.

| Area | Contents |
| --- | --- |
| resources/js | 432 files including 84 Vue page modules, 216 component SFCs, 9 layout SFCs, composables, utilities, types, shared notifications and 13 test files |
| resources/css and resources/data | Application CSS, public shortcut stylesheet and Google Fonts catalog. Manrope comes from the locked @fontsource package |
| public | 16 images and three icon/logo files |
| docs | 12 reference documents covering administration, content, builder, widgets, media, navigation, design, notifications and settings. Paths in historical examples refer to the original checkout |
| scripts | Shared UI contract check |
| Project root | npm manifest and lock, Vite, Vitest, TypeScript, Tailwind, ESLint, Prettier, EditorConfig and component generator configuration |

The new .gitignore, .env.example and this report are local additions. Tests keep their inline fixtures. No separate Vue fixture directory was required.

## Verification and readiness

| Check | Result |
| --- | --- |
| npm ci --offline --no-audit --no-fund | 509 packages installed. All retained lockfile versions match the source lock |
| npm run typecheck | Passed |
| npm test | 113 tests passed across 13 files. The previous combined suite had 120 tests including seven React-only tests |
| npm run check:shared-ui | Passed |
| npm run build | Passed. Both entry keys match the original. All 347 manifest records have valid output and import references |
| Vite module audit | All 83 admin page modules present in the compiled graph, including the shared Customize chunk. No old backend or React runtime modules found |
| Development transforms | Entry, Dashboard, both CSS inputs and the copied onboarding WebsiteSetup page passed. The original resolver intentionally excludes onboarding |
| Working tree | All changes confined to apps/frontend-vue |

The original node_modules contains newer packages than its committed lock, including Vue 3.5.48 and Inertia 2.3.29. The independent install used locked Vue 3.5.13 and Inertia 2.0.3. The build warned about stale Browserslist data and chunks over 500 kB. No upgrades were performed.

## Repository reference inventory

Tracked files at the source revision containing resources/js, resources/css, frontend-vue or explicit backend frontend-tooling paths. This includes historical documentation, generated snapshots and local application paths alongside integration points. Some references will remain valid after migration.

- `.cursor/rules/shared-ui-primitives.mdc`
- `.cursor/rules/ui-components.mdc`
- `.github/workflows/lint.yml`
- `.github/workflows/tests.yml`
- `MASTER-ARCHITECTURE.md`
- `apps/backend-php/.prettierignore`
- `apps/backend-php/app/Domains/Onboarding/BundledFrontend.php`
- `apps/backend-php/components.json`
- `apps/backend-php/docs/ADMIN-UI-COMPONENTS.md`
- `apps/backend-php/docs/CONTENT-ADMIN-UI.md`
- `apps/backend-php/docs/CORE-WIDGET-LIBRARY.md`
- `apps/backend-php/docs/IDENTITY-ACCESS-CONTROL.md`
- `apps/backend-php/docs/NOTIFICATIONS.md`
- `apps/backend-php/docs/WEBSITE-SETTINGS.md`
- `apps/backend-php/docs/ai-configuration.md`
- `apps/backend-php/eslint.config.js`
- `apps/backend-php/resources/views/app.blade.php`
- `apps/backend-php/resources/views/dashboard-shortcut.blade.php`
- `apps/backend-php/scripts/check-shared-ui.mjs`
- `apps/backend-php/storage/framework/login.html`
- `apps/backend-php/storage/framework/media.html`
- `apps/backend-php/tailwind.config.js`
- `apps/backend-php/tests/Feature/OnboardingTest.php`
- `apps/backend-php/tsconfig.json`
- `apps/backend-php/vite.config.ts`
- `apps/backend-php/vitest.config.ts`
- `apps/frontend-react/resources/css/dashboard-shortcut.css`
- `apps/frontend-react/resources/js/app.tsx`
- `apps/frontend-react/resources/js/components/NotificationBell.tsx`
- `apps/frontend-react/resources/js/pages/auth/ForgotPassword.tsx`
- `apps/frontend-react/resources/js/pages/auth/Login.tsx`
- `apps/frontend-react/resources/js/pages/auth/VerifyEmail.tsx`
- `apps/frontend-react/tests/dashboard.test.tsx`
- `apps/frontend-react/tests/login.test.tsx`
- `apps/frontend-react/tsconfig.json`
- `apps/frontend-react/vite.config.ts`
- `docs/CLEANUP-AUDIT.md`
- `docs/DEMO-CONTENT-IMPORT-AUDIT.md`
- `docs/PAGE-EDITOR-INTEGRATION.md`
- `docs/THEME-CUSTOMIZER-ARCHITECTURE-REVIEW.md`
- `docs/installer-audit/01-existing.md`
- `docs/installer-audit/02-reactivity.md`
- `docs/installer-audit/03-dependencies.md`
- `docs/installer-audit/06-structure.md`
- `specs/themes/THEME-DEVELOPMENT-ARCHITECTURE-AUDIT.md`
- `specs/themes/VUE-REACT-THEME-INTEGRATION-DESIGN.md`
