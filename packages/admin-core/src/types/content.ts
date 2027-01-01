/**
 * TypeScript contracts for the Branble Content API (`/api/v1`).
 * Keep these aligned with `docs/CONTENT-API.md` and API Resources.
 */

import type { ContentMediaAssociation } from './media';
import type { ContentTypeSeoDefaults, SeoMetadata } from './seo';
import type { ContentTermAssociation } from './taxonomy';

export type ContentStatus = 'draft' | 'pending_review' | 'scheduled' | 'published' | 'archived' | 'unpublished';

export type FieldDataType =
    | 'text'
    | 'long_text'
    | 'integer'
    | 'decimal'
    | 'boolean'
    | 'date'
    | 'json'
    | 'email'
    | 'url'
    | 'select'
    | 'media'
    | string;

export type { ApiSuccessEnvelope, ApiFieldError, ApiErrorBody } from './api';

export interface PaginationMeta {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
}

export interface ContentAuthor {
    id?: string;
    name: string;
}

export interface ContentWorkflowEvent {
    id: string;
    action: string;
    from_status: string | null;
    to_status: string;
    note: string | null;
    is_system: boolean;
    metadata: Record<string, unknown> | null;
    actor?: ContentAuthor | null;
    created_at: string | null;
}

export interface FieldDefinition {
    id: string;
    key: string;
    label: string;
    group?: string | null;
    help_text?: string | null;
    data_type: FieldDataType;
    required: boolean;
    default_value: unknown;
    settings: Record<string, unknown> | object;
    sort_order: number;
}

export interface ContentTypeFeatures {
    title: boolean;
    body: boolean;
    excerpt: boolean;
    featured_image: boolean;
    author: boolean;
    revisions: boolean;
    custom_fields: boolean;
    taxonomies: boolean;
}

export interface ContentTypeEditing {
    default: 'block' | 'none';
    allow_visual_builder: boolean;
}

export interface ContentTypeSettings {
    features: ContentTypeFeatures;
    editing?: ContentTypeEditing;
    publicly_queryable: boolean;
    has_archive: boolean;
    show_in_admin: boolean;
    default_order: string;
    seo?: ContentTypeSeoDefaults;
}

export interface EditorCompatibilityReport {
    block: {
        status: 'compatible' | 'unsupported' | string;
        compatible: boolean;
        unsupported: Array<{
            element_id: string;
            type: string;
            reason: string;
            message: string;
        }>;
    };
    visual: {
        available: boolean;
    };
}

export interface ContentType {
    id: string;
    key: string;
    name: string;
    singular_label?: string;
    plural_label?: string;
    description: string | null;
    is_builtin?: boolean;
    is_enabled: boolean;
    entries_count?: number;
    settings?: ContentTypeSettings;
    features?: ContentTypeFeatures;
    taxonomies?: string[];
    fields: FieldDefinition[];
    created_at?: string | null;
    updated_at?: string | null;
}

export interface ContentItem {
    id: string;
    content_type: string;
    status: ContentStatus;
    title: string;
    slug: string;
    excerpt: string | null;
    seo?: SeoMetadata | null;
    body: string | null;
    body_document?: import('./richtext').RichTextDocument;
    body_format?: 'plain' | 'bhekor-richtext' | string;
    page_revision?: number;
    protected_widgets?: string[];
    builder_document_id?: string | null;
    editor_profile?: 'block' | 'visual' | null;
    editor_compatibility?: EditorCompatibilityReport;
    document?: Record<string, unknown> | null;
    published_at: string | null;
    scheduled_publish_at: string | null;
    created_at: string | null;
    updated_at: string | null;
    deleted_at: string | null;
    author?: ContentAuthor | null;
    fields: Record<string, unknown>;
    field_definitions?: FieldDefinition[];
    terms: ContentTermAssociation[];
    media: ContentMediaAssociation[];
}

export interface ContentRevision {
    revision_number: number;
    created_at: string | null;
    created_by?: ContentAuthor | null;
    note: string | null;
    snapshot: Record<string, unknown>;
}

