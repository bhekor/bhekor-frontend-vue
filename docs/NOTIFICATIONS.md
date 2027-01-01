# Toast Notification System

Centralized, framework-independent toast notifications shared by the Branble CMS
Vue and React frontends.

## Architecture

```
packages/admin-core/src/notifications/
├── types.ts                 # Framework-independent contracts
├── config.ts                # Defaults + config merging
├── manager.ts               # Queue, timers, lifecycle, dedupe, subscriptions
├── toast.ts                 # Typed toast API bound to the shared manager
├── flash.ts                 # Backend-independent flash normalisation
├── index.ts                 # Public entry point (`@/shared/notifications`)
├── ui/classes.ts            # Shared visual class maps (no framework code)
├── styles/toast.css         # Animations, reduced-motion support
├── integrations/
│   ├── api.ts               # Explicit opt-in API success/error helpers
│   ├── inertia.ts           # Inertia router/page-props flash bridge
│   └── laravel.ts           # Laravel session flash adapter
```

Vue uses `apps/frontend-vue/resources/js/shared/notifications/vue`. React uses `apps/frontend-react/resources/js/notifications`.

The core never imports Vue, React, DOM APIs, Laravel or Inertia. Both adapters
render the same classes from `ui/classes.ts` and read state from the same
`NotificationManager` singleton, so configuration, queueing and lifecycle
behaviour cannot drift between frameworks.

### Lifecycle

1. `toast.*` calls `NotificationManager.show()` which creates a unique ID and
   places the notification in the FIFO queue (after applying deduplication).
2. Queued notifications are promoted into visible slots up to `maxVisible`.
3. Each visible notification gets an auto-dismiss timer based on its type
   default or per-toast `duration`. `duration: 0` is persistent.
4. Hover/focus pauses the timer (`pauseOnHover`); leaving resumes from the
   remaining time.
5. Dismissal or expiry plays the exit transition (`animations`, `exitDuration`)
   and frees the slot for the next queued notification.
6. If every visible slot is occupied by persistent notifications, the oldest
   persistent toast is evicted when a new toast arrives so the queue can never
   be blocked permanently. When the queue exceeds `maxQueue`, the oldest queued
   item is dropped.

## Configuration

Defaults (`DEFAULT_NOTIFICATION_CONFIG`):

| Option              | Default      | Notes                                                                                 |
| ------------------- | ------------ | ------------------------------------------------------------------------------------- |
| `position`          | `top-right`  | `top-right`, `top-left`, `top-center`, `bottom-right`, `bottom-left`, `bottom-center` |
| `mobilePosition`    | `top-center` | Used below the `640px` breakpoint                                                     |
| `durations.success` | `4000` ms    | `0` = persistent                                                                      |
| `durations.info`    | `5000` ms    |                                                                                       |
| `durations.warning` | `6000` ms    |                                                                                       |
| `durations.error`   | `7000` ms    |                                                                                       |
| `maxVisible`        | `5`          | Minimum `1`                                                                           |
| `maxQueue`          | `50`         | Oldest queued dropped on overflow                                                     |
| `pauseOnHover`      | `true`       | Pointer and keyboard focus                                                            |
| `showCloseButton`   | `true`       | Can be overridden per toast via `dismissible`                                         |
| `showProgress`      | `true`       | Can be overridden per toast via `showProgress`                                        |
| `animations`        | `true`       | Disabled automatically with `prefers-reduced-motion`                                  |
| `exitDuration`      | `180` ms     | Exit transition duration                                                              |

Override configuration once at application bootstrap (or at runtime):

```ts
import { configureNotifications } from '@/shared/notifications';

configureNotifications({
    position: 'bottom-right',
    mobilePosition: 'bottom-center',
    maxVisible: 4,
    maxQueue: 25,
    durations: { error: 9000 },
});
```

## Usage

Vue re-exports the API as shown below. In React use `@core/notifications`.

```ts
import { toast } from '@/shared/notifications';
```

### Typed helpers

```ts
const id = toast.success('Settings saved');
toast.error('Could not publish the page', { title: 'Publish failed' });
toast.warning('This draft has unsaved changes');
toast.info('Update check started');

// Persistent notification (stays until dismissed)
toast.info('Upload in progress…', { duration: 0 });
```

Every helper returns the notification ID:

```ts
const id = toast.info('Connecting…', { duration: 0 });
toast.update(id, { type: 'success', message: 'Connected' });
toast.dismiss(id);
```

