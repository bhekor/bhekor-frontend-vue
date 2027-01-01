/**
 * Shared, framework-independent notification types.
 *
 * Nothing in this file may import Vue, React, or any DOM API so that the
 * notification contract can be reused by every Branble frontend runtime.
 */

/** Supported notification categories. Each maps to an icon, accent and default duration. */
export type NotificationType = 'success' | 'error' | 'warning' | 'info';

/** Viewport anchor for the toast container. */
export type NotificationPosition = 'top-right' | 'top-left' | 'top-center' | 'bottom-right' | 'bottom-left' | 'bottom-center';

/**
 * Optional action rendered inside a toast (for example an “Undo” button).
 * The label is always rendered as plain text.
 */
export interface NotificationAction {
    /** Visible button label. */
    label: string;
    /** Callback invoked when the action is activated by pointer or keyboard. */
    onClick: () => void | Promise<void>;
    /** Dismiss the toast after the action runs. Defaults to `true`. */
    dismissOnClick?: boolean;
}

/** Per-notification overrides accepted by every typed `toast.*` helper. */
export interface NotificationOptions {
    /** Optional bold heading displayed above the message. */
    title?: string;
    /**
     * Auto-dismiss delay in milliseconds.
     * `0` keeps the notification visible until it is dismissed explicitly.
     */
    duration?: number;
    /** Optional action button. */
    action?: NotificationAction;
    /** Whether the close button is rendered. Defaults to the global config. */
    dismissible?: boolean;
    /** Whether the progress indicator is rendered. Defaults to the global config. */
    showProgress?: boolean;
    /**
     * Deduplication key. When a visible or queued notification already uses the
     * same key, that notification is refreshed in place instead of adding a duplicate.
     */
    dedupeKey?: string;
}

/** Input accepted by `toast.show`. */
export interface ShowNotificationOptions extends NotificationOptions {
    /** Notification category. */
    type: NotificationType;
    /** Notification body text. Rendered as plain text (never as HTML). */
    message?: string;
    /**
     * Optional explicit identifier. Showing an existing id updates that
     * notification in place instead of creating a second entry.
     */
    id?: string;
}

/** Immutable notification record exposed to frontend adapters. */
export interface Notification {
    readonly id: string;
    readonly type: NotificationType;
    readonly title?: string;
    readonly message: string;
    /** Auto-dismiss delay in milliseconds. `0` means persistent. */
    readonly duration: number;
    readonly action?: NotificationAction;
    readonly dismissible: boolean;
    readonly showProgress: boolean;
    readonly dedupeKey?: string;
    /** Creation timestamp (epoch milliseconds). */
    readonly createdAt: number;
    /** True while the exit animation is playing; the record is removed afterwards. */
    readonly exiting: boolean;
    /** True while the display timer is paused (hover or keyboard focus). */
    readonly paused: boolean;
}

/** Global notification behaviour. Shared by every framework adapter. */
export interface NotificationConfig {
    /** Desktop/tablet container anchor. Default `top-right`. */
    position: NotificationPosition;
    /** Mobile container anchor. Default `top-center`. */
    mobilePosition: NotificationPosition;
    /** Default auto-dismiss durations per type, in milliseconds. */
    durations: Record<NotificationType, number>;
    /** Maximum number of simultaneously visible notifications. */
    maxVisible: number;
    /**
     * Maximum number of queued notifications waiting for a visible slot.
     * When the queue overflows, the oldest queued notification is dropped.
     */
    maxQueue: number;
    /** Pause the display timer while the pointer hovers a notification. */
    pauseOnHover: boolean;
    /** Render the close button by default. */
    showCloseButton: boolean;
    /** Render the progress indicator by default. */
    showProgress: boolean;
    /** Enable enter/exit animations. */
    animations: boolean;
    /** Exit animation duration in milliseconds. Ignored when `animations` is false. */
    exitDuration: number;
}

/** Partial configuration accepted by `configure`. */
export interface NotificationConfigInput extends Partial<Omit<NotificationConfig, 'durations'>> {
    durations?: Partial<Record<NotificationType, number>>;
}

/** Immutable state snapshot published to subscribers. */
export interface NotificationSnapshot {
    /** Visible notifications in display order (includes exiting records). */
    readonly visible: readonly Notification[];
    /** Notifications waiting for a visible slot, in FIFO order. */
    readonly queued: readonly Notification[];
    /** Effective global configuration. */
    readonly config: NotificationConfig;
}

/** Subscriber signature used by the manager. */
export type NotificationListener = (snapshot: NotificationSnapshot) => void;

/** Value accepted for one side of a promise notification. */
export type ToastMessage<T> =
    | string
    | Partial<Omit<ShowNotificationOptions, 'type'>>
    | ((value: T) => string | Partial<Omit<ShowNotificationOptions, 'type'>>);

/** Messages used by `toast.promise`. */
export interface PromiseToastMessages<T, E = unknown> {
    /** Shown while the promise is pending. Kept visible until the promise settles. */
    loading: string | Partial<Omit<ShowNotificationOptions, 'type'>>;
    /** Shown when the promise resolves. */
    success: ToastMessage<T>;
    /** Shown when the promise rejects. */
    error: ToastMessage<E>;
}

/** Framework-independent toast API returned by `createToast`. */
export interface ToastApi {
    success(message: string, options?: NotificationOptions): string;
    error(message: string, options?: NotificationOptions): string;
    warning(message: string, options?: NotificationOptions): string;
    info(message: string, options?: NotificationOptions): string;
    show(options: ShowNotificationOptions): string;
    update(id: string, patch: Partial<ShowNotificationOptions>): void;
    dismiss(id: string): void;
    dismissAll(): void;
    promise<T>(promise: Promise<T> | (() => Promise<T>), messages: PromiseToastMessages<T, unknown>): Promise<T>;
}

/** A single backend flash message normalised into a notification. */
export interface FlashMessage {
    type: NotificationType;
    message: string;
    title?: string;
}
