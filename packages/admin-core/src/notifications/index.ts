/**
 * Framework-independent notification API. Each frontend supplies its own UI adapter.
 *
 * @example
 * import { toast } from '@/shared/notifications';
 * toast.success('Settings saved successfully');
 */
export { DEFAULT_NOTIFICATION_CONFIG, NOTIFICATION_POSITIONS, NOTIFICATION_TYPES, mergeNotificationConfig } from './config';
export { createFlashNotifier, normalizeFlash, notifyFlash } from './flash';
export {
    apiErrorMessage,
    normalizeApiError,
    notifyApiError,
    notifyApiSuccess,
    withApiNotification,
    type ApiErrorLike,
    type ApiNotificationMessages,
    type NormalizedApiError,
    type NotifyApiErrorOptions,
} from './integrations/api';
export {
    installInertiaFlashNotifications,
    notifyFlashFromPageProps,
    type InertiaNavigateEventLike,
    type InertiaPageLike,
    type InertiaRouterLike,
} from './integrations/inertia';
export { installLaravelFlashNotifications, notifyLaravelFlash, notifyLaravelFlashFromPageProps } from './integrations/laravel';
export { NotificationManager, notificationManager } from './manager';
export { configureNotifications, createToast, toast } from './toast';
export type {
    FlashMessage,
    Notification,
    NotificationAction,
    NotificationConfig,
    NotificationConfigInput,
    NotificationListener,
    NotificationOptions,
    NotificationPosition,
    NotificationSnapshot,
    NotificationType,
    PromiseToastMessages,
    ShowNotificationOptions,
    ToastApi,
    ToastMessage,
} from './types';