### Full `show` options

```ts
toast.show({
    type: 'success',
    title: 'Post published',
    message: '“Launch notes” is now live.',
    duration: 5000,
    action: {
        label: 'View post',
        onClick: () => {
            window.open('/blog/launch-notes', '_blank');
        },
    },
    dismissible: true,
    showProgress: true,
    dedupeKey: 'post-published:launch-notes',
});
```

- **Actions**: rendered as accessible buttons; `dismissOnClick` defaults to
  `true`.
- **Deduplication**: pass `dedupeKey` to refresh an existing visible/queued
  notification instead of stacking duplicates. Passing `id` to `toast.show`
  updates that notification in place.
- **Persistent notifications**: `duration: 0` never auto-dismisses.

### Promise helper

```ts
const result = await toast.promise(saveDocument(), {
    loading: 'Saving document…',
    success: (doc) => `“${doc.title}” saved.`,
    error: 'Could not save the document.',
});
```

The loading toast is persistent and reused for success/error, so it can never
be left behind. The original promise value is returned and rejections are
rethrown.

### Dismiss all

```ts
toast.dismissAll();
```

`notificationManager.clear()` removes everything immediately without exit
animations. `notificationManager.reset()` also restores default configuration.

### Advanced manager access

For tests or embedded contexts, create an isolated manager:

```ts
import { createToast, NotificationManager } from '@/shared/notifications';

const manager = new NotificationManager({ maxVisible: 2 });
const localToast = createToast(manager);

const unsubscribe = manager.subscribe((snapshot) => {
    console.log(snapshot.visible, snapshot.queued);
});
unsubscribe();
```

## Framework setup

### Vue 3 + Inertia (current admin app)

`apps/frontend-vue/resources/js/app.ts` mounts the container once next to the Inertia root:

```vue
<script setup lang="ts">
import ToastContainer from '@/shared/notifications/vue/ToastContainer.vue';
</script>

<template>
    <App />
    <ToastContainer />
</template>
```

Then use `toast` anywhere:

```vue
<script setup lang="ts">
import { toast } from '@/shared/notifications';

async function save() {
    await api.save();
    toast.success('Saved.');
}
</script>
```

Optional Composition API helpers from `@/shared/notifications/vue`:
`useNotifications()` returns a reactive snapshot, `useToast()` returns
`{ toast, manager, dismiss, dismissAll }`.

### React

Wrap the root once with `ToastProvider` (which mounts `ToastContainer`), and
import optional styles:

```tsx
import { ToastProvider } from './notifications/ToastProvider';
import '@core/notifications/styles/toast.css';

export function Root({ children }: { children: React.ReactNode }) {
    return <ToastProvider>{children}</ToastProvider>;
}
```

```tsx
import { toast } from '@core/notifications';

export function SaveButton() {
    return (
        <button
            onClick={async () => {
                await save();
                toast.success('Saved.');
            }}
        >
            Save
        </button>
    );
}
```

The React adapter uses inline SVG icons and `useSyncExternalStore`, so it does
not require the Vue icon package.

## Backend integration

### Laravel / Inertia flash

`HandleInertiaRequests::share()` exposes session flash values (`success`,
`error`, `warning`, `info`) as the shared `flash` prop:

```php
public function share(Request $request): array
{
    return array_merge(parent::share($request), [
        // ...
        'flash' => [
            'success' => fn () => $request->session()->get('success'),
            'error' => fn () => $request->session()->get('error'),
            'warning' => fn () => $request->session()->get('warning'),
            'info' => fn () => $request->session()->get('info'),
        ],
    ]);
}
```

Controllers can then simply redirect with flash data:

```php
return redirect()
    ->route('admin.posts.index')
    ->with('success', 'Post published.')
    ->with('info', 'Cache cleared.');
```

On the frontend, `app.ts` calls `notifyLaravelFlashFromPageProps()` for the
initial page and on every Inertia `navigate` event, so flash messages survive
redirects and full page loads. Flash strings, arrays and `{ title, message }`
objects are supported. `status` flash props used by authentication flows are
handled by the auth pages, which show success toasts for reset-link and
verification-link statuses.

For React/Inertia, install the same bridge:

```tsx
import { router } from '@inertiajs/react';
import { installLaravelFlashNotifications } from '@/shared/notifications';

const uninstall = installLaravelFlashNotifications(router);
```

`notifyFlash(input)` and `normalizeFlash(input)` are backend-independent and
can be reused by Rust/Go/plugin backends producing the same generic shape.

