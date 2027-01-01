/**
 * Framework-independent notification manager.
 *
 * Responsibilities: creating/updating/dismissing notifications, id generation,
 * FIFO queueing with a bounded queue, maximum visible enforcement, timers
 * (including hover/focus pause), exit transitions, deduplication and
 * subscription notifications. No Vue/React/DOM imports are allowed here.
 */
import { DEFAULT_NOTIFICATION_CONFIG, mergeNotificationConfig } from './config';
import type {
    Notification,
    NotificationAction,
    NotificationConfig,
    NotificationConfigInput,
    NotificationListener,
    NotificationOptions,
    NotificationSnapshot,
    NotificationType,
    ShowNotificationOptions,
} from './types';

/** Mutable internal record; never exposed outside the manager. */
interface InternalNotification {
    id: string;
    type: NotificationType;
    title?: string;
    message: string;
    duration: number;
    action?: NotificationAction;
    dismissible: boolean;
    showProgress: boolean;
    dedupeKey?: string;
    createdAt: number;
    exiting: boolean;
    paused: boolean;
    /** Milliseconds left before auto dismissal. */
    remaining: number;
    /** Epoch milliseconds when the current timer should fire. */
    deadline: number | null;
    timer: ReturnType<typeof setTimeout> | null;
    exitTimer: ReturnType<typeof setTimeout> | null;
}

let idSequence = 0;

/** Create a process-unique notification identifier. */
function createNotificationId(): string {
    idSequence += 1;
    return `bkr-notification-${idSequence}`;
}

function clampDuration(value: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return 0;
    }

    return Math.max(0, Math.floor(value));
}

function toPublicNotification(record: InternalNotification): Notification {
    return {
        id: record.id,
        type: record.type,
        title: record.title,
        message: record.message,
        duration: record.duration,
        action: record.action,
        dismissible: record.dismissible,
        showProgress: record.showProgress,
        dedupeKey: record.dedupeKey,
        createdAt: record.createdAt,
        exiting: record.exiting,
        paused: record.paused,
    };
}

/**
 * Central notification state machine. One instance is shared by every frontend
 * adapter; isolated instances can be created for tests or embedded contexts.
 */
export class NotificationManager {
    private config: NotificationConfig;
    private visibleList: InternalNotification[] = [];
    private queueList: InternalNotification[] = [];
    private readonly listeners = new Set<NotificationListener>();
    private snapshot: NotificationSnapshot;

    constructor(config?: NotificationConfigInput) {
        this.config = mergeNotificationConfig(DEFAULT_NOTIFICATION_CONFIG, config);
        this.snapshot = this.buildSnapshot();
    }

    /** Effective global configuration (treat as read-only). */
    getConfig(): NotificationConfig {
        return this.config;
    }

    /** Current immutable snapshot. Stable reference until state changes. */
    getSnapshot(): NotificationSnapshot {
        return this.snapshot;
    }

    /** Visible notifications in display order. */
    getVisible(): Notification[] {
        return this.visibleList.map(toPublicNotification);
    }

    /** Notifications waiting for a visible slot. */
    getQueued(): Notification[] {
        return this.queueList.map(toPublicNotification);
    }

    /**
     * Subscribe to state changes. Returns an unsubscribe function.
     * Listeners are never invoked synchronously on subscription.
     */
    subscribe(listener: NotificationListener): () => void {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    }

    /** Merge partial global configuration and re-evaluate the queue. */
    configure(input: NotificationConfigInput): NotificationConfig {
        this.config = mergeNotificationConfig(this.config, input);
        this.promote();
        this.emit();

        return this.config;
    }

    /** Create (or refresh) a notification and return its identifier. */
    show(options: ShowNotificationOptions): string {
        const type: NotificationType = options.type;
        const message = options.message ?? '';
        const title = options.title;
        const duration = options.duration !== undefined ? clampDuration(options.duration) : this.config.durations[type];

        const existing = this.findExisting(options);
        if (existing) {
            this.applyOptions(existing, {
                type,
                title,
                message,
                duration,
                action: options.action,
                dismissible: options.dismissible,
                showProgress: options.showProgress,
                dedupeKey: options.dedupeKey,
            });
            if (this.visibleList.includes(existing)) {
                this.armTimer(existing);
            }
            this.promote();
            this.emit();

            return existing.id;
        }

        const record = this.createRecord(options.id ?? createNotificationId(), {
            type,
            title,
            message,
            duration,
            action: options.action,
            dismissible: options.dismissible,
            showProgress: options.showProgress,
            dedupeKey: options.dedupeKey,
        });

        this.queueList.push(record);
        this.enforceQueueLimit();
        this.freePersistentSlotIfBlocked();
        this.promote();
        this.emit();

        return record.id;
    }

