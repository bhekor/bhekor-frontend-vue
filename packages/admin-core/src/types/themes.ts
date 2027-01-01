export interface ThemeAuthor {
    name?: string;
    url?: string;
    email?: string;
}

export interface ThemeResourceRow {
    id: string;
    resource_type: string;
    package_path: string;
    package_key: string | null;
    local_document_id: string | null;
    is_customized: boolean;
    override_source?: string | null;
    parent_checksum_sha256?: string | null;
    parent_package_path?: string | null;
    customized_at: string | null;
    checksum_sha256: string | null;
}

export interface ThemeParentRef {
    id: string;
    package_id: string;
    name: string;
    version: string;
}

export interface ThemeInheritanceSummary {
    inherited: Array<Record<string, unknown>>;
    overridden: Array<Record<string, unknown>>;
    child_only: Array<Record<string, unknown>>;
}

export interface ThemeCompatibilityIssue {
    field: string;
    code: string;
    message: string;
}

export interface ThemeCompatibilityReport {
    compatible: boolean;
    errors: ThemeCompatibilityIssue[];
    warnings: ThemeCompatibilityIssue[];
    summary: Record<string, unknown>;
}

export interface ThemeDiagnosticsReport {
    active: boolean;
    theme_id: string;
    package_id: string;
    version: string;
    theme_type: string;
    authoring_approach: string | null;
    site_frontend: string;
    healthy: boolean;
    runtime: {
        status: string;
        renderer: string;
        framework: string | null;
        entry: string | null;
        assets_base: string | null;
        message: string;
        actions: string[];
        executable_frontend_approved: boolean;
        entry_exists: boolean;
    };
    frontend: {
        framework: string | null;
        entry: string | null;
        entry_exists: boolean;
        assets_base: string | null;
        build_manifest: string | null;
        build_manifest_exists: boolean;
    };
    executable_frontend: {
        requested: boolean;
        approved: boolean;
        approved_at: string | null;
        package_integrity: string | null;
    };
    corrective_actions: string[];
    parent?: {
        package_id: string | null;
        version_constraint: string | null;
        installed: boolean;
        installed_version: string | null;
        installed_theme_id: string | null;
    } | null;
    compatibility?: ThemeCompatibilityReport;
}

export interface ThemeDevValidationIssue {
    field: string;
    code: string;
    message: string;
    severity?: string;
}

export interface ThemeDevSession {
    id: string;
    status: 'pairing' | 'connected' | 'error' | 'disconnected' | string;
    package_id: string | null;
    project_label: string | null;
    connection_mode: string;
    runtime: string;
    template_kinds: string[];
    validation: {
        errors: ThemeDevValidationIssue[];
        warnings: ThemeDevValidationIssue[];
    };
    last_sync_at: string | null;
    expires_at: string | null;
    pairing_code?: string | null;
    pairing_expires_at?: string | null;
    preview_base_path: string;
    frontend?: {
        ready: boolean;
        approach: string | null;
        frameworks: string[];
        default_framework: string | null;
        files_count: number;
        total_bytes: number;
        synced_at: string | null;
        revision: string | null;
    };
    available_modes?: Array<'spa' | 'builder' | string>;
    default_preview_mode?: 'spa' | 'builder' | string;
}

export interface ThemeDevSessionState {
    enabled: boolean;
    session: ThemeDevSession | null;
}

export interface ThemePackage {
    id: string;
    package_id: string;
    theme_type?: 'standalone' | 'parent' | 'child' | string;
    parent_package_id?: string | null;
    parent_version_constraint?: string | null;
    parent?: ThemeParentRef | null;
    child_themes?: Array<{ id: string; package_id: string; name: string; version: string; is_active: boolean }>;
    inheritance?: ThemeInheritanceSummary;
    override_count?: number;
    inherited_count?: number;
    version: string;
    name: string;
    description: string | null;
    author: ThemeAuthor | null;
    format_version: string;
    required_bhekor_version: string | null;
    capabilities: string[];
    dependencies: unknown[];
    is_active: boolean;
    installed_at: string | null;
    template_count?: number;
    customized_count?: number;
    has_demo_package?: boolean;
    demo_package?: {
        package_id: string;
        version: string;
        name: string;
        demonstration: boolean;
        path: string;
    } | null;
    site_preview_path?: string;
    resources?: ThemeResourceRow[];
    compatibility?: ThemeCompatibilityReport;
    parent_compatibility?: Record<string, unknown>;
    created_at: string | null;
    updated_at: string | null;
}

export interface ThemeInstallResult {
    theme: ThemePackage;
    report: Record<string, unknown>;
    compatibility?: ThemeCompatibilityReport;
}

