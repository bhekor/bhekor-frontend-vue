/**
 * TypeScript contracts for the Branble Identity / BAC API (`/api/v1`).
 */

export interface RoleItem {
    id: string;
    key: string;
    name: string;
    description: string | null;
    is_system: boolean;
    permissions?: string[];
    users_count?: number;
    created_at: string | null;
    updated_at: string | null;
}

export interface AccessLogItem {
    id: string;
    name: string;
    email: string;
    action: string;
    date: string | null;
    result: 'Successful' | 'Failed';
    resource: string;
    ip: string;
    details?: Record<string, unknown>;
}

export interface AccessLogListParams {
    page?: number;
    per_page?: number;
    q?: string;
    result?: 'success' | 'failed' | '';
    action?: string;
    user?: string;
}

export interface AccessLogSummary {
    total: number;
    successful: number;
    failed: number;
    unique_users: number;
}

export interface PermissionItem {
    key: string;
    name: string;
    description: string | null;
    group?: string;
}

export interface PermissionGroupItem {
    key: string;
    name: string;
    description: string | null;
    permissions?: PermissionItem[];
}

export interface UserRoleSummary {
    id: string;
    key: string;
    name: string;
}

export interface UserAccess {
    id: string;
    name: string;
    email: string;
    is_active?: boolean;
    roles?: UserRoleSummary[];
    direct_permissions?: string[];
    effective_permissions: string[];
}

export interface DirectoryUser {
    id: string;
    name: string;
    email: string;
    is_active: boolean;
    email_verified_at: string | null;
    roles?: UserRoleSummary[];
    created_at: string | null;
    updated_at: string | null;
}

export interface UserListParams {
    page?: number;
    per_page?: number;
    q?: string;
    role?: string;
    status?: 'active' | 'inactive' | '';
    sort?: string;
}

export interface UserListResult {
    items: DirectoryUser[];
    meta: { page: number; per_page: number; total: number; total_pages: number };
}

export interface CreateUserPayload {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    role?: string | null;
    is_active?: boolean;
}

export interface UpdateUserPayload {
    name?: string;
    email?: string;
    password?: string;
    password_confirmation?: string;
}

export interface RoleListParams {
    page?: number;
    per_page?: number;
    q?: string;
    sort?: string;
}

export interface CreateRolePayload {
    key: string;
    name: string;
    description?: string | null;
    permissions?: string[];
}

export interface UpdateRolePayload {
    key?: string;
    name?: string;
    description?: string | null;
    permissions?: string[];
}
