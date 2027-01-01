import { ApiClientError, apiData } from './api';
import type { MediaItem, MediaListParams, MediaListResult, MediaUsageResult, MediaVisibility, UpdateMediaPayload } from '../types/media';

const BASE = '/api/v1';

function toQuery(params: MediaListParams): string {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') {
            return;
        }
        search.set(key, String(value));
    });
    const query = search.toString();
    return query ? `?${query}` : '';
}

function readXsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : null;
}

/** Authenticated preview URL for a media public UUID (session cookie required). */
export function mediaFileUrl(id: string, variant?: string): string {
    const base = `${BASE}/media/${encodeURIComponent(id)}/file`;
    if (!variant || variant === 'original') {
        return base;
    }
    return `${base}?variant=${encodeURIComponent(variant)}`;
}

export async function listMedia(params: MediaListParams = {}): Promise<MediaListResult> {
    const envelope = await apiData<MediaItem[]>(`${BASE}/media${toQuery(params)}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as MediaListResult['meta'],
    };
}

export async function getMedia(id: string): Promise<MediaItem> {
    const { data } = await apiData<MediaItem>(`${BASE}/media/${encodeURIComponent(id)}`);
    return data;
}

export async function updateMedia(id: string, payload: UpdateMediaPayload): Promise<MediaItem> {
    const { data } = await apiData<MediaItem>(`${BASE}/media/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function getMediaUsage(id: string): Promise<MediaUsageResult & { meta?: Record<string, unknown> }> {
    const envelope = await apiData<MediaUsageResult>(`${BASE}/media/${encodeURIComponent(id)}/usage`);
    return { ...envelope.data, meta: envelope.meta };
}

export async function replaceMedia(
    id: string,
    file: File,
    options: { title?: string; alt_text?: string; caption?: string; description?: string; visibility?: string } = {},
): Promise<MediaItem> {
    const form = new FormData();
    form.append('file', file);
    if (options.title) {
        form.append('title', options.title);
    }
    if (options.alt_text) {
        form.append('alt_text', options.alt_text);
    }
    if (options.caption) {
        form.append('caption', options.caption);
    }
    if (options.description) {
        form.append('description', options.description);
    }
    if (options.visibility) {
        form.append('visibility', options.visibility);
    }

    const xsrf = readXsrfToken();
    const response = await fetch(`${BASE}/media/${encodeURIComponent(id)}/replace`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}),
        },
        body: form,
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.data) {
        throw new ApiClientError(response.status, payload?.error ?? { code: 'INTERNAL_ERROR', message: 'Replace failed.' });
    }
    return payload.data as MediaItem;
}

export async function deleteMedia(id: string): Promise<void> {
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/media/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}

export async function restoreMedia(id: string): Promise<MediaItem> {
    const { data } = await apiData<MediaItem>(`${BASE}/media/${encodeURIComponent(id)}/restore`, {
        method: 'POST',
    });
    return data;
}

export interface UploadMediaOptions {
    title?: string;
    alt_text?: string;
    description?: string;
    visibility?: MediaVisibility;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
}

/**
 * Upload a single file via XHR so upload progress and abort are supported.
 */
export function uploadMedia(file: File, options: UploadMediaOptions = {}): Promise<MediaItem> {
    return new Promise((resolve, reject) => {
        const form = new FormData();
        form.append('file', file);
        if (options.title) {
            form.append('title', options.title);
        }
        if (options.alt_text) {
            form.append('alt_text', options.alt_text);
        }
        if (options.description) {
            form.append('description', options.description);
        }
        if (options.visibility) {
            form.append('visibility', options.visibility);
        }

        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${BASE}/media`);
        xhr.withCredentials = true;
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        const xsrf = readXsrfToken();
        if (xsrf) {
            xhr.setRequestHeader('X-XSRF-TOKEN', xsrf);
        }

        xhr.upload.onprogress = (event) => {
            if (!options.onProgress || !event.lengthComputable) {
                return;
            }
            options.onProgress(Math.round((event.loaded / event.total) * 100));
        };

        xhr.onload = () => {
            let payload: {
                data?: MediaItem;
                error?: {
                    code: string;
                    message: string;
                    details?: { fields?: { field: string; code: string; message: string }[] };
                    request_id?: string;
                };
            } | null = null;
            try {
                payload = JSON.parse(xhr.responseText);
            } catch {
                payload = null;
            }

            if (xhr.status >= 200 && xhr.status < 300 && payload?.data) {
                resolve(payload.data);
                return;
            }

            reject(new ApiClientError(xhr.status, payload?.error ?? { code: 'INTERNAL_ERROR', message: 'Upload failed.' }));
        };

        xhr.onerror = () => {
            reject(new ApiClientError(0, { code: 'INTERNAL_ERROR', message: 'Network error during upload.' }));
        };

        xhr.onabort = () => {
            reject(new ApiClientError(0, { code: 'ABORTED', message: 'Upload cancelled.' }));
        };

        if (options.signal) {
            if (options.signal.aborted) {
                xhr.abort();
                return;
            }
            options.signal.addEventListener('abort', () => xhr.abort(), { once: true });
        }

        xhr.send(form);
    });
}
