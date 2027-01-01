import { apiData, apiRequest } from './api';
import type { WidgetPackage, WidgetPackageDocumentImpact, WidgetPackageInspectResult, WidgetPackageListResult } from '../types/widget-packages';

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

export async function listWidgetPackages(page = 1, perPage = 20): Promise<WidgetPackageListResult> {
    const envelope = await apiData<WidgetPackage[]>(`${BASE}/builder/widget-packages?page=${page}&per_page=${perPage}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as WidgetPackageListResult['meta'],
    };
}

export async function getWidgetPackage(id: string): Promise<WidgetPackage> {
    const { data } = await apiData<WidgetPackage>(`${BASE}/builder/widget-packages/${encodeURIComponent(id)}`);
    return data;
}

export function inspectWidgetPackage(file: File): Promise<WidgetPackageInspectResult> {
    const form = new FormData();
    form.append('package', file);
    return uploadForm(`${BASE}/builder/widget-packages/inspect`, form);
}

export function installWidgetPackage(file: File, activate = true): Promise<{ package: WidgetPackage; warnings: string[] }> {
    const form = new FormData();
    form.append('package', file);
    form.append('confirm', '1');
    form.append('activate', activate ? '1' : '0');
    return uploadForm(`${BASE}/builder/widget-packages`, form);
}

export async function activateWidgetPackage(id: string): Promise<WidgetPackage> {
    const { data } = await apiData<WidgetPackage>(`${BASE}/builder/widget-packages/${encodeURIComponent(id)}/activate`, {
        method: 'POST',
    });
    return data;
}

export async function deactivateWidgetPackage(id: string, force = false): Promise<WidgetPackage> {
    const { data } = await apiData<WidgetPackage>(`${BASE}/builder/widget-packages/${encodeURIComponent(id)}/deactivate`, {
        method: 'POST',
        body: JSON.stringify({ force }),
    });
    return data;
}

export function updateWidgetPackage(id: string, file: File): Promise<{ package: WidgetPackage; warnings: string[] }> {
    const form = new FormData();
    form.append('package', file);
    form.append('confirm', '1');
    return uploadForm(`${BASE}/builder/widget-packages/${encodeURIComponent(id)}/update`, form);
}

export async function uninstallWidgetPackage(id: string, force = false): Promise<void> {
    await apiRequest(`${BASE}/builder/widget-packages/${encodeURIComponent(id)}?force=${force ? '1' : '0'}`, {
        method: 'DELETE',
    });
}

export async function getWidgetPackageImpact(id: string): Promise<{ documents: WidgetPackageDocumentImpact[] }> {
    const { data } = await apiData<{ documents: WidgetPackageDocumentImpact[] }>(`${BASE}/builder/widget-packages/${encodeURIComponent(id)}/impact`);
    return data;
}
