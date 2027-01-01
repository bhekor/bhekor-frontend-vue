/**
 * Backend-independent flash-message normalisation.
 *
 * Any backend runtime (Laravel, Rust, Go, or a plugin) may expose a
 * `{ success | error | warning | info: string | string[] | { title, message } }`
 * shape. This module converts that payload into notifications using the shared
 * toast API; runtime-specific glue lives under `integrations/`.
 */
import { toast } from './toast';
import type { FlashMessage, NotificationType, ToastApi } from './types';

const FLASH_KEYS: readonly NotificationType[] = ['success', 'error', 'warning', 'info'];

function normalizeValue(value: unknown): { message: string; title?: string }[] {
    if (typeof value === 'string') {
        const trimmed = value.trim();

        return trimmed === '' ? [] : [{ message: trimmed }];
    }

    if (Array.isArray(value)) {
        return value.flatMap(normalizeValue);
    }

    if (value !== null && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        const message = typeof record.message === 'string' ? record.message.trim() : '';
        const title = typeof record.title === 'string' && record.title.trim() !== '' ? record.title.trim() : undefined;

        if (message !== '') {
            return [{ message, title }];
        }
        if (title !== undefined) {
            return [{ message: title }];
        }
    }

    return [];
}

/** Convert a raw flash payload into typed flash messages. */
export function normalizeFlash(input: unknown): FlashMessage[] {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
        return [];
    }

    const record = input as Record<string, unknown>;
    const messages: FlashMessage[] = [];

    for (const type of FLASH_KEYS) {
        for (const entry of normalizeValue(record[type])) {
            messages.push({ type, message: entry.message, title: entry.title });
        }
    }

    return messages;
}

/**
 * Display every message in a flash payload through the notification API.
 * Uses a `dedupeKey` so the same flash delivered twice in quick succession is
 * refreshed instead of duplicated.
 */
export function notifyFlash(input: unknown, api: ToastApi = toast): string[] {
    return normalizeFlash(input).map((flash) =>
        api.show({
            type: flash.type,
            title: flash.title,
            message: flash.message,
            dedupeKey: `flash:${flash.type}:${flash.title ?? ''}:${flash.message}`,
        }),
    );
}

/** Bind a flash notifier to a specific toast API (useful for tests or embedded runtimes). */
export function createFlashNotifier(api: ToastApi): (input: unknown) => string[] {
    return (input: unknown) => notifyFlash(input, api);
}