    /**
     * Update a notification in place. Updating never creates a duplicate entry.
     * Changing `type` without an explicit duration adopts the new type's default duration.
     */
    update(id: string, patch: Partial<ShowNotificationOptions>): void {
        const record = this.findById(id);
        if (!record) {
            return;
        }

        const nextType = patch.type ?? record.type;
        let nextDuration = record.duration;
        if (patch.duration !== undefined) {
            nextDuration = clampDuration(patch.duration);
        } else if (patch.type !== undefined && patch.type !== record.type) {
            nextDuration = this.config.durations[patch.type];
        }

        if (patch.type !== undefined) {
            record.type = patch.type;
        }
        if ('title' in patch) {
            record.title = patch.title;
        }
        if (patch.message !== undefined) {
            record.message = patch.message;
        }
        if ('action' in patch) {
            record.action = patch.action;
        }
        if (typeof patch.dismissible === 'boolean') {
            record.dismissible = patch.dismissible;
        }
        if (typeof patch.showProgress === 'boolean') {
            record.showProgress = patch.showProgress;
        }
        if ('dedupeKey' in patch) {
            record.dedupeKey = patch.dedupeKey;
        }

        record.type = nextType;
        record.duration = nextDuration;
        record.remaining = nextDuration;

        if (this.visibleList.includes(record)) {
            this.armTimer(record);
        }

        this.emit();
    }

    /**
     * Dismiss one notification. Queued notifications are removed immediately;
     * visible ones play the exit transition (when enabled) before being removed.
     */
    dismiss(id: string): void {
        const queuedIndex = this.queueList.findIndex((item) => item.id === id);
        if (queuedIndex !== -1) {
            this.queueList.splice(queuedIndex, 1);
            this.emit();
            return;
        }

        const record = this.visibleList.find((item) => item.id === id);
        if (!record || record.exiting) {
            return;
        }

        this.beginExit(record);
    }

    /** Dismiss every visible and queued notification. */
    dismissAll(): void {
        this.queueList = [];
        const targets = this.visibleList.filter((item) => !item.exiting);

        for (const record of targets) {
            this.clearTimer(record);
            record.exiting = true;
            record.paused = false;
        }

        if (targets.length === 0) {
            this.emit();
            return;
        }

        const delay = this.config.animations ? this.config.exitDuration : 0;
        for (const record of targets) {
            if (delay <= 0) {
                this.removeVisible(record);
                continue;
            }
            record.exitTimer = setTimeout(() => {
                record.exitTimer = null;
                this.removeVisible(record);
                this.promote();
                this.emit();
            }, delay);
        }

        this.emit();
    }

    /** Remove all notifications immediately (no exit transition) and clear pending timers. */
    clear(): void {
        for (const record of this.visibleList) {
            this.clearTimers(record);
        }
        this.visibleList = [];
        this.queueList = [];
        this.emit();
    }

    /** Reset configuration to defaults and clear all notifications. */
    reset(): void {
        this.config = mergeNotificationConfig(DEFAULT_NOTIFICATION_CONFIG, undefined);
        this.clear();
    }

    /** Pause the auto-dismiss timer for a visible notification (hover/focus). */
    pause(id: string): void {
        const record = this.visibleList.find((item) => item.id === id);
        if (!record || record.exiting || record.paused || record.duration <= 0) {
            return;
        }

        if (record.timer !== null) {
            const deadline = record.deadline ?? Date.now() + record.remaining;
            record.remaining = Math.max(0, deadline - Date.now());
            this.clearTimer(record);
        }
        record.paused = true;
        record.deadline = null;
        this.emit();
    }

    /** Resume a paused timer from its remaining time. */
    resume(id: string): void {
        const record = this.visibleList.find((item) => item.id === id);
        if (!record || record.exiting || !record.paused) {
            return;
        }

        record.paused = false;
        this.armTimer(record);
        this.emit();
    }

    // ---------------------------------------------------------------------
    // Internal helpers
    // ---------------------------------------------------------------------

    private buildSnapshot(): NotificationSnapshot {
        return {
            visible: this.visibleList.map(toPublicNotification),
            queued: this.queueList.map(toPublicNotification),
            config: {
                ...this.config,
                durations: { ...this.config.durations },
            },
        };
    }

    private emit(): void {
        this.snapshot = this.buildSnapshot();
        for (const listener of [...this.listeners]) {
            try {
                listener(this.snapshot);
            } catch (error) {
                // A faulty adapter must not break the notification pipeline.
                console.error('[notifications] subscriber failed', error);
            }
        }
    }

    private findById(id: string): InternalNotification | undefined {
        return this.visibleList.find((item) => item.id === id) ?? this.queueList.find((item) => item.id === id);
    }

    private findExisting(options: ShowNotificationOptions): InternalNotification | undefined {
        if (options.id) {
            const byId = this.findById(options.id);
            if (byId) {
                return byId;
            }
        }
        if (options.dedupeKey) {
            const key = options.dedupeKey;

            return this.visibleList.find((item) => item.dedupeKey === key) ?? this.queueList.find((item) => item.dedupeKey === key);
        }

        return undefined;
    }

