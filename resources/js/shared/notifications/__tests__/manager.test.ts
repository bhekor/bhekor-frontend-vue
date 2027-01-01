import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_NOTIFICATION_CONFIG, mergeNotificationConfig } from '../config';
import { NotificationManager } from '../manager';
import { createToast } from '../toast';

describe('notification configuration', () => {
    it('exposes the documented defaults', () => {
        expect(DEFAULT_NOTIFICATION_CONFIG.position).toBe('top-right');
        expect(DEFAULT_NOTIFICATION_CONFIG.mobilePosition).toBe('top-center');
        expect(DEFAULT_NOTIFICATION_CONFIG.durations).toEqual({ success: 4000, info: 5000, warning: 6000, error: 7000 });
        expect(DEFAULT_NOTIFICATION_CONFIG.maxVisible).toBe(5);
        expect(DEFAULT_NOTIFICATION_CONFIG.pauseOnHover).toBe(true);
        expect(DEFAULT_NOTIFICATION_CONFIG.showCloseButton).toBe(true);
        expect(DEFAULT_NOTIFICATION_CONFIG.showProgress).toBe(true);
        expect(DEFAULT_NOTIFICATION_CONFIG.animations).toBe(true);
    });

    it('merges global overrides and ignores invalid values', () => {
        const manager = new NotificationManager({
            position: 'bottom-left',
            durations: { success: 1000 },
            maxVisible: 0,
            pauseOnHover: false,
        });
        const config = manager.getConfig();
        expect(config.position).toBe('bottom-left');
        expect(config.durations.success).toBe(1000);
        expect(config.durations.error).toBe(7000);
        expect(config.maxVisible).toBe(1);
        expect(config.pauseOnHover).toBe(false);

        const merged = mergeNotificationConfig(DEFAULT_NOTIFICATION_CONFIG, {
            position: 'invalid' as never,
            maxQueue: -4,
        });
        expect(merged.position).toBe('top-right');
        expect(merged.maxQueue).toBe(0);
    });
});

describe('NotificationManager basics', () => {
    let manager: NotificationManager;

    beforeEach(() => {
        vi.useFakeTimers();
        manager = new NotificationManager({ animations: false });
    });

    afterEach(() => {
        manager.clear();
        vi.useRealTimers();
    });

    it('creates notifications with unique ids and defaults per type', () => {
        const first = manager.show({ type: 'success', message: 'Saved' });
        const second = manager.show({ type: 'error', message: 'Failed' });

        expect(first).not.toBe(second);
        expect(manager.getVisible()).toHaveLength(2);
        expect(manager.getVisible()[0]).toMatchObject({
            id: first,
            type: 'success',
            message: 'Saved',
            duration: 4000,
            dismissible: true,
            showProgress: true,
            exiting: false,
        });
        expect(manager.getVisible()[1]).toMatchObject({ type: 'error', duration: 7000 });
    });

    it('supports custom durations and persistent duration 0', () => {
        manager.show({ type: 'success', message: 'Quick', duration: 500 });
        manager.show({ type: 'error', message: 'Lost', duration: 0 });

        vi.advanceTimersByTime(400);
        expect(manager.getVisible()).toHaveLength(2);
        vi.advanceTimersByTime(100);
        expect(manager.getVisible().map((n) => n.message)).toEqual(['Lost']);
        vi.advanceTimersByTime(60_000);
        expect(manager.getVisible().map((n) => n.message)).toEqual(['Lost']);
    });

    it('updates an notification in place without duplicating it', () => {
        const id = manager.show({ type: 'info', message: 'Loading' });
        manager.update(id, { type: 'success', message: 'Done', duration: 1000 });

        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0]).toMatchObject({ id, type: 'success', message: 'Done', duration: 1000 });
    });

    it('dismisses one notification and dismisses all', () => {
        const a = manager.show({ type: 'info', message: 'A' });
        manager.show({ type: 'info', message: 'B' });

        manager.dismiss(a);
        expect(manager.getVisible().map((n) => n.message)).toEqual(['B']);

        manager.dismissAll();
        expect(manager.getVisible()).toHaveLength(0);
        expect(manager.getQueued()).toHaveLength(0);
    });

    it('clears immediate state and pending timers', () => {
        manager.show({ type: 'success', message: 'Timed', duration: 1000 });
        manager.clear();
        vi.advanceTimersByTime(5000);
        expect(manager.getVisible()).toHaveLength(0);
    });
});

