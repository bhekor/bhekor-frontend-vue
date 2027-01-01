/**
 * Inertia.js flash-message bridge.
 *
 * Framework-independent: accepts any router exposing Inertia's `on(event, cb)`
 * contract so both the Vue and React Inertia adapters can reuse it. The
 * Laravel adapter (`integrations/laravel.ts`) maps the Laravel session flash
 * keys into this generic `props.flash` shape.
 */
import { notifyFlash } from '../flash';
import { toast } from '../toast';
import type { ToastApi } from '../types';

/** Minimal Inertia page shape needed for flash handling. */
export interface InertiaPageLike {
    props: Record<string, unknown>;
}

/** Minimal navigate event emitted by Inertia's router. */
export interface InertiaNavigateEventLike {
    detail: {
        page: InertiaPageLike;
    };
}

/** Minimal router contract (satisfied by `@inertiajs/vue3` and `@inertiajs/react`). */
export interface InertiaRouterLike {
    on(event: 'navigate', callback: (event: InertiaNavigateEventLike) => void): () => void;
}

/** Display flash notifications found on an Inertia page's shared props. */
export function notifyFlashFromPageProps(props: Record<string, unknown> | undefined, api: ToastApi = toast): string[] {
    if (!props || typeof props !== 'object') {
        return [];
    }

    return notifyFlash(props.flash, api);
}

/**
 * Subscribe to Inertia navigations and show flash notifications automatically.
 * Returns an unsubscribe function. Call `notifyFlashFromPageProps` once with the
 * initial page props at boot so the first rendered page is covered too.
 */
export function installInertiaFlashNotifications(router: InertiaRouterLike, api: ToastApi = toast): () => void {
    return router.on('navigate', (event) => {
        notifyFlashFromPageProps(event.detail.page.props, api);
    });
}