    private createRecord(
        id: string,
        input: {
            type: NotificationType;
            title?: string;
            message: string;
            duration: number;
            action?: NotificationAction;
            dismissible?: boolean;
            showProgress?: boolean;
            dedupeKey?: string;
        },
    ): InternalNotification {
        return {
            id,
            type: input.type,
            title: input.title,
            message: input.message,
            duration: input.duration,
            action: input.action,
            dismissible: input.dismissible ?? this.config.showCloseButton,
            showProgress: input.showProgress ?? this.config.showProgress,
            dedupeKey: input.dedupeKey,
            createdAt: Date.now(),
            exiting: false,
            paused: false,
            remaining: input.duration,
            deadline: null,
            timer: null,
            exitTimer: null,
        };
    }

    private applyOptions(
        record: InternalNotification,
        input: {
            type: NotificationType;
            title?: string;
            message: string;
            duration: number;
            action?: NotificationAction;
            dismissible?: boolean;
            showProgress?: boolean;
            dedupeKey?: string;
        },
    ): void {
        record.type = input.type;
        if (input.title !== undefined) {
            record.title = input.title;
        } else {
            record.title = undefined;
        }
        record.message = input.message;
        record.duration = input.duration;
        record.remaining = input.duration;
        record.action = input.action;
        if (typeof input.dismissible === 'boolean') {
            record.dismissible = input.dismissible;
        }
        if (typeof input.showProgress === 'boolean') {
            record.showProgress = input.showProgress;
        }
        record.dedupeKey = input.dedupeKey ?? record.dedupeKey;
        record.createdAt = Date.now();
        record.exiting = false;
        record.paused = false;
    }

    /** Queue overflow policy: drop the oldest queued item so the newest are kept. */
    private enforceQueueLimit(): void {
        while (this.queueList.length > this.config.maxQueue) {
            this.queueList.shift();
        }
    }

    /**
     * Persistent notifications never expire. If every visible slot is occupied
     * by a persistent notification, evict the oldest one so newer notifications
     * are not blocked forever.
     */
    private freePersistentSlotIfBlocked(): void {
        if (this.queueList.length === 0 || this.visibleList.length < this.config.maxVisible) {
            return;
        }
        if (this.visibleList.length === 0) {
            return;
        }
        const allPersistent = this.visibleList.every((item) => item.duration === 0 && !item.exiting);
        if (!allPersistent) {
            return;
        }

        const oldest = this.visibleList[0];
        this.removeVisible(oldest);
    }

    /** Move queued notifications into visible slots and start their timers. */
    private promote(): void {
        while (this.queueList.length > 0 && this.visibleList.length < this.config.maxVisible) {
            const next = this.queueList.shift();
            if (!next) {
                break;
            }
            this.visibleList.push(next);
            this.armTimer(next);
        }
    }

    /** (Re)start the display timer from the record's remaining duration. */
    private armTimer(record: InternalNotification): void {
        this.clearTimer(record);
        record.paused = false;
        record.deadline = null;

        if (record.duration <= 0 || record.exiting) {
            return;
        }

        this.scheduleTimer(record);
    }

    private scheduleTimer(record: InternalNotification): void {
        if (record.duration <= 0 || record.exiting) {
            return;
        }
        if (record.remaining <= 0) {
            this.beginExit(record);
            return;
        }

        record.deadline = Date.now() + record.remaining;
        record.timer = setTimeout(() => {
            record.timer = null;
            record.deadline = null;
            record.remaining = 0;
            this.beginExit(record);
        }, record.remaining);
    }

    private beginExit(record: InternalNotification): void {
        if (record.exiting) {
            return;
        }
        this.clearTimer(record);
        record.exiting = true;
        record.paused = false;

        const delay = this.config.animations ? this.config.exitDuration : 0;
        if (delay <= 0) {
            this.removeVisible(record);
            this.promote();
            this.emit();
            return;
        }

        record.exitTimer = setTimeout(() => {
            record.exitTimer = null;
            this.removeVisible(record);
            this.promote();
            this.emit();
        }, delay);
        this.emit();
    }

    private removeVisible(record: InternalNotification): void {
        this.clearTimers(record);
        const index = this.visibleList.indexOf(record);
        if (index !== -1) {
            this.visibleList.splice(index, 1);
        }
    }

    private clearTimer(record: InternalNotification): void {
        if (record.timer !== null) {
            clearTimeout(record.timer);
            record.timer = null;
        }
    }

    private clearTimers(record: InternalNotification): void {
        this.clearTimer(record);
        if (record.exitTimer !== null) {
            clearTimeout(record.exitTimer);
            record.exitTimer = null;
        }
    }
}

/** Shared application-wide manager instance. */
export const notificationManager = new NotificationManager();

/** Convenience alias used by `toast` helpers. */
export type NotificationOptionsInput = NotificationOptions;
