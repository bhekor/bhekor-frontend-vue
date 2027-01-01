import type { PageProps } from '@inertiajs/core';
import type { LucideIcon } from 'lucide-vue-next';

export type { CmsPermission } from '@/types/content';

/**
 * Authenticated user payload shared by Inertia.
 * `avatar` is optional because the starter User model does not always provide one.
 */
export interface User {
    id: number;
    public_id?: string;
    name: string;
    email: string;
    avatar?: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
}

/**
 * Auth bag shared on every Inertia page.
 * Guests receive `user: null` from HandleInertiaRequests.
 */
export interface Auth {
    user: User | null;
    primary_role?: string;
    /** Effective BAC permission keys for UI gating (backend remains authoritative). */
    permissions: string[];
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

/**
 * Sidebar / header navigation entries.
 * Prefer `href` as the destination key across all nav consumers.
 */
export interface NavItem {
    title: string;
    href: string;
    icon?: LucideIcon;
    isActive?: boolean;
}

export interface AppQuote {
    message: string;
    author: string;
}

/**
 * Ziggy configuration shape shared to the frontend.
 */
export interface ZiggyProps {
    location: string;
    url: string;
    port: null | number;
    defaults: Record<string, unknown>;
    routes: Record<string, string>;
}

/**
 * Shared Inertia page props for this application.
 * Extends Inertia's PageProps index signature so `usePage<SharedData>()` type-checks.
 */
export interface CmsSharedConfig {
    /** Configurable admin URL segment (default: console). */
    admin_path: string;
    integration_urls?: Record<string, string> | [];
    writing?: Record<string,string|boolean|number>;
    media_max_upload_bytes: number;
    site_name?: string;
    site_url?: string;
    runtime_label?: string;
    version?: string;
    environment?: string;
    favicon_url?: string | null;
}

export type SharedData = PageProps & {
    name: string;
    quote: AppQuote;
    auth: Auth;
    ziggy?: ZiggyProps;
    flash?: Partial<Record<'success' | 'error' | 'warning' | 'info', string | null>>;
    cms: CmsSharedConfig;
};

export type BreadcrumbItemType = BreadcrumbItem;
