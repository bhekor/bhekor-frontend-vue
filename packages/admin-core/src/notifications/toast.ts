/**
 * Typed, framework-independent `toast` API bound to a NotificationManager.
 * The default export is backed by the shared singleton manager, so Vue and
 * React applications call exactly the same functions.
 */
import { notificationManager, type NotificationManager } from './manager';
import type { NotificationOptions, PromiseToastMessages, ShowNotificationOptions, ToastApi, ToastMessage } from './types';

function normalizeMessageValue<T>(
    value: ToastMessage<T>,
    argument: T,
): {
    message: string;
    title?: string;
    options: Partial<Omit<ShowNotificationOptions, 'type'>>;
} {
    const raw = typeof value === 'function' ? value(argument) : value;
    if (typeof raw === 'string') {
        return { message: raw, options: {} };
    }
    const options = { ...raw };
    const message = options.message ?? '';
    const title = options.title;
    delete options.message;
    delete options.title;

    return { message, title, options };
}

/**
 * Create a toast API bound to a specific manager.
 * Used for the shared singleton and for isolated test instances.
 */
export function createToast(manager: NotificationManager): ToastApi {
    const typed =
        (type: ShowNotificationOptions['type']) =>
        (message: string, options: NotificationOptions = {}): string =>
            manager.show({ ...options, type, message });

    return {
        success: typed('success'),
        error: typed('error'),
        warning: typed('warning'),
        info: typed('info'),

        show(options: ShowNotificationOptions): string {
            return manager.show(options);
        },

        update(id: string, patch: Partial<ShowNotificationOptions>): void {
            manager.update(id, patch);
        },

        dismiss(id: string): void {
            manager.dismiss(id);
        },

        dismissAll(): void {
            manager.dismissAll();
        },

        /**
         * Show a persistent loading notification, then reuse the same identifier
         * to render the resolved or rejected outcome. The loading state can
         * never be left behind because settlement always updates it.
         */
        promise<T>(promise: Promise<T> | (() => Promise<T>), messages: PromiseToastMessages<T, unknown>): Promise<T> {
            const value = typeof promise === 'function' ? promise() : promise;
            const loading =
                typeof messages.loading === 'string'
                    ? { message: messages.loading, options: {} }
                    : {
                          message: messages.loading.message ?? messages.loading.title ?? '',
                          options: { ...messages.loading },
                      };

            const loadingOptions = { ...loading.options };
            delete loadingOptions.message;
            delete loadingOptions.title;

            const id = manager.show({
                ...loadingOptions,
                type: 'info',
                title: loading.options.title,
                message: loading.message,
                duration: 0,
            });

            return Promise.resolve(value).then(
                (result) => {
                    const success = normalizeMessageValue(messages.success, result);
                    manager.update(id, { ...success.options, title: success.title, type: 'success', message: success.message });
                    return result;
                },
                (error: unknown) => {
                    let failure: {
                        message: string;
                        title?: string;
                        options: Partial<Omit<ShowNotificationOptions, 'type'>>;
                    };
                    try {
                        failure = normalizeMessageValue(messages.error, error);
                    } catch {
                        failure = { message: 'Something went wrong.', options: {} };
                    }
                    manager.update(id, { ...failure.options, title: failure.title, type: 'error', message: failure.message });
                    return Promise.reject(error);
                },
            );
        },
    };
}

/** Shared toast API used across every Branble frontend module. */
export const toast: ToastApi = createToast(notificationManager);

/**
 * Override global notification configuration at application bootstrap or runtime.
 */
export function configureNotifications(input: Parameters<NotificationManager['configure']>[0]): ReturnType<NotificationManager['configure']> {
    return notificationManager.configure(input);
}
