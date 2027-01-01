# Admin page header convention

`AppSidebarLayout` renders one shared `DashboardTopbar` based on `/console/dashboard`. Use `AppLayout` for standard admin pages. Keep page titles, filters, and page actions in the content.

```vue
<AppLayout>
    <!-- Page content -->
</AppLayout>
```

Pass `:breadcrumbs="breadcrumbs"` for an optional trail below the shared bar. Avoid repeating the trail in the page title. Keep global actions in `DashboardTopbar` and navigation search entries in `useDashboardNavigation`. The full-screen builder editor and theme customizer keep their own headers.
