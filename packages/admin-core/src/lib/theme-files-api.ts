import { apiData } from './api';

const BASE = '/api/v1';

export type ThemeFileNode = {
    name: string;
    path: string;
    type: 'folder' | 'file';
    extension?: string;
    customized?: boolean;
    editable?: boolean;
    children?: ThemeFileNode[];
};

export type ThemeFileWorkspace = {
    theme: {
        id: string;
        name: string;
        package_id: string;
        version: string;
        is_active: boolean;
        thumbnail_path: string | null;
        thumbnail_url: string | null;
    };
    tree: ThemeFileNode[];
    conflicts: Array<{ path: string; created_at: string | null; meta: Record<string, unknown> | null }>;
};

export type ThemeFileValidation = {
    valid: boolean;
    errors: Array<{ field: string; code: string; message: string }>;
    warnings: Array<{ field: string; code: string; message: string }>;
};

export type ThemeFileContents = {
    path: string;
    name: string;
    extension: string;
    type_label: string;
    language: string;
    size: number;
    modified_at: string;
    customized: boolean;
    original: boolean;
    editable: boolean;
    text: boolean;
    readonly_reason: string | null;
    content: string | null;
    encoding: string;
    validation?: ThemeFileValidation;
    theme: { id: string; name: string; version: string; is_active: boolean };
};

export type ThemeFileRevision = {
    id: string;
    action: string;
    checksum: string | null;
    size: number;
    created_at: string | null;
    actor: string | null;
};

export type ThemeFileSearchMatch = {
    path: string;
    line: number | null;
    preview: string;
    kind: 'path' | 'content';
};

function readXsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : null;
}

async function downloadAuthenticated(url: string, fallbackName: string): Promise<void> {
    const headers = new Headers({ Accept: '*/*', 'X-Requested-With': 'XMLHttpRequest' });
    const xsrf = readXsrfToken();
    if (xsrf) headers.set('X-XSRF-TOKEN', xsrf);
    const response = await fetch(url, { headers, credentials: 'same-origin' });
    if (!response.ok) {
        throw new Error('The file could not be downloaded.');
    }
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') ?? '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = match?.[1] ?? fallbackName;
    link.click();
    URL.revokeObjectURL(link.href);
}

export async function getThemeFileWorkspace(themeId: string): Promise<ThemeFileWorkspace> {
    const { data } = await apiData<ThemeFileWorkspace>(`${BASE}/themes/${encodeURIComponent(themeId)}/files`);
    return data;
}

export async function getThemeFile(themeId: string, path: string): Promise<ThemeFileContents> {
    const { data } = await apiData<ThemeFileContents>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/files/content?path=${encodeURIComponent(path)}`,
    );
    return data;
}

export async function saveThemeFile(themeId: string, path: string, content: string): Promise<ThemeFileContents> {
    const { data } = await apiData<ThemeFileContents>(`${BASE}/themes/${encodeURIComponent(themeId)}/files/content`, {
        method: 'PUT',
        body: JSON.stringify({ path, content }),
    });
    return data;
}

export async function validateThemeFile(themeId: string, path: string, content?: string): Promise<ThemeFileValidation> {
    const { data } = await apiData<ThemeFileValidation>(`${BASE}/themes/${encodeURIComponent(themeId)}/files/validate`, {
        method: 'POST',
        body: JSON.stringify({ path, content }),
    });
    return data;
}

export async function validateThemeFiles(themeId: string): Promise<{
    compatible: boolean;
    errors: Array<{ field: string; code: string; message: string }>;
    warnings: Array<{ field: string; code: string; message: string }>;
    conflicts: ThemeFileWorkspace['conflicts'];
}> {
    const { data } = await apiData<{
        compatible: boolean;
        errors: Array<{ field: string; code: string; message: string }>;
        warnings: Array<{ field: string; code: string; message: string }>;
        conflicts: ThemeFileWorkspace['conflicts'];
    }>(`${BASE}/themes/${encodeURIComponent(themeId)}/files/validate-theme`, { method: 'POST' });
    return data;
}

export async function searchThemeFiles(themeId: string, query: string): Promise<ThemeFileSearchMatch[]> {
    const { data } = await apiData<{ query: string; matches: ThemeFileSearchMatch[] }>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/files/search?q=${encodeURIComponent(query)}`,
    );
    return data.matches;
}

export async function getThemeFileHistory(themeId: string, path: string): Promise<ThemeFileRevision[]> {
    const { data } = await apiData<{ path: string; revisions: ThemeFileRevision[] }>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/files/history?path=${encodeURIComponent(path)}`,
    );
    return data.revisions;
}

export async function restoreThemeFile(themeId: string, path: string, revision?: string): Promise<ThemeFileContents> {
    const { data } = await apiData<ThemeFileContents>(`${BASE}/themes/${encodeURIComponent(themeId)}/files/restore`, {
        method: 'POST',
        body: JSON.stringify({ path, revision: revision ?? null }),
    });
    return data;
}

export async function compareThemeFile(
    themeId: string,
    path: string,
): Promise<{ path: string; original: string | null; customized: string | null; conflict: ThemeFileWorkspace['conflicts'][number] | null }> {
    const { data } = await apiData<{
        path: string;
        original: string | null;
        customized: string | null;
        conflict: ThemeFileWorkspace['conflicts'][number] | null;
    }>(`${BASE}/themes/${encodeURIComponent(themeId)}/files/compare?path=${encodeURIComponent(path)}`);
    return data;
}

export async function downloadThemeFile(themeId: string, path: string, name: string): Promise<void> {
    await downloadAuthenticated(
        `${BASE}/themes/${encodeURIComponent(themeId)}/files/download?path=${encodeURIComponent(path)}`,
        name,
    );
}

export async function downloadThemeZip(themeId: string, filename: string): Promise<void> {
    await downloadAuthenticated(`${BASE}/themes/${encodeURIComponent(themeId)}/files/export`, filename);
}