### Explicit API notifications

API toasts are **opt-in** — no global fetch interceptor auto-toasts every
response. Keep inline field validation as the primary feedback:

```ts
import { notifyApiError, toast } from '@/shared/notifications';
import { ApiClientError } from '@/lib/api';

try {
    await publishPost(id);
    toast.success('Post published.');
} catch (err) {
    // 422 validation errors are skipped by default; inline field errors remain.
    notifyApiError(err, { fallback: 'Publish failed.', dedupeKey: 'post-publish' });
}
```

`notifyApiError()` understands `ApiClientError` (`status`, `code`, `fields`)
and plain network errors, maps common status codes to readable copy, and dedupes
repeated failures. Pass `toastValidation: true` only when a specific workflow
has no inline validation UI.

For a combined operation with optional loading state:

```ts
import { withApiNotification } from '@/shared/notifications';

const saved = await withApiNotification(() => updateSettingsGroup('general', values), {
    success: 'Settings saved.',
    error: 'Unable to save settings.',
    errorTitle: 'Save failed',
    dedupeKey: 'settings-save',
});
```

`withApiNotification` always rethrows the original error, preserves inline
validation by default, and uses the shared promise lifecycle when a `loading`
message is supplied.

### CMS workflow coverage

Toasts are wired at mutation boundaries across the existing admin modules:

- **Posts content type** — list publish/trash/restore and bulk actions; editor
  draft save/create, publish, schedule, preview errors, clipboard feedback;
  workspace SEO/field saves, editorial workflow actions, delete, revision
  restore and inspect/restore failures; taxonomy quick-create in the editor.
  API validation errors remain inline and do not produce duplicate toasts.
- **Pages and other content** — list bulk actions, editor save/publish/schedule,
  workflow transitions, delete/restore, unsaved-change guards.
- **Media** — upload success/error, selected delete/restore.
- **Themes** — activation/deactivation/update/reset, child-theme creation,
  starter import/rollback, demo import, template parts and content areas,
  theme installation.
- **Page Builder & Theme Builder** — document create/save/publish/delete,
  revision restore, component publish/restore, template create/save/assignments,
  design-system save/reset, widget package install/activate/deactivate/uninstall.
- **Extensions & Marketplace** — install/inspect, activate/deactivate/uninstall,
  permission approvals, listing create/update/publish/unpublish, version
  registration/validation, marketplace install preview/setup states.
- **Users, Roles & Access** — user create/update/activate/deactivate, role
  update/permissions/delete, user role and direct-permission sync.
- **Website Settings** — group save/reset, export/import, global reset, danger
  zone site reset, unavailable-section notices.
- **Auth** — reset-link and verification-link statuses, magic-link notice.
  Inline validation remains inline (no duplicate validation toasts).

Existing inline banners and field errors are intentionally preserved.

## Accessibility

- `role="status"` with `aria-live="polite"` for success/info/warning and
  `role="alert"` / `aria-live="assertive"` for errors (announced without
  stealing focus).
- Close and action buttons are keyboard-accessible with visible focus styles
  and a descriptive `aria-label` on the close button.
- Hover and keyboard focus pause timers (`pauseOnHover`); `Escape` dismisses a
  focused toast.
- `prefers-reduced-motion` disables transitions; `animations: false` does the
  same programmatically.
- Responsive container positions: full-width with viewport margins below the
  `sm` breakpoint, mobile defaulting to `top-center`, then anchored to the
  configured desktop position.
- Failed callbacks/timers are cleaned up; subscribers are wrapped so a faulty
  adapter cannot break the pipeline.

## Security

- All titles, messages and action labels are rendered as plain text
  (`{{ }}`/React text nodes); there is no `v-html` or
  `dangerouslySetInnerHTML` path.
- Callbacks are invoked only on explicit user activation.
- IDs are generated internally; explicit IDs are bounded to existing records.
- Timers, exit timers and listeners are cleared on dismiss/clear/unmount.

## Testing

Run `npm test` in each frontend. Vue and core tests live in `apps/frontend-vue/resources/js/shared/notifications/__tests__/`. React adapter tests live in `apps/frontend-react/tests/react-adapter.test.tsx`. Tests cover queue
ordering, max-visible/max-queue limits, persistent-slot eviction, timers/pause/
resume, dedupe, actions, promise lifecycle, flash parsing, API error mapping and
validation suppression, Vue rendering/interactions, React provider/hooks and
cleanup.
