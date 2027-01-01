/**
 * TypeScript contracts for the Branble Media Library API (`/api/v1/media`).
 */

export type MediaCategory = 'image' | 'video' | 'audio' | 'document' | 'other';

export type MediaVisibility = 'private' | 'public';

export interface MediaAuthor {
    name: string;
}

export interface MediaVariantInfo {
    width: number | null;
    height: number | null;
    size_bytes: number | null;
    mime_type: string | null;
    url: string;
    public_url: string;
}

export interface MediaUsageEntry {
    type: string;
    label: string;
    resource_type: string;
    resource_id: string | null;
    resource_title: string | null;
    meta?: Record<string, unknown>;
}

export interface MediaUsageResult {
    id: string;
    referenced: boolean;
    usages: MediaUsageEntry[];
}

export interface MediaItem {
    id: string;
    original_filename: string;
    mime_type: string;
    extension: string;
    size_bytes: number;
    category: MediaCategory | string;
    visibility?: MediaVisibility | string;
    title: string | null;
    alt_text: string | null;
    caption?: string | null;
    description: string | null;
    width: number | null;
    height: number | null;
    checksum: string | null;
    variants?: Record<string, MediaVariantInfo>;
    replaced_at?: string | null;
    replacement_count?: number;
    uploaded_by?: MediaAuthor | null;
    created_at: string | null;
    updated_at: string | null;
    deleted_at: string | null;
}

/** Content ↔ media association as returned on content resources. */
export interface ContentMediaAssociation {
    id: string;
    role: string;
    sort_order: number;
    mime_type?: string;
    title?: string | null;
    visibility?: MediaVisibility | string;
}

export interface MediaCategoryCounts {
    all?: number;
    image?: number;
    video?: number;
    audio?: number;
    document?: number;
    other?: number;
    trash?: number;
    [key: string]: number | undefined;
}

export interface MediaListParams {
    page?: number;
    per_page?: number;
    q?: string;
    category?: MediaCategory | '';
    visibility?: MediaVisibility | '';
    sort?: string;
    deleted?: boolean | number;
    created_after?: string;
    created_before?: string;
    include_counts?: boolean | number;
}

export interface MediaListResult {
    items: MediaItem[];
    meta: {
        page: number;
        per_page: number;
        total: number;
        total_pages: number;
        category_counts?: MediaCategoryCounts;
        storage_bytes?: number;
        storage_quota_bytes?: number;
    };
}

export interface UpdateMediaPayload {
    title?: string | null;
    alt_text?: string | null;
    caption?: string | null;
    description?: string | null;
    visibility?: MediaVisibility;
}

export type MediaPermission = 'media.view' | 'media.upload' | 'media.update' | 'media.delete' | 'media.restore';