describe('NotificationManager queue', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    it('enforces maxVisible and promotes queued notifications in order', () => {
        const manager = new NotificationManager({ maxVisible: 2, animations: false });
        manager.show({ type: 'info', message: 'One', duration: 10000 });
        manager.show({ type: 'info', message: 'Two', duration: 10000 });
        manager.show({ type: 'info', message: 'Three', duration: 10000 });

        expect(manager.getVisible().map((n) => n.message)).toEqual(['One', 'Two']);
        expect(manager.getQueued().map((n) => n.message)).toEqual(['Three']);

        manager.dismiss(manager.getVisible()[0].id);
        expect(manager.getVisible().map((n) => n.message)).toEqual(['Two', 'Three']);
        expect(manager.getQueued()).toHaveLength(0);
    });

    it('drops the oldest queued notifications on queue overflow', () => {
        const manager = new NotificationManager({ maxVisible: 1, maxQueue: 2, animations: false });
        manager.show({ type: 'info', message: 'Visible', duration: 10000 });
        manager.show({ type: 'info', message: 'Q1', duration: 10000 });
        manager.show({ type: 'info', message: 'Q2', duration: 10000 });
        manager.show({ type: 'info', message: 'Q3', duration: 10000 });
        manager.show({ type: 'info', message: 'Q4', duration: 10000 });

        expect(manager.getQueued().map((n) => n.message)).toEqual(['Q3', 'Q4']);

        manager.show({ type: 'info', message: 'Q5', duration: 10000 });
        expect(manager.getQueued().map((n) => n.message)).toEqual(['Q4', 'Q5']);
    });

    it('promotes the next queued notification when the visible one expires', () => {
        const manager = new NotificationManager({ maxVisible: 1, animations: false });
        manager.show({ type: 'success', message: 'First', duration: 1000 });
        manager.show({ type: 'success', message: 'Second', duration: 1000 });

        expect(manager.getVisible().map((n) => n.message)).toEqual(['First']);
        vi.advanceTimersByTime(1000);
        expect(manager.getVisible().map((n) => n.message)).toEqual(['Second']);
    });

    it('does not let persistent notifications block all future notifications', () => {
        const manager = new NotificationManager({ maxVisible: 1, animations: false });
        manager.show({ type: 'error', message: 'Connection lost', duration: 0 });
        manager.show({ type: 'success', message: 'Saved', duration: 0 });

        expect(manager.getVisible().map((n) => n.message)).toEqual(['Saved']);
        expect(manager.getQueued()).toHaveLength(0);
    });

    it('removes a queued notification without affecting visible ones', () => {
        const manager = new NotificationManager({ maxVisible: 1, animations: false });
        manager.show({ type: 'info', message: 'Visible', duration: 10000 });
        const queuedId = manager.show({ type: 'info', message: 'Queued', duration: 10000 });

        manager.dismiss(queuedId);
        expect(manager.getQueued()).toHaveLength(0);
        expect(manager.getVisible().map((n) => n.message)).toEqual(['Visible']);
    });
});

