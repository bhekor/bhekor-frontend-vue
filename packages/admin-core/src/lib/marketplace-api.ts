import { apiData } from './api';
import type { MarketplaceCategory, MarketplaceInstallResult, MarketplaceListResult, MarketplacePackage } from '../types/marketplace';

const BASE = '/api/v1/marketplace';

function readXsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : null;
}

export interface MarketplaceListParams {
    page?: number;
    perPage?: number;
    q?: string;
    type?: string;
    category?: string;
    featured?: boolean;
    listingStatus?: string;
    sort?: string;
    all?: boolean;
}

export async function listMarketplacePackages(params: MarketplaceListParams = {}): Promise<MarketplaceListResult> {
    const query = new URLSearchParams();
    query.set('page', String(params.page ?? 1));
    query.set('per_page', String(params.perPage ?? 20));
    if (params.q) query.set('q', params.q);
    if (params.type) query.set('type', params.type);
    if (params.category) query.set('category', params.category);
    if (params.featured !== undefined) query.set('featured', params.featured ? '1' : '0');
    if (params.listingStatus) query.set('listing_status', params.listingStatus);
    if (params.sort) query.set('sort', params.sort);
    if (params.all) query.set('all', '1');

    const envelope = await apiData<MarketplacePackage[]>(`${BASE}/packages?${query.toString()}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as MarketplaceListResult['meta'],
    };
}

export async function listMarketplaceCategories(): Promise<MarketplaceCategory[]> {
    const { data } = await apiData<MarketplaceCategory[]>(`${BASE}/categories`);
    return data;
}

export async function getMarketplacePackage(id: string): Promise<MarketplacePackage> {
    const { data } = await apiData<MarketplacePackage>(`${BASE}/packages/${encodeURIComponent(id)}`);
    return data;
}

export async function createMarketplacePackage(payload: Record<string, unknown>): Promise<MarketplacePackage> {
    const { data } = await apiData<MarketplacePackage>(`${BASE}/packages`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateMarketplacePackage(id: string, payload: Record<string, unknown>): Promise<MarketplacePackage> {
    const { data } = await apiData<MarketplacePackage>(`${BASE}/packages/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export function registerMarketplaceVersion(
    id: string,
    file: File,
    fields: Record<string, string>,
): Promise<{ package: MarketplacePackage; version: Record<string, unknown>; validation: Record<string, unknown> }> {
    return new Promise((resolve, reject) => {
        const form = new FormData();
        form.append('package', file);
        for (const [key, value] of Object.entries(fields)) {
            form.append(key, value);
        }
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${BASE}/packages/${encodeURIComponent(id)}/versions`);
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
                    resolve(body.data);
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

export async function validateMarketplacePackage(id: string, versionId?: string): Promise<Record<string, unknown>> {
    const { data } = await apiData<Record<string, unknown>>(`${BASE}/packages/${encodeURIComponent(id)}/validate`, {
        method: 'POST',
        body: JSON.stringify(versionId ? { version_id: versionId } : {}),
    });
    return data;
}

export async function publishMarketplacePackage(id: string): Promise<MarketplacePackage> {
    const { data } = await apiData<MarketplacePackage>(`${BASE}/packages/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
    });
    return data;
}

export async function unpublishMarketplacePackage(id: string): Promise<MarketplacePackage> {
    const { data } = await apiData<MarketplacePackage>(`${BASE}/packages/${encodeURIComponent(id)}/unpublish`, {
        method: 'POST',
    });
    return data;
}

export async function installMarketplacePackage(id: string, versionId?: string): Promise<MarketplaceInstallResult> {
    const { data } = await apiData<MarketplaceInstallResult>(`${BASE}/packages/${encodeURIComponent(id)}/install`, {
        method: 'POST',
        body: JSON.stringify({
            confirm: true,
            ...(versionId ? { version_id: versionId } : {}),
        }),
    });
    return data;
}
