import { apiData } from './api';
import type { ExtensionInspectResult, ExtensionListResult, ExtensionPackage, ExtensionPermissionSummary } from '../types/extensions';

const BASE = '/api/v1';

function readXsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : null;
}

function uploadForm<T>(url: string, form: FormData): Promise<T> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);
        xhr.withCredentials = true;
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        const xsrf = readXsrfToken();
        if (xsrf) {
            xhr.setRequestHeader('X-XSRF-TOKEN', xsrf);
        }
        xhr.onload = () => {
            try {
                const body = JSON.parse(xhr.responseText);
                if (xhr.status >= 200 && xhr.status < 300) {
                    resolve(body.data as T);
                } else {
                    reject(body);
                }
            } catch (error) {
                reject(error);
            }
        };
        xhr.onerror = () => reject(new Error('Network error'));
        xhr.send(form);
    });
}

export async function listExtensions(page = 1, perPage = 20): Promise<ExtensionListResult> {
    const envelope = await apiData<ExtensionPackage[]>(`${BASE}/extensions?page=${page}&per_page=${perPage}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as ExtensionListResult['meta'],
    };
}

export async function getExtension(id: string): Promise<ExtensionPackage> {
    const { data } = await apiData<ExtensionPackage>(`${BASE}/extensions/${encodeURIComponent(id)}`);
    return data;
}

export function inspectExtension(file: File): Promise<ExtensionInspectResult> {
    const form = new FormData();
    form.append('package', file);
    return uploadForm(`${BASE}/extensions/inspect`, form);
}

export function installExtension(file: File): Promise<{ extension: ExtensionPackage; warnings: string[] }> {
    const form = new FormData();
    form.append('package', file);
    form.append('confirm', '1');
    return uploadForm(`${BASE}/extensions/install`, form);
}

export async function activateExtension(id: string): Promise<ExtensionPackage> {
    const { data } = await apiData<ExtensionPackage>(`${BASE}/extensions/${encodeURIComponent(id)}/activate`, {
        method: 'POST',
    });
    return data;
}

export async function deactivateExtension(id: string): Promise<ExtensionPackage> {
    const { data } = await apiData<ExtensionPackage>(`${BASE}/extensions/${encodeURIComponent(id)}/deactivate`, {
        method: 'POST',
    });
    return data;
}

export function updateExtension(id: string, file: File): Promise<{ extension: ExtensionPackage; report: Record<string, unknown> }> {
    const form = new FormData();
    form.append('package', file);
    return uploadForm(`${BASE}/extensions/${encodeURIComponent(id)}/update`, form);
}

export async function uninstallExtension(id: string): Promise<void> {
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/extensions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}

export async function getExtensionPermissions(id: string): Promise<ExtensionPermissionSummary> {
    const { data } = await apiData<ExtensionPermissionSummary>(`${BASE}/extensions/${encodeURIComponent(id)}/permissions`);
    return data;
}

export async function approveExtensionPermissions(
    id: string,
    approved: string[],
): Promise<{ extension: ExtensionPackage; permissions: ExtensionPermissionSummary }> {
    const { data } = await apiData<{ extension: ExtensionPackage; permissions: ExtensionPermissionSummary }>(
        `${BASE}/extensions/${encodeURIComponent(id)}/permissions`,
        {
            method: 'PUT',
            body: JSON.stringify({ approved }),
        },
    );
    return data;
}
