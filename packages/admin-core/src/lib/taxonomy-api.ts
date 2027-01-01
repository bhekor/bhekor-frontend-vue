import { apiData } from './api';
import type { PaginationMeta } from '../types/content';
import type {
    CreateTaxonomyPayload,
    CreateTermPayload,
    TaxonomyItem,
    TaxonomyListParams,
    TermItem,
    TermListParams,
    UpdateTaxonomyPayload,
    UpdateTermPayload,
} from '../types/taxonomy';

const BASE = '/api/v1';

function toQuery(params: Record<string, unknown>): string {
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

export async function listTaxonomies(params: TaxonomyListParams = {}): Promise<{ items: TaxonomyItem[]; meta: PaginationMeta }> {
    const envelope = await apiData<TaxonomyItem[]>(`${BASE}/taxonomies${toQuery({ ...params })}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta,
    };
}

export async function getTaxonomy(key: string): Promise<TaxonomyItem> {
    const { data } = await apiData<TaxonomyItem>(`${BASE}/taxonomies/${encodeURIComponent(key)}`);
    return data;
}

export async function createTaxonomy(payload: CreateTaxonomyPayload): Promise<TaxonomyItem> {
    const { data } = await apiData<TaxonomyItem>(`${BASE}/taxonomies`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateTaxonomy(key: string, payload: UpdateTaxonomyPayload): Promise<TaxonomyItem> {
    const { data } = await apiData<TaxonomyItem>(`${BASE}/taxonomies/${encodeURIComponent(key)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deleteTaxonomy(key: string): Promise<void> {
    await apiData<{ key: string; deleted: boolean }>(`${BASE}/taxonomies/${encodeURIComponent(key)}`, {
        method: 'DELETE',
    });
}

export async function listTerms(
    taxonomyKey: string,
    params: TermListParams = {},
): Promise<{ items: TermItem[]; meta: PaginationMeta & { hierarchical?: boolean } }> {
    const envelope = await apiData<TermItem[]>(`${BASE}/taxonomies/${encodeURIComponent(taxonomyKey)}/terms${toQuery({ ...params })}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta & { hierarchical?: boolean },
    };
}

export async function getTerm(id: string): Promise<TermItem> {
    const { data } = await apiData<TermItem>(`${BASE}/terms/${encodeURIComponent(id)}`);
    return data;
}

export async function createTerm(taxonomyKey: string, payload: CreateTermPayload): Promise<TermItem> {
    const { data } = await apiData<TermItem>(`${BASE}/taxonomies/${encodeURIComponent(taxonomyKey)}/terms`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateTerm(id: string, payload: UpdateTermPayload): Promise<TermItem> {
    const { data } = await apiData<TermItem>(`${BASE}/terms/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deleteTerm(id: string, options: { force?: boolean } = {}): Promise<void> {
    const query = options.force ? '?force=1' : '';
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/terms/${encodeURIComponent(id)}${query}`, {
        method: 'DELETE',
    });
}
