# Shared admin UI (`components/ui`)

This folder is the **shared design system** for the Laravel admin (Posts, Dashboard, Create/Edit content, Identity, etc.).

## Do not

- Restyle `Input`, `Select`, `Button`, or other primitives here to fix one page.
- Change root layout defaults (e.g. Select `inline-flex` → `flex w-full`) unless the change is an intentional, approved cross-app design update.

## Do

- Override appearance from the consuming page with `class` / `contentClass`.
- Add feature-specific chrome under `components/content/`, `components/media/`, etc.
- Add new optional props (`size`, `variant`) when a shared need is real — keep existing defaults stable.

Incident reminder: changing shared Input/Select defaults for Create Post previously broke the Posts page filter layout. Page work must stay page-scoped.

## Post editor UI

Create and Edit render `PostWorkspace.vue` inside AppLayout: the Gutenberg-style `PostEditor.vue` (`variant="embedded"`) on top, with SEO, custom fields, revisions and workflow cards below. True fullscreen (`PostEditor variant="fullscreen"`, `?editor=1`) is opt-in on Edit only. Extend the workspace for metadata tools and PostEditor for the block canvas.
