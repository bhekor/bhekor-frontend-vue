/**
 * TypeScript contracts for the Builder API (`/api/v1/builder`).
 */

export type BuilderDocumentType = 'page' | 'template' | 'reusable_component';

export type BuilderDocumentStatus = 'draft' | 'published';

export interface BuilderAuthor {
    name: string;
}

export interface BuilderDocument {
    page_id?: string | null;
    id: string;
    type: BuilderDocumentType;
    title: string;
    description: string | null;
    status: BuilderDocumentStatus;
    format_version: string;
    revision_number: number;
    meta: Record<string, unknown>;
    document: Record<string, unknown>;
    published_at: string | null;
    created_at: string | null;
    updated_at: string | null;
    deleted_at?: string | null;
    created_by?: BuilderAuthor | null;
    updated_by?: BuilderAuthor | null;
}

export interface BuilderDocumentRevision {
    id: string;
    revision_number: number;
    note: string | null;
    created_at: string | null;
    created_by?: BuilderAuthor | null;
    snapshot: Record<string, unknown>;
}

export interface BuilderWidget {
    type: string;
    name: string;
    description: string | null;
    category: string;
    schema_version: string;
    settings_schema: Record<string, unknown>;
    default_settings: Record<string, unknown>;
    allows_children: boolean;
    registration_source: string;
    package_key?: string | null;
    package_version?: string | null;
    editing_profiles?: Array<'block' | 'visual'>;
    block_label?: string | null;
}

export interface BuilderDocumentListParams {
    page?: number;
    per_page?: number;
    type?: BuilderDocumentType | '';
    status?: BuilderDocumentStatus | '';
    q?: string;
    sort?: string;
}

export interface CreateBuilderDocumentPayload {
    create_page?: boolean;
    type: BuilderDocumentType;
    title: string;
    description?: string | null;
    meta?: Record<string, unknown>;
    document: Record<string, unknown>;
}

export interface UpdateBuilderDocumentPayload {
    expected_revision?: number;
    type?: BuilderDocumentType;
    title?: string;
    description?: string | null;
    meta?: Record<string, unknown>;
    document?: Record<string, unknown>;
}

export interface PaginationMeta {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
}

export interface BuilderRenderPayload {
    document: Record<string, unknown>;
    mode?: 'preview' | 'published';
    status?: 'draft' | 'published';
    content?: Record<string, unknown>;
    media_urls?: Record<string, string>;
}

export interface BuilderRenderResponse {
    html: string;
    css: string;
    warnings: string[];
    meta: Record<string, unknown>;
}
