/**
 * Explicit API-operation notification helpers.
 *
 * Notifications are opt-in: nothing here hooks `fetch` or auto-toasts every
 * response. Call these helpers at mutation boundaries so callers can decide
 * when a success/error toast is appropriate.
 *
 * Works with any backend runtime: it inspects a small duck-typed error shape
 * (`status`, `message`, `fields`) rather than importing Laravel or API client
 * types, so Rust and Go error envelopes can be handled by mapping them to the
 * same shape.
 */
import { toast as defaultToast } from '../toast';
import type { NotificationOptions, ToastApi } from '../types';

/** Duck-typed error description shared by API clients across runtimes. */
export interface ApiErrorLike {
    status?: number;
    code?: string;
    message?: string;
    fields?: readonly unknown[];
}

/** Normalised view of an unknown thrown value. */
export interface NormalizedApiError {
    status?: number;
    code?: string;
    message?: string;
    fields: readonly unknown[];
    isValidation: boolean;
    isNetwork: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object';
}

/** Extract a consistent description from any thrown API/network error. */
export function normalizeApiError(error: unknown): NormalizedApiError {
    if (!isRecord(error)) {
        return {
            message: typeof error === 'string' ? error : undefined,
            fields: [],
            isValidation: false,
            isNetwork: false,
        };
    }

    const status = typeof error.status === 'number' ? error.status : undefined;
    const message = typeof error.message === 'string' && error.message.trim() !== '' ? error.message : undefined;
    const code = typeof error.code === 'string' ? error.code : undefined;
    const fields = Array.isArray(error.fields) ? error.fields : [];
    const isValidation = status === 422 || fields.length > 0 || code === 'VALIDATION_ERROR';
    const isNetwork =
        status === undefined &&
        (error instanceof TypeError || (message !== undefined && /failed to fetch|networkerror|load failed|network request failed/i.test(message)));

    return { status, code, message, fields, isValidation, isNetwork };
}

/**
 * Convert an API/network error into a user-facing message.
 * Validation errors return the server message (inline field errors remain
 * the primary UI for them).
 */
export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
    const normalized = normalizeApiError(error);

    if (normalized.isValidation) {
        return normalized.message ?? 'Please check the highlighted fields.';
    }
    if (normalized.isNetwork) {
        return 'Network error. Check your connection and try again.';
    }

    switch (normalized.status) {
        case 401:
            return 'Your session has expired. Please sign in again.';
        case 403:
            return normalized.message ?? 'You do not have permission to perform this action.';
        case 404:
            return normalized.message ?? 'The requested resource could not be found.';
        case 409:
            return normalized.message ?? 'This item changed elsewhere. Refresh and try again.';
        default:
            break;
    }

    if (normalized.status !== undefined && normalized.status >= 500) {
        return 'The server could not complete the request. Please try again.';
    }

    return normalized.message ?? fallback;
}

/** Options for `notifyApiError`. */
export interface NotifyApiErrorOptions {
    /** Fallback copy when the error has no message. */
    fallback?: string;
    /** Optional bold heading. */
    title?: string;
    /** Toast API override (tests or isolated managers). */
    api?: ToastApi;
    /**
     * Show a toast even for validation errors. Defaults to `false` because
     * validation feedback belongs beside the relevant fields.
     */
    toastValidation?: boolean;
    /** Optional dedupe key so repeated identical failures do not stack. */
    dedupeKey?: string;
}

/**
 * Show an error toast for an API/network failure.
 * Returns `false` when the error was intentionally skipped (validation).
 */
export function notifyApiError(error: unknown, options: NotifyApiErrorOptions = {}): boolean {
    const normalized = normalizeApiError(error);
    if (normalized.isValidation && !options.toastValidation) {
        return false;
    }

    const api = options.api ?? defaultToast;
    const message = apiErrorMessage(error, options.fallback ?? 'Something went wrong. Please try again.');
    api.error(message, {
        title: options.title,
        dedupeKey: options.dedupeKey ?? `api-error:${normalized.status ?? 'network'}:${message}`,
    });

    return true;
}

/** Show a success toast for a completed API operation. */
export function notifyApiSuccess(message: string, options: NotificationOptions = {}, api: ToastApi = defaultToast): string {
    return api.success(message, options);
}

/** Messages accepted by `withApiNotification`. */
export interface ApiNotificationMessages<T> {
    /** Text shown after the operation resolves. */
    success: string | ((value: T) => string);
    /** Fallback text when the operation rejects without a useful message. */
    error?: string;
    /** Optional bold heading for the error toast. */
    errorTitle?: string;
    /**
     * When true a validation error also renders a toast. Defaults to false so
     * inline field errors remain the only validation feedback.
     */
    toastValidation?: boolean;
    /** Optional dedupe key for the error toast. */
    dedupeKey?: string;
    /** Toast API override. */
    api?: ToastApi;
}

/**
 * Run an API operation and show a success or error toast explicitly.
 * The original value/error is always preserved. When `loading` is provided the
 * shared `toast.promise` lifecycle is used so a loading toast is never left
 * behind.
 */
export async function withApiNotification<T>(
    operation: Promise<T> | (() => Promise<T>),
    messages: ApiNotificationMessages<T>,
    options: { loading?: string } = {},
): Promise<T> {
    const api = messages.api ?? defaultToast;
    const loadingId = options.loading !== undefined ? api.info(options.loading, { duration: 0 }) : null;

    try {
        const value = typeof operation === 'function' ? await operation() : await operation;
        const text = typeof messages.success === 'function' ? messages.success(value) : messages.success;
        if (loadingId !== null) {
            api.update(loadingId, { type: 'success', title: undefined, message: text });
        } else {
            api.success(text);
        }

        return value;
    } catch (error) {
        const normalized = normalizeApiError(error);
        const skipToast = normalized.isValidation && !messages.toastValidation;

        if (loadingId !== null) {
            if (skipToast) {
                api.dismiss(loadingId);
            } else {
                api.update(loadingId, {
                    type: 'error',
                    title: messages.errorTitle,
                    message: apiErrorMessage(error, messages.error ?? 'Something went wrong. Please try again.'),
                });
            }
        } else if (!skipToast) {
            notifyApiError(error, {
                fallback: messages.error,
                title: messages.errorTitle,
                toastValidation: messages.toastValidation,
                dedupeKey: messages.dedupeKey,
                api,
            });
        }
        throw error;
    }
}
