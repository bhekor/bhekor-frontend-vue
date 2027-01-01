import { apiData } from './api';
import type {
    CreateThemeTemplatePayload,
    PaginationMeta,
    TemplateAssignment,
    TemplateAssignmentInput,
    TemplateListParams,
    TemplateResolveParams,
    TemplateResolveResult,
    ThemeTemplate,
    UpdateThemeTemplatePayload,
} from '../types/theme-builder';

const BASE = '/api/v1/builder/templates';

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

export async function listThemeTemplates(params: TemplateListParams = {}): Promise<{ items: ThemeTemplate[]; meta: PaginationMeta }> {
    const envelope = await apiData<ThemeTemplate[]>(`${BASE}${toQuery({ ...params, include_document: 0 })}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta,
    };
}

export async function getThemeTemplate(id: string): Promise<ThemeTemplate> {
    const { data } = await apiData<ThemeTemplate>(`${BASE}/${encodeURIComponent(id)}`);
    return data;
}

export async function createThemeTemplate(payload: CreateThemeTemplatePayload): Promise<ThemeTemplate> {
    const { data } = await apiData<ThemeTemplate>(BASE, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateThemeTemplate(id: string, payload: UpdateThemeTemplatePayload): Promise<ThemeTemplate> {
    const { data } = await apiData<ThemeTemplate>(`${BASE}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deleteThemeTemplate(id: string): Promise<void> {
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}

export async function listTemplateAssignments(id: string): Promise<TemplateAssignment[]> {
    const { data } = await apiData<TemplateAssignment[]>(`${BASE}/${encodeURIComponent(id)}/assignments`);
    return data;
}

export async function replaceTemplateAssignments(id: string, assignments: TemplateAssignmentInput[]): Promise<TemplateAssignment[]> {
    const { data } = await apiData<TemplateAssignment[]>(`${BASE}/${encodeURIComponent(id)}/assignments`, {
        method: 'PUT',
        body: JSON.stringify({ assignments }),
    });
    return data;
}

export async function resolveThemeTemplates(params: TemplateResolveParams): Promise<TemplateResolveResult> {
    const { data } = await apiData<TemplateResolveResult>(`${BASE}/resolve${toQuery({ ...params })}`);
    return data;
}
