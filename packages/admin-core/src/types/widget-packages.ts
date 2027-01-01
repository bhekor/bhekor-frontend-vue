export interface WidgetPackageWidget {
    type: string;
    name: string;
    description?: string | null;
    category?: string;
    schema_version?: string;
    settings_schema?: Record<string, unknown>;
    default_settings?: Record<string, unknown>;
    allows_children?: boolean;
    rendering?: Record<string, unknown>;
}

export interface WidgetPackage {
    id: string;
    package_key: string;
    version: string;
    name: string;
    description: string | null;
    author: { name?: string; url?: string } | null;
    format_version: string;
    required_bhekor_version: string | null;
    widgets: WidgetPackageWidget[];
    dependencies: unknown[];
    requested_permissions: unknown[];
    status: string;
    is_active: boolean;
    checksum_sha256: string | null;
    marketplace_package_public_id: string | null;
    marketplace_version_public_id: string | null;
    validation_report: Record<string, unknown> | null;
    installed_at: string | null;
    activated_at: string | null;
    deactivated_at: string | null;
    authenticity_note?: string;
    events?: Array<{
        id: string;
        event_type: string;
        from_version: string | null;
        to_version: string | null;
        payload: Record<string, unknown> | null;
        created_at: string | null;
    }>;
    created_at: string | null;
    updated_at: string | null;
}

export interface WidgetPackageListResult {
    items: WidgetPackage[];
    meta: {
        page: number;
        per_page: number;
        total: number;
        total_pages: number;
    };
}

export interface WidgetPackageInspectResult {
    passed: boolean;
    package_type: string;
    manifest: Record<string, unknown> | null;
    widgets: WidgetPackageWidget[];
    warnings: string[];
    errors: Array<{ field: string; code: string; message: string }>;
    authenticity_note: string;
    checksum_sha256?: string | null;
}

export interface WidgetPackageDocumentImpact {
    id: string;
    title: string;
    type: string;
    widget_types: string[];
}
