import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFlashNotifier, normalizeFlash, notifyFlash } from '../flash';
import { apiErrorMessage, normalizeApiError, notifyApiError, notifyApiSuccess, withApiNotification } from '../integrations/api';
import type { InertiaNavigateEventLike, InertiaRouterLike } from '../integrations/inertia';
import { installInertiaFlashNotifications, notifyFlashFromPageProps } from '../integrations/inertia';
import { installLaravelFlashNotifications, notifyLaravelFlash, notifyLaravelFlashFromPageProps } from '../integrations/laravel';
import { NotificationManager } from '../manager';
import { createToast } from '../toast';

describe('flash normalisation', () => {
    it('normalises strings, arrays and object entries', () => {
        expect(
            normalizeFlash({
                success: 'Settings saved successfully.',
                error: ['First failure', 'Second failure'],
                warning: { title: 'Heads up', message: 'Storage is almost full' },
                info: { title: 'Only a title' },
                ignored: 'not a notification type',
            }),
        ).toEqual([
            { type: 'success', message: 'Settings saved successfully.', title: undefined },
            { type: 'error', message: 'First failure', title: undefined },
            { type: 'error', message: 'Second failure', title: undefined },
            { type: 'warning', message: 'Storage is almost full', title: 'Heads up' },
            { type: 'info', message: 'Only a title', title: undefined },
        ]);
    });

    it('returns an empty list for invalid payloads', () => {
        expect(normalizeFlash(null)).toEqual([]);
        expect(normalizeFlash('oops')).toEqual([]);
        expect(normalizeFlash({ success: '   ', error: [] })).toEqual([]);
    });

    it('displays flash messages through the toast API and deduplicates repeats', () => {
        const manager = new NotificationManager({ animations: false });
        const toast = createToast(manager);

        const ids = notifyFlash({ success: 'Saved', warning: 'Careful' }, toast);
        expect(ids).toHaveLength(2);
        expect(manager.getVisible().map((n) => n.type)).toEqual(['success', 'warning']);

        notifyFlash({ success: 'Saved', warning: 'Careful' }, toast);
        expect(manager.getVisible()).toHaveLength(2);
    });

    it('binds a flash notifier to a custom API', () => {
        const manager = new NotificationManager({ animations: false });
        const notifier = createFlashNotifier(createToast(manager));
        notifier({ info: 'Update available' });
        expect(manager.getVisible()[0]).toMatchObject({ type: 'info', message: 'Update available' });
    });
});

describe('Laravel and Inertia flash adapters', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('accepts either the Inertia props object or the flash object itself', () => {
        const manager = new NotificationManager({ animations: false });
        const toast = createToast(manager);

        notifyLaravelFlash({ flash: { success: 'Saved via props' } }, toast);
        notifyLaravelFlash({ error: 'Direct error' }, toast);

        expect(manager.getVisible().map((n) => n.message)).toEqual(['Saved via props', 'Direct error']);
    });

    it('reads flash from the initial Inertia page props', () => {
        const manager = new NotificationManager({ animations: false });
        const toast = createToast(manager);

        notifyLaravelFlashFromPageProps({ flash: { success: 'Initial page' } }, toast);
        expect(manager.getVisible()[0]).toMatchObject({ type: 'success', message: 'Initial page' });

        notifyFlashFromPageProps({ flash: { info: 'Generic runtime' } }, toast);
        expect(manager.getVisible().map((n) => n.message)).toEqual(['Initial page', 'Generic runtime']);
    });

    it('subscribes to Inertia navigations and unsubscribes cleanly', () => {
        const manager = new NotificationManager({ animations: false });
        const toast = createToast(manager);
        let handler: ((event: InertiaNavigateEventLike) => void) | null = null;
        const off = vi.fn();
        const router: InertiaRouterLike = {
            on: (_event, callback) => {
                handler = callback;
                return off;
            },
        };

        const unsubscribe = installInertiaFlashNotifications(router, toast);
        expect(handler).not.toBeNull();
        handler!({ detail: { page: { props: { flash: { success: 'Redirected' } } } } });
        expect(manager.getVisible()[0]).toMatchObject({ type: 'success', message: 'Redirected' });

        unsubscribe();
        expect(off).toHaveBeenCalledTimes(1);
    });

    it('Laravel installer delegates to the Inertia bridge', () => {
        const manager = new NotificationManager({ animations: false });
        const toast = createToast(manager);
        let handler: ((event: InertiaNavigateEventLike) => void) | null = null;
        const router: InertiaRouterLike = {
            on: (_event, callback) => {
                handler = callback;
                return () => undefined;
            },
        };

        installLaravelFlashNotifications(router, toast);
        handler!({ detail: { page: { props: { flash: { warning: 'Theme compatibility warning' } } } } });
        expect(manager.getVisible()[0]).toMatchObject({ type: 'warning', message: 'Theme compatibility warning' });
    });
});

