import { apiData } from './api';
import type {
    BuilderDocument,
    BuilderDocumentListParams,
    BuilderDocumentRevision,
    BuilderRenderPayload,
    BuilderRenderResponse,
    BuilderWidget,
    CreateBuilderDocumentPayload,
    PaginationMeta,
    UpdateBuilderDocumentPayload,
} from '../types/builder';

const BASE = '/api/v1/builder';

function toQuery(params: BuilderDocumentListParams): string {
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

export async function listBuilderDocuments(params: BuilderDocumentListParams = {}): Promise<{ items: BuilderDocument[]; meta: PaginationMeta }> {
    const envelope = await apiData<BuilderDocument[]>(`${BASE}/documents${toQuery(params)}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta,
    };
}

export async function getBuilderDocument(id: string): Promise<BuilderDocument> {
    const { data } = await apiData<BuilderDocument>(`${BASE}/documents/${encodeURIComponent(id)}`);
    return data;
}

export async function createBuilderDocument(payload: CreateBuilderDocumentPayload): Promise<BuilderDocument> {
    const { data } = await apiData<BuilderDocument>(`${BASE}/documents`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateBuilderDocument(id: string, payload: UpdateBuilderDocumentPayload): Promise<BuilderDocument> {
    const { data } = await apiData<BuilderDocument>(`${BASE}/documents/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deleteBuilderDocument(id: string): Promise<void> {
    await apiData(`${BASE}/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function linkBuilderPage(id: string, live: boolean): Promise<BuilderDocument> {
    const { data } = await apiData<BuilderDocument>(BASE + '/documents/' + encodeURIComponent(id) + '/link-page', {
        method: 'POST',
        body: JSON.stringify({ confirm_public_page: live }),
    });
    return data;
}

export async function publishBuilderDocument(id: string): Promise<BuilderDocument> {
    const { data } = await apiData<BuilderDocument>(`${BASE}/documents/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
    });
    return data;
}

export async function listBuilderRevisions(
    documentId: string,
    params: { page?: number; per_page?: number } = {},
): Promise<{ items: BuilderDocumentRevision[]; meta: PaginationMeta }> {
    const envelope = await apiData<BuilderDocumentRevision[]>(`${BASE}/documents/${encodeURIComponent(documentId)}/revisions${toQuery(params)}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta,
    };
}

export async function getBuilderRevision(documentId: string, revisionId: string): Promise<BuilderDocumentRevision> {
    const { data } = await apiData<BuilderDocumentRevision>(
        `${BASE}/documents/${encodeURIComponent(documentId)}/revisions/${encodeURIComponent(revisionId)}`,
    );
    return data;
}

export async function restoreBuilderRevision(documentId: string, revisionId: string, expectedRevision?: number): Promise<BuilderDocument> {
    const { data } = await apiData<BuilderDocument>(
        `${BASE}/documents/${encodeURIComponent(documentId)}/revisions/${encodeURIComponent(revisionId)}/restore`,
        { method: 'POST', body: JSON.stringify({ expected_revision: expectedRevision }) },
    );
    return data;
}

export async function listBuilderWidgets(editingProfile?: 'block' | 'visual'): Promise<BuilderWidget[]> {
    const query = editingProfile ? `?editing_profile=${encodeURIComponent(editingProfile)}` : '';
    const { data } = await apiData<BuilderWidget[]>(`${BASE}/widgets${query}`);
    return data;
}

export async function renderBuilderDocument(payload: BuilderRenderPayload): Promise<BuilderRenderResponse> {
    const { data } = await apiData<BuilderRenderResponse>(`${BASE}/render`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function previewBuilderDocument(id: string, mode: 'preview' | 'published' = 'preview'): Promise<BuilderRenderResponse> {
    const { data } = await apiData<BuilderRenderResponse>(`${BASE}/documents/${encodeURIComponent(id)}/preview`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
    });
    return data;
}

export async function createBuilderPagePreview(
    id: string,
    payload: { document?: Record<string, unknown>; title?: string } = {},
): Promise<{ preview_path: string; token: string; expires_in: number }> {
    const { data } = await apiData<{ preview_path: string; token: string; expires_in: number }>(
        `${BASE}/documents/${encodeURIComponent(id)}/preview-session`,
        {
            method: 'POST',
            body: JSON.stringify(payload),
        },
    );
    return data;
}