describe('NotificationManager lifecycle and timers', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    it('runs expiration followed by the exit transition', () => {
        const manager = new NotificationManager({ animations: true, exitDuration: 180 });
        manager.show({ type: 'success', message: 'Timed', duration: 1000 });

        vi.advanceTimersByTime(999);
        expect(manager.getVisible()[0].exiting).toBe(false);

        vi.advanceTimersByTime(1);
        expect(manager.getVisible()[0].exiting).toBe(true);

        vi.advanceTimersByTime(179);
        expect(manager.getVisible()).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(manager.getVisible()).toHaveLength(0);
    });

    it('pauses on hover and resumes from the remaining duration', () => {
        const manager = new NotificationManager({ animations: false, pauseOnHover: true });
        const id = manager.show({ type: 'info', message: 'Hover me', duration: 1000 });

        vi.advanceTimersByTime(400);
        manager.pause(id);
        expect(manager.getVisible()[0].paused).toBe(true);

        vi.advanceTimersByTime(5000);
        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0].exiting).toBe(false);

        manager.resume(id);
        expect(manager.getVisible()[0].paused).toBe(false);

        vi.advanceTimersByTime(599);
        expect(manager.getVisible()).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(manager.getVisible()).toHaveLength(0);
    });

    it('ignores duplicate pause/resume calls without leaking timers', () => {
        const manager = new NotificationManager({ animations: false });
        const id = manager.show({ type: 'info', message: 'Hover me', duration: 1000 });

        manager.pause(id);
        manager.pause(id);
        manager.resume(id);
        manager.resume(id);

        vi.advanceTimersByTime(1000);
        expect(manager.getVisible()).toHaveLength(0);
    });

    it('never expires persistent notifications', () => {
        const manager = new NotificationManager({ animations: true });
        manager.show({ type: 'error', message: 'Offline', duration: 0 });

        vi.advanceTimersByTime(60 * 60 * 1000);
        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0].exiting).toBe(false);
    });

    it('removes notifications after dismissAll exit transition', () => {
        const manager = new NotificationManager({ animations: true, exitDuration: 180 });
        manager.show({ type: 'info', message: 'A' });
        manager.show({ type: 'info', message: 'B' });

        manager.dismissAll();
        expect(manager.getVisible().every((n) => n.exiting)).toBe(true);
        vi.advanceTimersByTime(180);
        expect(manager.getVisible()).toHaveLength(0);
    });
});

describe('NotificationManager deduplication and subscriptions', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    it('deduplicates by dedupeKey and refreshes the existing notification', () => {
        const manager = new NotificationManager({ animations: false });
        const firstId = manager.show({ type: 'info', message: 'Saving...', dedupeKey: 'save' });
        vi.advanceTimersByTime(1000);
        const secondId = manager.show({ type: 'info', message: 'Still saving...', dedupeKey: 'save' });

        expect(secondId).toBe(firstId);
        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0].message).toBe('Still saving...');
    });

    it('treats an explicit duplicate id as an update', () => {
        const manager = new NotificationManager({ animations: false });
        manager.show({ id: 'custom-id', type: 'info', message: 'First' });
        manager.show({ id: 'custom-id', type: 'success', message: 'Second' });

        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0]).toMatchObject({ id: 'custom-id', type: 'success', message: 'Second' });
    });

    it('notifies subscribers and cleans up unsubscribed listeners', () => {
        const manager = new NotificationManager({ animations: false });
        const listener = vi.fn();
        const unsubscribe = manager.subscribe(listener);

        const id = manager.show({ type: 'success', message: 'Hello' });
        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener.mock.calls[0][0].visible).toHaveLength(1);

        unsubscribe();
        manager.dismiss(id);
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('isolates subscriber errors from other listeners', () => {
        const manager = new NotificationManager({ animations: false });
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const healthy = vi.fn();
        manager.subscribe(() => {
            throw new Error('boom');
        });
        manager.subscribe(healthy);

        manager.show({ type: 'info', message: 'Hello' });
        expect(healthy).toHaveBeenCalledTimes(1);
        expect(errorSpy).toHaveBeenCalled();
    });

    it('keeps a stable snapshot reference between mutations', () => {
        const manager = new NotificationManager({ animations: false });
        const before = manager.getSnapshot();
        expect(manager.getSnapshot()).toBe(before);
        manager.show({ type: 'info', message: 'Changed' });
        expect(manager.getSnapshot()).not.toBe(before);
    });
});