export interface ThemePreviewResult {
    html: string;
    css: string;
    warnings: string[];
    meta: Record<string, unknown>;
}

export interface StarterImportCounts {
    pages: number;
    posts: number;
    taxonomies: number;
    navigation: number;
    media: number;
    has_theme: boolean;
    has_settings: boolean;
    has_design_tokens: boolean;
}

export interface StarterImportPreview {
    package_id?: string;
    version?: string;
    name?: string;
    imports?: Record<string, unknown>;
    counts?: StarterImportCounts;
}

export interface StarterConflict {
    id?: string;
    field: string;
    record_type?: string;
    key?: string;
    label?: string;
    code: string;
    message: string;
    existing_id?: string | null;
}

export type StarterImportStrategy = 'skip' | 'merge' | 'replace_selected' | 'import_new';

export interface StarterImportOperation {
    id: string;
    package_id: string | null;
    package_version: string | null;
    package_name: string | null;
    status: string;
    strategy: string | null;
    preview: StarterImportPreview | null;
    conflicts: StarterConflict[] | null;
    created_records: Record<string, unknown> | null;
    result: Record<string, unknown> | null;
    error_message: string | null;
    completed_at: string | null;
    rolled_back_at: string | null;
    created_at: string | null;
    updated_at: string | null;
}

export interface ThemeListResult {
    items: ThemePackage[];
    meta: { page: number; per_page: number; total: number; total_pages: number };
}

export interface StarterListResult {
    items: StarterImportOperation[];
    meta: { page: number; per_page: number; total: number; total_pages: number };
}

export type ThemeFieldType =
    | 'text'
    | 'textarea'
    | 'number'
    | 'boolean'
    | 'select'
    | 'color'
    | 'url'
    | 'media'
    | 'richtext'
    | 'toggle'
    | 'slider'
    | 'color_palette'
    | 'typography'
    | 'font'
    | 'image'
    | 'dropdown'
    | 'layout_preset'
    | 'spacing'
    | 'repeater'
    | 'css';

export type ThemeFieldOption = string | { value: string | number; label?: string };

export interface ThemeFieldDefinition {
    key: string;
    label?: string;
    name?: string;
    type: ThemeFieldType | string;
    description?: string | null;
    default?: unknown;
    required?: boolean;
    options?: ThemeFieldOption[];
    presets?: ThemeFieldOption[];
    min?: number;
    max?: number;
    step?: number;
    placeholder?: string | null;
    section?: string | null;
    group?: string | null;
    responsive?: boolean;
    permission?: string | null;
    visible_when?: { setting?: string; key?: string; equals?: unknown; in?: unknown[] } | null;
    fields?: ThemeFieldDefinition[];
    item_fields?: ThemeFieldDefinition[];
}

export interface ThemeSettingsSection {
    key: string;
    name: string;
    description: string;
    fields: string[];
    token_categories: string[];
    permission: string;
}

export type ThemeContentAreaMode = 'fields' | 'builder';

export interface ThemeContentArea {
    id: string;
    key: string;
    name: string;
    description: string | null;
    mode: ThemeContentAreaMode;
    is_enabled: boolean;
    document_id: string | null;
    field_values: Record<string, unknown>;
    field_schema: ThemeFieldDefinition[];
    is_customized: boolean;
    customized_at: string | null;
    meta?: Record<string, unknown> | null;
    sort_order: number;
    document?: Record<string, unknown> | null;
}

export interface ThemeContentAreasPayload {
    theme_id: string;
    theme_name: string;
    is_active: boolean;
    content_areas: ThemeContentArea[];
}

export interface UpdateThemeContentAreaPayload {
    fields?: Record<string, unknown>;
    is_enabled?: boolean;
    document_id?: string;
}

export type ThemeTemplatePartType = 'framework' | 'builder';

export interface ThemeTemplatePart {
    id: string;
    key: string;
    name: string;
    description: string | null;
    type: ThemeTemplatePartType;
    area: string | null;
    frameworks: string[] | null;
    component: string | null;
    source_path: string | null;
    document_id: string | null;
    original_document_id: string | null;
    settings_schema: ThemeFieldDefinition[] | null;
    settings_values: Record<string, unknown>;
    is_overridden: boolean;
    overridden_at: string | null;
    meta?: Record<string, unknown> | null;
    sort_order: number;
    document?: Record<string, unknown> | null;
}

export interface ThemeTemplatePartsPayload {
    theme_id: string;
    theme_name: string;
    is_active: boolean;
    template_parts: ThemeTemplatePart[];
}
