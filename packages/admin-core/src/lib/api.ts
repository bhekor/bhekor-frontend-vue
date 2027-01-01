import type { ApiErrorBody, ApiFieldError, ApiSuccessEnvelope } from '../types/api';

/**
 * Session-authenticated JSON API helper for `/api/v1`.
 * Sends credentials and the Laravel XSRF token from the cookie.
 */

export class ApiClientError extends Error {
    readonly status: number;
    readonly code: string;
    readonly fields: ApiFieldError[];
    readonly requestId?: string;

    constructor(status: number, body: ApiErrorBody['error']) {
        super(body.message || 'Request failed');
        this.name = 'ApiClientError';
        this.status = status;
        this.code = body.code || 'UNKNOWN';
        this.fields = body.details?.fields ?? [];
        this.requestId = body.request_id;
    }
}

export function readXsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : null;
}

function fieldErrorsToMap(fields: ApiFieldError[]): Record<string, string> {
    const map: Record<string, string> = {};
    for (const field of fields) {
        if (!map[field.field]) {
            map[field.field] = field.message;
        }
    }
    return map;
}

export function apiFieldErrorsToMap(error: unknown): Record<string, string> {
    if (error instanceof ApiClientError) {
        return fieldErrorsToMap(error.fields);
    }
    return {};
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    headers.set('X-Requested-With', 'XMLHttpRequest');

    const xsrf = readXsrfToken();
    if (xsrf) {
        headers.set('X-XSRF-TOKEN', xsrf);
    }

    if (init.body !== undefined && !headers.has('Content-Type') && !(init.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(path, {
        ...init,
        headers,
        credentials: 'same-origin',
    });

    if (response.status === 204) {
        return undefined as T;
    }

    const payload = (await response.json().catch(() => null)) as ApiSuccessEnvelope<T> | ApiErrorBody | null;

    if (!response.ok) {
        const errorBody = payload && 'error' in payload ? payload.error : { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' };
        throw new ApiClientError(response.status, errorBody);
    }

    if (payload && 'data' in payload) {
        return payload as T;
    }

    return payload as T;
}

export async function apiData<T>(path: string, init?: RequestInit): Promise<{ data: T; meta: Record<string, unknown> }> {
    return apiRequest<ApiSuccessEnvelope<T>>(path, init);
}