describe('toast API', () => {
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

    it('exposes typed helpers for all four notification types', () => {
        const successId = toast.success('Saved');
        toast.error('Failed');
        toast.warning('Careful');
        toast.info('FYI');

        expect(typeof successId).toBe('string');
        expect(manager.getVisible().map((n) => n.type)).toEqual(['success', 'error', 'warning', 'info']);
        expect(manager.getVisible().map((n) => n.message)).toEqual(['Saved', 'Failed', 'Careful', 'FYI']);
    });

    it('supports custom configuration, titles, actions and persistence', () => {
        const action = { label: 'Undo', onClick: vi.fn() };
        const id = toast.success('Page deleted', { title: 'Deleted', duration: 5000, action });
        toast.error('Connection lost', { duration: 0 });

        expect(manager.getVisible()[0]).toMatchObject({ id, title: 'Deleted', message: 'Page deleted', duration: 5000, action });
        vi.advanceTimersByTime(5000);
        expect(manager.getVisible().map((n) => n.message)).toEqual(['Connection lost']);
    });

    it('shows custom notifications and supports manual dismissal', () => {
        const id = toast.show({
            type: 'success',
            title: 'Changes saved',
            message: 'Your website settings have been updated.',
        });
        expect(manager.getVisible()[0]).toMatchObject({
            id,
            type: 'success',
            title: 'Changes saved',
            message: 'Your website settings have been updated.',
        });

        toast.dismiss(id);
        expect(manager.getVisible()).toHaveLength(0);

        toast.info('One');
        toast.info('Two');
        toast.dismissAll();
        expect(manager.getVisible()).toHaveLength(0);
    });

    it('updates through the promise lifecycle on resolution without leaving a loading toast', async () => {
        const promise = toast.promise(Promise.resolve('page-1'), {
            loading: 'Saving page...',
            success: 'Page saved successfully',
            error: 'Unable to save page',
        });

        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0]).toMatchObject({ type: 'info', message: 'Saving page...', duration: 0 });

        await expect(promise).resolves.toBe('page-1');

        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0]).toMatchObject({
            type: 'success',
            message: 'Page saved successfully',
            duration: 4000,
        });
    });

    it('updates through the promise lifecycle on rejection and rethrows', async () => {
        const failure = new Error('network down');
        const promise = toast.promise(Promise.reject(failure), {
            loading: 'Saving page...',
            success: 'Page saved successfully',
            error: (error: unknown) => `Unable to save page: ${(error as Error).message}`,
        });

        await expect(promise).rejects.toBe(failure);
        expect(manager.getVisible()).toHaveLength(1);
        expect(manager.getVisible()[0]).toMatchObject({
            type: 'error',
            message: 'Unable to save page: network down',
            duration: 7000,
        });
    });

    it('supports factory promises and object messages', async () => {
        const promise = toast.promise(() => Promise.resolve(42), {
            loading: { title: 'Working', message: 'Please wait' },
            success: (value) => ({ title: 'Done', message: `Result ${value}` }),
            error: 'Nope',
        });

        expect(manager.getVisible()[0]).toMatchObject({ title: 'Working', message: 'Please wait', type: 'info' });
        await expect(promise).resolves.toBe(42);
        expect(manager.getVisible()[0]).toMatchObject({ title: 'Done', message: 'Result 42', type: 'success' });
    });

    it('auto-dismisses settled promise notifications after their type duration', async () => {
        await toast.promise(Promise.resolve('ok'), { loading: 'Wait', success: 'Done', error: 'Fail' });
        expect(manager.getVisible()).toHaveLength(1);
        vi.advanceTimersByTime(4000);
        expect(manager.getVisible()).toHaveLength(0);
    });
});
