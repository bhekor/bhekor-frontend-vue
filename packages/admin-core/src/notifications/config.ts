/**
 * Central notification configuration and defaults.
 *
 * This module is framework-independent. Vue and React adapters read the
 * effective configuration from the shared manager snapshot, so defaults are
 * never duplicated between frameworks.
 */
import type { NotificationConfig, NotificationConfigInput, NotificationPosition, NotificationType } from './types';

/** Supported notification types in display order. */
export const NOTIFICATION_TYPES: readonly NotificationType[] = ['success', 'error', 'warning', 'info'];

/** Supported container positions. */
export const NOTIFICATION_POSITIONS: readonly NotificationPosition[] = [
    'top-right',
    'top-left',
    'top-center',
    'bottom-right',
    'bottom-left',
    'bottom-center',
];

/** Default global configuration. */
export const DEFAULT_NOTIFICATION_CONFIG: NotificationConfig = {
    position: 'top-right',
    mobilePosition: 'top-center',
    durations: {
        success: 4000,
        info: 5000,
        warning: 6000,
        error: 7000,
    },
    maxVisible: 5,
    maxQueue: 50,
    pauseOnHover: true,
    showCloseButton: true,
    showProgress: true,
    animations: true,
    exitDuration: 180,
};

function positiveInteger(value: number | undefined, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return fallback;
    }

    return Math.max(0, Math.floor(value));
}

/**
 * Merge a partial configuration over a base configuration.
 * Invalid or out-of-range numeric values fall back to the base value.
 */
export function mergeNotificationConfig(base: NotificationConfig, input: NotificationConfigInput | undefined): NotificationConfig {
    if (!input) {
        return { ...base, durations: { ...base.durations } };
    }

    const durations = { ...base.durations };
    if (input.durations) {
        for (const type of NOTIFICATION_TYPES) {
            const candidate = input.durations[type];
            if (typeof candidate === 'number' && Number.isFinite(candidate)) {
                durations[type] = Math.max(0, Math.floor(candidate));
            }
        }
    }

    return {
        position: input.position && NOTIFICATION_POSITIONS.includes(input.position) ? input.position : base.position,
        mobilePosition: input.mobilePosition && NOTIFICATION_POSITIONS.includes(input.mobilePosition) ? input.mobilePosition : base.mobilePosition,
        durations,
        maxVisible: Math.max(1, positiveInteger(input.maxVisible, base.maxVisible)),
        maxQueue: positiveInteger(input.maxQueue, base.maxQueue),
        pauseOnHover: typeof input.pauseOnHover === 'boolean' ? input.pauseOnHover : base.pauseOnHover,
        showCloseButton: typeof input.showCloseButton === 'boolean' ? input.showCloseButton : base.showCloseButton,
        showProgress: typeof input.showProgress === 'boolean' ? input.showProgress : base.showProgress,
        animations: typeof input.animations === 'boolean' ? input.animations : base.animations,
        exitDuration: positiveInteger(input.exitDuration, base.exitDuration),
    };
}
