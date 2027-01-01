/**
 * Laravel flash-message adapter.
 *
 * Laravel controllers redirect with `->with('success', '...')` (or `error`,
 * `warning`, `info`). The Laravel Inertia middleware shares those session
 * values as the `flash` page prop. This adapter is the only Laravel-aware
 * piece; the core flash parser remains valid for any backend runtime that
 * produces the same generic shape.
 */
import { notifyFlash } from '../flash';
import { toast } from '../toast';
import type { ToastApi } from '../types';
import type { InertiaRouterLike } from './inertia';
import { installInertiaFlashNotifications, notifyFlashFromPageProps } from './inertia';

/**
 * Process Laravel flash data shaped as `{ success?, error?, warning?, info? }`.
 * Accepts the whole Inertia props object or the `flash` object directly.
 */
export function notifyLaravelFlash(input: unknown, api: ToastApi = toast): string[] {
    if (input !== null && typeof input === 'object' && 'flash' in (input as Record<string, unknown>)) {
        return notifyFlash((input as Record<string, unknown>).flash, api);
    }

    return notifyFlash(input, api);
}

/** Process the `flash` prop from the initial Inertia page. */
export function notifyLaravelFlashFromPageProps(props: Record<string, unknown> | undefined, api: ToastApi = toast): string[] {
    return notifyFlashFromPageProps(props, api);
}

/** Install the Laravel/Inertia flash bridge on an Inertia router instance. */
export function installLaravelFlashNotifications(router: InertiaRouterLike, api: ToastApi = toast): () => void {
    return installInertiaFlashNotifications(router, api);
}
