export interface ExtensionAuthor {
    name?: string;
    url?: string;
    email?: string;
}

export interface ExtensionContributionRow {
    id: string;
    contribution_type: string;
    contribution_key: string;
    is_registered: boolean;
    local_ref: string | null;
    payload?: Record<string, unknown>;
}

export interface ExtensionEvent {
    id: string;
    event_type: string;
    from_version: string | null;
    to_version: string | null;
    details: Record<string, unknown> | null;
    created_at: string | null;
}

export interface ExtensionPackage {
    id: string;
    extension_id: string;
    version: string;
    name: string;
    description: string | null;
    author: ExtensionAuthor | null;
    package_type: 'universal' | 'native' | string;
    format_version: string;
    required_bhekor_version: string | null;
    runtime_target: string | null;
    runtime_min_version: string | null;
    capabilities: string[];
    dependencies: unknown[];
    requested_permissions: Array<string | { key: string; name?: string; description?: string; reason?: string }>;
    approved_permissions: string[];
    permissions_approved: boolean;
    status: string;
    is_active: boolean;
    installed_at: string | null;
    activated_at: string | null;
    contributions_count?: number;
    contributions?: ExtensionContributionRow[];
    events?: ExtensionEvent[];
    created_at: string | null;
    updated_at: string | null;
}

export interface ExtensionInspectResult {
    manifest: Record<string, unknown>;
    preview: {
        extension_id?: string;
        name?: string;
        version?: string;
        package_type?: string;
        runtime?: Record<string, unknown> | null;
        contribution_types?: string[];
        requested_permissions?: unknown[];
        dependencies?: unknown[];
        capabilities?: unknown[];
    };
    warnings: string[];
}

export interface ExtensionPermissionSummary {
    requested: Array<{ key: string; name?: string; description?: string; reason?: string }>;
    approved: string[];
    pending: string[];
    all_approved: boolean;
}

export interface ExtensionListResult {
    items: ExtensionPackage[];
    meta: { page: number; per_page: number; total: number; total_pages: number };
}
