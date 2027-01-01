# Admin UI Components

Reusable Vue components under `resources/js/components/ui/` for Branble CMS admin screens.

These components are designed to match the approved Posts/Dashboard visual language (violet accents, soft borders, `rounded-[10px]` controls) while remaining usable on other pages via `class` overrides.

## Catalog

| Component | Path | Purpose |
| --- | --- | --- |
| `Select` | `ui/select` | Custom dropdown (trigger + panel), not a native OS select |
| `Tabs` | `ui/tabs` | Segmented tabs with optional count badges |
| `Pagination` | `ui/pagination` | Previous/next + page window control |
| `Badge` / `StatusBadge` | `ui/badge` | Pills and editorial status indicators |
| `ConfirmDialog` | `ui/confirm-dialog` | Confirm / cancel modal for consequential actions |
| `EmptyState` / `LoadingState` | `ui/empty-state` | Empty and loading list placeholders |
| `FilterBar` / `SearchField` | `ui/filter-bar` | Filter toolbar shell and search input |
| `DataTable` / `DataGrid` | `ui/data-table` | Table and card-grid shells |
| `Checkbox` | `ui/checkbox` | Themed checkbox with violet checked/indeterminate states |
| `Skeleton` / `ContentListSkeleton` | `ui/skeleton` | Shimmer placeholders for Posts/Pages list and grid loading |
| Existing primitives | `ui/button`, `ui/input`, `ui/textarea`, `ui/dialog`, `ui/breadcrumb`, … | Shared shadcn-vue building blocks |

## Design rules

- Prefer extending these components over one-off markup for new screens.
- Do not change the locked Posts page appearance when adopting a shared component; pass the same Tailwind classes the page already uses.
- Keep components independent of a particular backend runtime; they only accept props and emit events.
- Document props and important behaviour in each component’s script header comment.

## Posts page note

`PostsManagement.vue` preserves its approved markup and styling. Behaviour is wired through the Content API (`listContents`, `publishContent`, `deleteContent`, `restoreContent`) with server-side `category`, `tag`, `author`, `q`, `sort`, `deleted`, and `include_counts` filters. Import/Export remain disabled until a dedicated feature ships.