export interface ContentListParams {
    page?: number;
    per_page?: number;
    content_type?: string;
    status?: ContentStatus | '';
    author?: string;
    /** Category term public UUID or slug. */
    category?: string;
    /** Tag term public UUID or slug. */
    tag?: string;
    scheduled?: boolean | number;
    include_counts?: boolean | number;
    q?: string;
    sort?: string;
    deleted?: boolean | number;
}

/** Extended list meta when `include_counts=1` is requested. */
export type ContentStatusCounts = Record<string, number> & {
    all?: number;
    trash?: number;
};

export interface ContentMediaInput {
    id: string;
    role?: string;
    sort_order?: number;
}

export interface CreateContentPayload {
    content_type: string;
    title: string;
    slug: string;
    excerpt?: string | null;
    seo?: SeoMetadata | null;
    body?: string | import('./richtext').RichTextDocument | null;
    document?: Record<string, unknown>;
    editor_profile?: 'block' | 'visual';
    confirm_editor_profile?: boolean;
    status?: ContentStatus;
    /** Author public UUID; defaults to the authenticated user when omitted. */
    author?: string | null;
    fields?: Record<string, unknown>;
    media?: ContentMediaInput[];
    terms?: string[];
}

export interface UpdateContentPayload {
    title?: string;
    slug?: string;
    excerpt?: string | null;
    seo?: SeoMetadata | null;
    body?: string | import('./richtext').RichTextDocument | null;
    author?: string | null;
    document?: Record<string, unknown>;
    editor_profile?: 'block' | 'visual';
    confirm_editor_profile?: boolean;
    expected_revision?: number;
    expected_updated_at?: string | null;
    status?: ContentStatus;
    fields?: Record<string, unknown>;
    media?: ContentMediaInput[];
    terms?: string[];
}

export interface ContentPreviewResult {
    id: string;
    status: string;
    html: string;
    publicly_available: boolean;
}

export interface FieldDefinitionPayload {
    key?: string;
    label: string;
    group?: string | null;
    help_text?: string | null;
    data_type: FieldDataType;
    required?: boolean;
    default_value?: unknown;
    settings?: Record<string, unknown>;
    sort_order?: number;
}

/** Permission keys used by the temporary CMS authorization layer. */
export type CmsPermission =
    | 'content.view'
    | 'content.create'
    | 'content.update'
    | 'content.delete'
    | 'content.restore'
    | 'content.manage_fields'
    | 'content.manage_types'
    | 'content.submit_for_review'
    | 'content.review'
    | 'content.publish'
    | 'content.schedule'
    | 'content.unpublish'
    | 'content.archive'
    | 'media.view'
    | 'media.upload'
    | 'media.update'
    | 'media.delete'
    | 'media.restore'
    | 'taxonomy.view'
    | 'taxonomy.create'
    | 'taxonomy.update'
    | 'taxonomy.delete'
    | 'term.view'
    | 'term.create'
    | 'term.update'
    | 'term.delete'
    | 'identity.view_roles'
    | 'identity.create_roles'
    | 'identity.update_roles'
    | 'identity.delete_roles'
    | 'identity.manage_role_permissions'
    | 'identity.view_users'
    | 'identity.create_users'
    | 'identity.update_users'
    | 'identity.activate_users'
    | 'identity.deactivate_users'
    | 'identity.manage_user_roles'
    | 'identity.manage_user_permissions'
    | 'navigation.view'
    | 'navigation.create'
    | 'navigation.update'
    | 'navigation.delete'
    | 'navigation.manage_items'
    | 'settings.view'
    | 'settings.update'
    | 'settings.manage'
    | 'settings.site_reset'
    | 'builder.view'
    | 'builder.create'
    | 'builder.update'
    | 'builder.delete'
    | 'builder.publish'
    | 'builder.restore_revisions'
    | 'builder.view_templates'
    | 'builder.create_templates'
    | 'builder.update_templates'
    | 'builder.delete_templates'
    | 'builder.manage_template_assignments'
    | 'builder.view_design_system'
    | 'builder.update_design_system';
