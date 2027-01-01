export type MarketplacePackageType = 'theme' | 'starter_site' | 'template' | 'widget' | 'extension' | 'component';

export type MarketplaceListingStatus = 'draft' | 'published' | 'unpublished';

export interface MarketplaceCategory {
    id: string;
    key: string;
    name: string;
    description?: string | null;
    sort_order?: number;
}

export interface MarketplacePackageVersionSummary {
    id: string;
    version: string;
    format_version?: string | null;
    min_bhekor_version?: string | null;
    max_bhekor_version?: string | null;
    publication_status: string;
    validation_passed: boolean;
    checksum_sha256: string;
    release_notes?: string | null;
    published_at?: string | null;
    created_at?: string | null;
}

export interface MarketplaceInstallationSummary {
    id: string;
    status: string;
    domain_package_identifier?: string | null;
    domain_public_id?: string | null;
    installed_at?: string | null;
}

export interface MarketplacePackage {
    id: string;
    package_key: string;
    package_type: MarketplacePackageType;
    name: string;
    slug: string;
    description?: string | null;
    vendor?: string | null;
    publisher?: Record<string, unknown> | null;
    latest_version?: string | null;
    tags: string[];
    thumbnail_path?: string | null;
    preview_media: unknown[];
    compatibility: Record<string, unknown>;
    dependencies: unknown[];
    requested_permissions: unknown[];
    changelog?: string | null;
    listing_status: MarketplaceListingStatus;
    is_featured: boolean;
    installable: boolean;
    published_at?: string | null;
    unpublished_at?: string | null;
    categories?: MarketplaceCategory[];
    versions?: MarketplacePackageVersionSummary[];
    installations?: MarketplaceInstallationSummary[];
    created_at?: string | null;
    updated_at?: string | null;
}

export interface MarketplaceListResult {
    items: MarketplacePackage[];
    meta: {
        page: number;
        per_page: number;
        total: number;
        total_pages: number;
    };
}

export interface MarketplaceInstallResult {
    installation: {
        id: string;
        status: string;
        domain_package_identifier?: string | null;
        domain_public_id?: string | null;
        error_message?: string | null;
    };
    installable: boolean;
    result: Record<string, unknown> | null;
}
