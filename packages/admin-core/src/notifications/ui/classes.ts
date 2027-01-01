/**
 * Presentation class maps shared by the Vue and React adapters.
 * Keeping the full Tailwind class strings here means both frameworks render the
 * same visual treatment and Tailwind can statically detect every utility.
 */
import type { NotificationPosition, NotificationType } from '../types';

/** Mobile anchors occupy the available width with safe viewport margins. */
export const mobilePositionClasses: Record<NotificationPosition, string> = {
    'top-right': 'top-4 left-3 right-3 items-stretch',
    'top-left': 'top-4 left-3 right-3 items-stretch',
    'top-center': 'top-4 left-3 right-3 items-stretch',
    'bottom-right': 'bottom-4 left-3 right-3 items-stretch',
    'bottom-left': 'bottom-4 left-3 right-3 items-stretch',
    'bottom-center': 'bottom-4 left-3 right-3 items-stretch',
};

/** Desktop/tablet anchors honour the configured position. */
export const desktopPositionClasses: Record<NotificationPosition, string> = {
    'top-right': 'sm:top-4 sm:right-4 sm:bottom-auto sm:left-auto sm:translate-x-0 sm:items-end',
    'top-left': 'sm:top-4 sm:left-4 sm:right-auto sm:bottom-auto sm:translate-x-0 sm:items-start',
    'top-center': 'sm:top-4 sm:left-1/2 sm:right-auto sm:bottom-auto sm:-translate-x-1/2 sm:items-center',
    'bottom-right': 'sm:bottom-4 sm:right-4 sm:top-auto sm:left-auto sm:translate-x-0 sm:items-end',
    'bottom-left': 'sm:bottom-4 sm:left-4 sm:right-auto sm:top-auto sm:translate-x-0 sm:items-start',
    'bottom-center': 'sm:bottom-4 sm:left-1/2 sm:right-auto sm:top-auto sm:-translate-x-1/2 sm:items-center',
};

/** Type accent for the leading icon. */
export const iconColorClasses: Record<NotificationType, string> = {
    success: 'text-emerald-600 dark:text-emerald-400',
    error: 'text-red-600 dark:text-red-400',
    warning: 'text-amber-500 dark:text-amber-400',
    info: 'text-violet-600 dark:text-violet-400',
};

/** Type accent for the inline action button. */
export const actionColorClasses: Record<NotificationType, string> = {
    success: 'text-emerald-700 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200',
    error: 'text-red-700 hover:text-red-800 dark:text-red-300 dark:hover:text-red-200',
    warning: 'text-amber-700 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200',
    info: 'text-violet-700 hover:text-violet-800 dark:text-violet-300 dark:hover:text-violet-200',
};

/** Type accent for the progress bar. */
export const progressColorClasses: Record<NotificationType, string> = {
    success: 'bg-emerald-500',
    error: 'bg-red-500',
    warning: 'bg-amber-500',
    info: 'bg-violet-500',
};
