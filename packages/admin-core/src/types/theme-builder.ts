/**
 * Theme Builder API contracts (`/api/v1/builder/templates`).
 */

import type { BuilderDocumentStatus } from './builder';

export type TemplateKind = 'header' | 'footer' | 'homepage' | 'single' | 'archive' | 'category' | 'author' | 'search' | '404';

export type AssignmentConditionType =
    | 'site.global'
    | 'header.all'
    | 'footer.all'
    | 'single.all'
    | 'archive.all'
    | 'content.type'
    | 'content.item'
    | 'content.posts'
    | 'content.pages'
    | 'taxonomy.taxonomy'
    | 'taxonomy.term'
    | 'taxonomy.category'
    | 'context.homepage'
    | 'context.author'
    | 'context.search'
    | 'context.404';

export interface TemplateAssignment {
    id: string;
    condition_type: AssignmentConditionType | string;
    condition_data: Record<string, unknown>;
    specificity: number;
    is_enabled: boolean;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface ThemeTemplate {
    id: string;
    type: 'template';
    title: string;
    description: string | null;
    status: BuilderDocumentStatus;
    template_kind: TemplateKind | string | null;
    format_version: string;
    revision_number: number;
    meta: Record<string, unknown>;
    is_customized?: boolean;
    assignment_status?: 'assigned' | 'unassigned' | 'disabled' | string;
    document?: Record<string, unknown>;
    assignments?: TemplateAssignment[];
    assignment_count?: number;
    enabled_assignment_count?: number;
    published_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface TemplateAssignmentInput {
    condition_type: AssignmentConditionType | string;
    condition_data?: Record<string, unknown>;
    is_enabled?: boolean;
}

export interface CreateThemeTemplatePayload {
    title: string;
    description?: string | null;
    template_kind: TemplateKind | string;
    document?: Record<string, unknown>;
    meta?: Record<string, unknown>;
}

export interface UpdateThemeTemplatePayload {
    title?: string;
    description?: string | null;
    template_kind?: TemplateKind | string;
    document?: Record<string, unknown>;
    meta?: Record<string, unknown>;
}

export interface TemplateListParams {
    page?: number;
    per_page?: number;
    kind?: string;
    status?: string;
    q?: string;
}

export interface TemplateResolveParams {
    context_type: string;
    content_type_id?: string;
    content_id?: string;
    taxonomy_id?: string;
    term_id?: string;
    author_id?: string;
    content_type_key?: string;
}

export interface TemplateResolveResult {
    header: { id: string; title: string; template_kind: string | null } | null;
    footer: { id: string; title: string; template_kind: string | null } | null;
    main: { id: string; title: string; template_kind: string | null } | null;
    diagnostics: Record<string, unknown>;
}

export interface PaginationMeta {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
}

export const TEMPLATE_KINDS: { value: TemplateKind; label: string }[] = [
    { value: 'header', label: 'Header' },
    { value: 'footer', label: 'Footer' },
    { value: 'homepage', label: 'Homepage' },
    { value: 'single', label: 'Single' },
    { value: 'archive', label: 'Archive' },
    { value: 'category', label: 'Category' },
    { value: 'author', label: 'Author' },
    { value: 'search', label: 'Search' },
    { value: '404', label: '404' },
];

export const CONDITION_OPTIONS: {
    value: AssignmentConditionType;
    label: string;
    kinds: TemplateKind[];
    fields?: Array<'content_type_id' | 'content_id' | 'taxonomy_id' | 'term_id'>;
}[] = [
    {
        value: 'site.global',
        label: 'Entire website (fallback)',
        kinds: ['header', 'footer', 'homepage', 'single', 'archive', 'category', 'author', 'search', '404'],
    },
    { value: 'header.all', label: 'All headers', kinds: ['header'] },
    { value: 'footer.all', label: 'All footers', kinds: ['footer'] },
    { value: 'single.all', label: 'All single content', kinds: ['single'] },
    { value: 'archive.all', label: 'All archives', kinds: ['archive', 'category', 'author'] },
    { value: 'content.type', label: 'Specific content type', kinds: ['single'], fields: ['content_type_id'] },
    { value: 'content.item', label: 'Specific content item', kinds: ['single'], fields: ['content_id'] },
    { value: 'content.posts', label: 'All posts', kinds: ['single'] },
    { value: 'content.pages', label: 'All pages', kinds: ['single'] },
    { value: 'taxonomy.taxonomy', label: 'Specific taxonomy', kinds: ['archive', 'category'], fields: ['taxonomy_id'] },
    { value: 'taxonomy.term', label: 'Specific term', kinds: ['archive', 'category'], fields: ['term_id'] },
    { value: 'taxonomy.category', label: 'Category archives', kinds: ['category', 'archive'] },
    { value: 'context.homepage', label: 'Homepage', kinds: ['homepage'] },
    { value: 'context.author', label: 'Author archive', kinds: ['author'] },
    { value: 'context.search', label: 'Search results', kinds: ['search'] },
    { value: 'context.404', label: '404 page', kinds: ['404'] },
];
