import { apiData } from './api';
import type { PaginationMeta } from '../types/content';
import type {
    AccessLogItem,
    AccessLogListParams,
    AccessLogSummary,
    CreateRolePayload,
    PermissionGroupItem,
    PermissionItem,
    RoleItem,
    RoleListParams,
    UpdateRolePayload,
    UserAccess,
} from '../types/identity';

const BASE = '/api/v1';

function toQuery(params: Record<string, unknown>): string {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') {
            return;
        }
        search.set(key, String(value));
    });
    const query = search.toString();
    return query ? `?${query}` : '';
}

export async function listRoles(params: RoleListParams = {}): Promise<{ items: RoleItem[]; meta: PaginationMeta }> {
    const envelope = await apiData<RoleItem[]>(`${BASE}/roles${toQuery({ ...params })}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta,
    };
}

export async function getRole(id: string): Promise<RoleItem> {
    const { data } = await apiData<RoleItem>(`${BASE}/roles/${encodeURIComponent(id)}`);
    return data;
}

export async function createRole(payload: CreateRolePayload): Promise<RoleItem> {
    const { data } = await apiData<RoleItem>(`${BASE}/roles`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateRole(id: string, payload: UpdateRolePayload): Promise<RoleItem> {
    const { data } = await apiData<RoleItem>(`${BASE}/roles/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deleteRole(id: string): Promise<void> {
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/roles/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}

export async function getRolePermissions(id: string): Promise<{ role: string; permissions: string[] }> {
    const { data } = await apiData<{ role: string; permissions: string[] }>(`${BASE}/roles/${encodeURIComponent(id)}/permissions`);
    return data;
}

export async function syncRolePermissions(id: string, permissions: string[]): Promise<RoleItem> {
    const { data } = await apiData<RoleItem>(`${BASE}/roles/${encodeURIComponent(id)}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions }),
    });
    return data;
}

export async function listPermissions(): Promise<PermissionItem[]> {
    const { data } = await apiData<PermissionItem[]>(`${BASE}/permissions`);
    return data;
}

export async function listPermissionGroups(): Promise<PermissionGroupItem[]> {
    const { data } = await apiData<PermissionGroupItem[]>(`${BASE}/permission-groups`);
    return data;
}

export async function getUserAccess(userId: string): Promise<UserAccess> {
    const { data } = await apiData<UserAccess>(`${BASE}/users/${encodeURIComponent(userId)}/access`);
    return data;
}

export async function syncUserRoles(userId: string, roles: string[]): Promise<UserAccess> {
    const { data } = await apiData<UserAccess>(`${BASE}/users/${encodeURIComponent(userId)}/roles`, {
        method: 'PUT',
        body: JSON.stringify({ roles }),
    });
    return data;
}

export async function syncUserDirectPermissions(userId: string, permissions: string[]): Promise<UserAccess> {
    const { data } = await apiData<UserAccess>(`${BASE}/users/${encodeURIComponent(userId)}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions }),
    });
    return data;
}

export async function listAccessControlAudits(
    params: AccessLogListParams = {},
): Promise<{ items: AccessLogItem[]; meta: PaginationMeta & { summary?: AccessLogSummary } }> {
    const envelope = await apiData<AccessLogItem[]>(`${BASE}/access-control-audits${toQuery({ ...params })}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta & { summary?: AccessLogSummary },
    };
}
