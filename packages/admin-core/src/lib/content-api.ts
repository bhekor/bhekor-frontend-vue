import { apiData } from './api';
import type {
    ContentItem,
    ContentListParams,
    ContentPreviewResult,
    ContentRevision,
    ContentType,
    ContentWorkflowEvent,
    CreateContentPayload,
    FieldDefinition,
    FieldDefinitionPayload,
    PaginationMeta,
    UpdateContentPayload,
} from '../types/content';

const BASE = '/api/v1';

function toQuery(params: ContentListParams): string {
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

export async function listContentTypes(): Promise<ContentType[]> {
    const { data } = await apiData<ContentType[]>(`${BASE}/content-types`);
    return data;
}

export async function getContentType(key: string): Promise<ContentType> {
    const { data } = await apiData<ContentType>(`${BASE}/content-types/${encodeURIComponent(key)}`);
    return data;
}

export interface CreateContentTypePayload {
    key: string;
    name: string;
    singular_label?: string | null;
    plural_label?: string | null;
    description?: string | null;
    is_enabled?: boolean;
    settings?: Partial<import('../types/content').ContentTypeSettings> & {
        features?: Partial<import('../types/content').ContentTypeFeatures>;
    };
    taxonomies?: string[];
}

export type UpdateContentTypePayload = Partial<CreateContentTypePayload>;

export async function createContentType(payload: CreateContentTypePayload): Promise<ContentType> {
    const { data } = await apiData<ContentType>(`${BASE}/content-types`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateContentType(key: string, payload: UpdateContentTypePayload): Promise<ContentType> {
    const { data } = await apiData<ContentType>(`${BASE}/content-types/${encodeURIComponent(key)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deleteContentType(key: string): Promise<{ key: string; deleted: boolean }> {
    const { data } = await apiData<{ key: string; deleted: boolean }>(`${BASE}/content-types/${encodeURIComponent(key)}`, {
        method: 'DELETE',
    });
    return data;
}

export async function listContents(params: ContentListParams = {}): Promise<{ items: ContentItem[]; meta: PaginationMeta }> {
    const envelope = await apiData<ContentItem[]>(`${BASE}/contents${toQuery(params)}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta,
    };
}

export async function getContent(id: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}`);
    return data;
}

export async function createContent(payload: CreateContentPayload): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function importLegacyContentBody(id: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/import-legacy-body`, {
        method: 'POST',
    });
    return data;
}

export async function updateContent(id: string, payload: UpdateContentPayload): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function previewContent(id: string): Promise<ContentPreviewResult> {
    const { data } = await apiData<ContentPreviewResult>(`${BASE}/contents/${encodeURIComponent(id)}/preview`);
    return data;
}

export async function listFieldDefinitions(typeKey: string): Promise<FieldDefinition[]> {
    const { data } = await apiData<FieldDefinition[]>(`${BASE}/content-types/${encodeURIComponent(typeKey)}/fields`);
    return data;
}

export async function createFieldDefinition(typeKey: string, payload: FieldDefinitionPayload): Promise<FieldDefinition> {
    const { data } = await apiData<FieldDefinition>(`${BASE}/content-types/${encodeURIComponent(typeKey)}/fields`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateFieldDefinition(typeKey: string, fieldId: string, payload: Partial<FieldDefinitionPayload>): Promise<FieldDefinition> {
    const { data } = await apiData<FieldDefinition>(`${BASE}/content-types/${encodeURIComponent(typeKey)}/fields/${encodeURIComponent(fieldId)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deleteFieldDefinition(typeKey: string, fieldId: string): Promise<void> {
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/content-types/${encodeURIComponent(typeKey)}/fields/${encodeURIComponent(fieldId)}`, {
        method: 'DELETE',
    });
}

export async function reorderFieldDefinitions(
    typeKey: string,
    fields: { id: string; sort_order: number }[],
): Promise<FieldDefinition[]> {
    const { data } = await apiData<FieldDefinition[]>(`${BASE}/content-types/${encodeURIComponent(typeKey)}/fields/reorder`, {
        method: 'PUT',
        body: JSON.stringify({ fields }),
    });
    return data;
}

export async function deleteContent(id: string): Promise<void> {
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/contents/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}

export async function restoreContent(id: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/restore`, {
        method: 'POST',
    });
    return data;
}

export async function publishContent(id: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
    });
    return data;
}

export async function scheduleContent(id: string, scheduledPublishAt: string, note?: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/schedule`, {
        method: 'POST',
        body: JSON.stringify({ scheduled_publish_at: scheduledPublishAt, note }),
    });
    return data;
}

export async function submitContentForReview(id: string, note?: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/submit-for-review`, {
        method: 'POST',
        body: JSON.stringify({ note }),
    });
    return data;
}

export async function rejectContentReview(id: string, note?: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/reject-review`, {
        method: 'POST',
        body: JSON.stringify({ note }),
    });
    return data;
}

export async function unpublishContent(id: string, note?: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/unpublish`, {
        method: 'POST',
        body: JSON.stringify({ note }),
    });
    return data;
}

export async function archiveContent(id: string, note?: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/archive`, {
        method: 'POST',
        body: JSON.stringify({ note }),
    });
    return data;
}

export async function restoreArchivedContent(id: string, note?: string): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/restore-archived`, {
        method: 'POST',
        body: JSON.stringify({ note }),
    });
    return data;
}

export async function listContentWorkflowHistory(
    id: string,
    params: { page?: number; per_page?: number } = {},
): Promise<{ items: ContentWorkflowEvent[]; meta: PaginationMeta }> {
    const envelope = await apiData<ContentWorkflowEvent[]>(`${BASE}/contents/${encodeURIComponent(id)}/workflow-history${toQuery(params)}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta,
    };
}

export async function listRevisions(
    id: string,
    params: { page?: number; per_page?: number } = {},
): Promise<{ items: ContentRevision[]; meta: PaginationMeta }> {
    const envelope = await apiData<ContentRevision[]>(`${BASE}/contents/${encodeURIComponent(id)}/revisions${toQuery(params)}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta,
    };
}

export async function getRevision(id: string, revisionNumber: number): Promise<ContentRevision> {
    const { data } = await apiData<ContentRevision>(`${BASE}/contents/${encodeURIComponent(id)}/revisions/${revisionNumber}`);
    return data;
}

export async function restoreRevision(id: string, revisionNumber: number): Promise<ContentItem> {
    const { data } = await apiData<ContentItem>(`${BASE}/contents/${encodeURIComponent(id)}/revisions/${revisionNumber}/restore`, { method: 'POST' });
    return data;
}
