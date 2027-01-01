import { apiData } from './api';
import type { CreateUserPayload, DirectoryUser, UpdateUserPayload, UserListParams, UserListResult } from '../types/identity';

const BASE = '/api/v1';

function toQuery(params: UserListParams): string {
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

export async function listUsers(params: UserListParams = {}): Promise<UserListResult> {
    const envelope = await apiData<DirectoryUser[]>(`${BASE}/users${toQuery(params)}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as UserListResult['meta'],
    };
}

export async function getUser(id: string): Promise<DirectoryUser> {
    const { data } = await apiData<DirectoryUser>(`${BASE}/users/${encodeURIComponent(id)}`);
    return data;
}

export async function createUser(payload: CreateUserPayload): Promise<DirectoryUser> {
    const { data } = await apiData<DirectoryUser>(`${BASE}/users`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateUser(id: string, payload: UpdateUserPayload): Promise<DirectoryUser> {
    const { data } = await apiData<DirectoryUser>(`${BASE}/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deactivateUser(id: string): Promise<DirectoryUser> {
    const { data } = await apiData<DirectoryUser>(`${BASE}/users/${encodeURIComponent(id)}/deactivate`, {
        method: 'POST',
    });
    return data;
}

export async function activateUser(id: string): Promise<DirectoryUser> {
    const { data } = await apiData<DirectoryUser>(`${BASE}/users/${encodeURIComponent(id)}/activate`, {
        method: 'POST',
    });
    return data;
}
