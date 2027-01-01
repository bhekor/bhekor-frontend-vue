import type { BuilderElement, UniversalBuilderDocument } from './builder-document';

export type BuilderComponentCategory = 'section' | 'container' | 'content_block' | 'reusable_layout' | 'custom';

export type BuilderComponentStatus = 'draft' | 'published' | 'archived';

export interface BuilderComponentVersionSummary {
    id: string;
    version: string;
    format_version?: string | null;
    note?: string | null;
    created_at?: string | null;
}

export interface BuilderComponent {
    id: string;
    component_key: string;
    name: string;
    description?: string | null;
    category: BuilderComponentCategory | string;
    preview_image?: string | null;
    status: BuilderComponentStatus | string;
    source_type: 'local' | 'marketplace' | string;
    marketplace_package_key?: string | null;
    marketplace_package_version?: string | null;
    marketplace_package_public_id?: string | null;
    marketplace_version_public_id?: string | null;
    current_version: string;
    format_version?: string | null;
    document_id?: string | null;
    document?: UniversalBuilderDocument | null;
    versions?: BuilderComponentVersionSummary[];
    published_at?: string | null;
    archived_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface BuilderComponentListResult {
    items: BuilderComponent[];
    meta: {
        page: number;
        per_page: number;
        total: number;
        total_pages: number;
        categories?: string[];
    };
}

export interface MaterializedComponent {
    root: BuilderElement;
    styles?: Record<string, unknown>;
    warnings: string[];
    errors: Array<{ field: string; code: string; message: string }>;
    component_id: string;
    component_key: string;
    version: string;
}

export interface TemplateLibraryCategory {
    key: string;
    name: string;
    template_kinds: string[];
}
