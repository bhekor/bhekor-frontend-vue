import { apiData } from './api';
import type { BuilderComponent, BuilderComponentListResult, MaterializedComponent, TemplateLibraryCategory } from '../types/builder-components';
import type { BuilderElement } from '../types/builder-document';
import type { ThemeTemplate } from '../types/theme-builder';

const BASE = '/api/v1/builder';

export async function listBuilderComponents(
    params: {
        page?: number;
        perPage?: number;
        q?: string;
        category?: string;
        status?: string;
        publishedOnly?: boolean;
    } = {},
): Promise<BuilderComponentListResult> {
    const query = new URLSearchParams();
    query.set('page', String(params.page ?? 1));
    query.set('per_page', String(params.perPage ?? 20));
    if (params.q) query.set('q', params.q);
    if (params.category) query.set('category', params.category);
    if (params.status) query.set('status', params.status);
    if (params.publishedOnly) query.set('published_only', '1');

    const envelope = await apiData<BuilderComponent[]>(`${BASE}/components?${query.toString()}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as BuilderComponentListResult['meta'],
    };
}

export async function getBuilderComponent(id: string, includeDocument = true): Promise<BuilderComponent> {
    const query = includeDocument ? '?include_document=1' : '';
    const { data } = await apiData<BuilderComponent>(`${BASE}/components/${encodeURIComponent(id)}${query}`);
    return data;
}

export async function createBuilderComponent(payload: {
    name: string;
    description?: string | null;
    category: string;
    component_key?: string;
    root: BuilderElement;
    styles?: Record<string, unknown>;
    version?: string;
}): Promise<BuilderComponent> {
    const { data } = await apiData<BuilderComponent>(`${BASE}/components`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateBuilderComponent(id: string, payload: Record<string, unknown>): Promise<BuilderComponent> {
    const { data } = await apiData<BuilderComponent>(`${BASE}/components/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function publishBuilderComponent(id: string): Promise<BuilderComponent> {
    const { data } = await apiData<BuilderComponent>(`${BASE}/components/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
    });
    return data;
}

export async function unpublishBuilderComponent(id: string): Promise<BuilderComponent> {
    const { data } = await apiData<BuilderComponent>(`${BASE}/components/${encodeURIComponent(id)}/unpublish`, {
        method: 'POST',
    });
    return data;
}

export async function deleteBuilderComponent(id: string): Promise<void> {
    await apiData(`${BASE}/components/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function materializeBuilderComponent(id: string): Promise<MaterializedComponent> {
    const { data } = await apiData<MaterializedComponent>(`${BASE}/components/${encodeURIComponent(id)}/materialize`, {
        method: 'POST',
    });
    return data;
}

export async function restoreBuilderComponentVersion(id: string, versionId: string): Promise<BuilderComponent> {
    const { data } = await apiData<BuilderComponent>(
        `${BASE}/components/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
        { method: 'POST' },
    );
    return data;
}

export async function listTemplateLibrary(
    params: {
        page?: number;
        perPage?: number;
        q?: string;
        category?: string;
        kind?: string;
    } = {},
): Promise<{ items: ThemeTemplate[]; meta: Record<string, unknown> }> {
    const query = new URLSearchParams();
    query.set('page', String(params.page ?? 1));
    query.set('per_page', String(params.perPage ?? 20));
    if (params.q) query.set('q', params.q);
    if (params.category) query.set('category', params.category);
    if (params.kind) query.set('kind', params.kind);

    const envelope = await apiData<ThemeTemplate[]>(`${BASE}/template-library?${query.toString()}`);
    return { items: envelope.data, meta: envelope.meta as Record<string, unknown> };
}

export async function listTemplateLibraryCategories(): Promise<TemplateLibraryCategory[]> {
    const { data } = await apiData<TemplateLibraryCategory[]>(`${BASE}/template-library/categories`);
    return data;
}

export async function previewTemplateLibraryItem(id: string): Promise<Record<string, unknown>> {
    const { data } = await apiData<Record<string, unknown>>(`${BASE}/template-library/${encodeURIComponent(id)}/preview`);
    return data;
}

export async function importTemplateLibraryItem(payload: {
    source_template_id: string;
    title?: string;
    description?: string;
    template_kind?: string;
    copy_assignments?: boolean;
}): Promise<Record<string, unknown>> {
    const { data } = await apiData<Record<string, unknown>>(`${BASE}/template-library/import`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}
