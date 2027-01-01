/**
 * TypeScript contracts for the Branble Taxonomy API (`/api/v1`).
 */

import type { SeoMetadata } from './seo';

export interface TaxonomyItem {
    id: string;
    key: string;
    name: string;
    singular_label?: string;
    plural_label?: string;
    description: string | null;
    seo?: SeoMetadata | null;
    is_builtin?: boolean;
    is_hierarchical: boolean;
    is_enabled: boolean;
    content_types: string[];
    created_at: string | null;
    updated_at: string | null;
}

export interface TermItem {
    id: string;
    taxonomy?: string;
    name: string;
    slug: string;
    description: string | null;
    seo?: SeoMetadata | null;
    sort_order: number;
    parent_id: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    children?: TermItem[];
}

export interface ContentTermAssociation {
    id: string;
    taxonomy?: string;
    name: string;
    slug: string;
    parent_id: string | null;
}

export interface TaxonomyListParams {
    page?: number;
    per_page?: number;
    q?: string;
    sort?: string;
    enabled?: boolean | number;
    content_type?: string;
}

export interface TermListParams {
    page?: number;
    per_page?: number;
    q?: string;
    sort?: string;
    parent_id?: string | null;
    hierarchical?: boolean | number;
}

export interface CreateTaxonomyPayload {
    key: string;
    name: string;
    singular_label?: string | null;
    plural_label?: string | null;
    description?: string | null;
    seo?: SeoMetadata | null;
    is_hierarchical?: boolean;
    is_enabled?: boolean;
    content_types?: string[];
}

export interface UpdateTaxonomyPayload {
    key?: string;
    name?: string;
    singular_label?: string | null;
    plural_label?: string | null;
    description?: string | null;
    seo?: SeoMetadata | null;
    is_hierarchical?: boolean;
    is_enabled?: boolean;
    content_types?: string[];
}

export interface CreateTermPayload {
    name: string;
    slug?: string;
    description?: string | null;
    seo?: SeoMetadata | null;
    parent_id?: string | null;
    sort_order?: number;
}

export interface UpdateTermPayload {
    name?: string;
    slug?: string;
    description?: string | null;
    seo?: SeoMetadata | null;
    parent_id?: string | null;
    sort_order?: number;
}