describe('API notification helpers', () => {
    let manager: NotificationManager;
    let toast: ReturnType<typeof createToast>;

    beforeEach(() => {
        vi.useFakeTimers();
        manager = new NotificationManager({ animations: false });
        toast = createToast(manager);
    });

    afterEach(() => {
        manager.clear();
        vi.useRealTimers();
    });

    it('maps API and network errors to user-facing messages', () => {
        expect(apiErrorMessage({ status: 401, message: 'Unauthenticated.' })).toMatch(/session has expired/i);
        expect(apiErrorMessage({ status: 403, message: 'Forbidden action.' })).toBe('Forbidden action.');
        expect(apiErrorMessage({ status: 403 })).toMatch(/do not have permission/i);
        expect(apiErrorMessage({ status: 404 })).toMatch(/could not be found/i);
        expect(apiErrorMessage({ status: 409 })).toMatch(/changed elsewhere/i);
        expect(apiErrorMessage({ status: 500, message: 'SQLSTATE secret' })).toMatch(/server could not complete/i);
        expect(apiErrorMessage(new TypeError('Failed to fetch'))).toMatch(/network error/i);
        expect(apiErrorMessage({ message: 'Custom failure' })).toBe('Custom failure');
        expect(apiErrorMessage({})).toBe('Something went wrong. Please try again.');
    });

    it('detects validation errors', () => {
        expect(normalizeApiError({ status: 422, message: 'Invalid', fields: [{ field: 'title', message: 'Required' }] })).toMatchObject({
            isValidation: true,
            isNetwork: false,
        });
        expect(normalizeApiError(new TypeError('Failed to fetch'))).toMatchObject({ isNetwork: true, isValidation: false });
    });

    it('does not toast validation errors by default so inline field errors stay primary', () => {
        const shown = notifyApiError(
            { status: 422, message: 'The title field is required.', fields: [{ field: 'title', message: 'Required' }] },
            { api: toast },
        );
        expect(shown).toBe(false);
        expect(manager.getVisible()).toHaveLength(0);
    });

    it('can opt into toasting validation errors explicitly', () => {
        const shown = notifyApiError(
            { status: 422, message: 'The title field is required.', fields: [{ field: 'title', message: 'Required' }] },
            { api: toast, toastValidation: true },
        );
        expect(shown).toBe(true);
        expect(manager.getVisible()[0]).toMatchObject({ type: 'error', message: 'The title field is required.' });
    });

    it('shows error toasts for server and network failures and deduplicates repeats', () => {
        notifyApiError({ status: 500, message: 'SQLSTATE secret' }, { api: toast, dedupeKey: 'save' });
        notifyApiError({ status: 500, message: 'SQLSTATE secret' }, { api: toast, dedupeKey: 'save' });
        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0].message).toMatch(/server could not complete/i);

        notifyApiError(new TypeError('Failed to fetch'), { api: toast, dedupeKey: 'network' });
        expect(manager.getVisible().map((n) => n.message)).toEqual([
            'The server could not complete the request. Please try again.',
            'Network error. Check your connection and try again.',
        ]);
    });

    it('shows explicit success notifications', () => {
        notifyApiSuccess('Saved', {}, toast);
        expect(manager.getVisible()[0]).toMatchObject({ type: 'success', message: 'Saved' });
    });

    it('withApiNotification shows success and returns the original value', async () => {
        await expect(
            withApiNotification(Promise.resolve({ id: 'page-1' }), {
                success: (value) => `Page ${value.id} published`,
                error: 'Unable to publish page',
                api: toast,
            }),
        ).resolves.toEqual({ id: 'page-1' });
        expect(manager.getVisible()[0]).toMatchObject({ type: 'success', message: 'Page page-1 published' });
    });

    it('withApiNotification toasts failures and rethrows', async () => {
        const failure = { status: 500, message: 'Boom' };
        await expect(
            withApiNotification(Promise.reject(failure), {
                success: 'Saved',
                error: 'Unable to save changes',
                api: toast,
            }),
        ).rejects.toBe(failure);
        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0].message).toMatch(/server could not complete/i);
    });

    it('withApiNotification keeps validation errors inline and rethrows', async () => {
        const failure = { status: 422, message: 'Invalid', fields: [{ field: 'title', message: 'Required' }] };
        await expect(
            withApiNotification(Promise.reject(failure), {
                success: 'Saved',
                error: 'Unable to save',
                api: toast,
            }),
        ).rejects.toBe(failure);
        expect(manager.getVisible()).toHaveLength(0);
    });

    it('withApiNotification loading lifecycle updates the loading toast on success', async () => {
        await withApiNotification(
            Promise.resolve('ok'),
            {
                success: 'Saved',
                error: 'Failed',
                api: toast,
            },
            { loading: 'Saving...' },
        );

        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0]).toMatchObject({ type: 'success', message: 'Saved', duration: 4000 });
    });

    it('withApiNotification loading lifecycle dismisses the loading toast for inline validation errors', async () => {
        const failure = { status: 422, message: 'Invalid', fields: [{ field: 'title', message: 'Required' }] };
        await expect(
            withApiNotification(
                Promise.reject(failure),
                {
                    success: 'Saved',
                    error: 'Unable to save',
                    api: toast,
                },
                { loading: 'Saving...' },
            ),
        ).rejects.toBe(failure);
        expect(manager.getVisible()).toHaveLength(0);
    });
});
