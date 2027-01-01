import { apiData } from './api';
import type {
    StarterImportOperation,
    StarterListResult,
    ThemeCompatibilityReport,
    ThemeContentArea,
    ThemeContentAreasPayload,
    ThemeDiagnosticsReport,
    ThemeInstallResult,
    ThemeListResult,
    ThemePackage,
    ThemePreviewResult,
    ThemeTemplatePart,
    ThemeTemplatePartsPayload,
    UpdateThemeContentAreaPayload,
} from '../types/themes';

const BASE = '/api/v1';

function readXsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : null;
}

export async function listThemes(page = 1, perPage = 20): Promise<ThemeListResult> {
    const envelope = await apiData<ThemePackage[]>(`${BASE}/themes?page=${page}&per_page=${perPage}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as ThemeListResult['meta'],
    };
}

export async function getTheme(id: string): Promise<ThemePackage> {
    const { data } = await apiData<ThemePackage>(`${BASE}/themes/${encodeURIComponent(id)}`);
    return data;
}

export type ThemeUploadOptions = {
    activate?: boolean;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
};

function parseThemeUploadError(body: unknown, status: number): Error {
    const payload = body as { error?: { message?: string; details?: { fields?: Array<{ message?: string }> } } };
    const fieldMessage = payload?.error?.details?.fields?.find((field) => field.message)?.message;
    const message = fieldMessage || payload?.error?.message || `Upload failed (${status})`;
    return new Error(message);
}

export function installTheme(file: File, activateOrOptions: boolean | ThemeUploadOptions = false): Promise<ThemeInstallResult> {
    const options: ThemeUploadOptions =
        typeof activateOrOptions === 'boolean' ? { activate: activateOrOptions } : activateOrOptions;
    const activate = options.activate ?? false;

    return new Promise((resolve, reject) => {
        const form = new FormData();
        form.append('package', file);
        form.append('activate', activate ? '1' : '0');
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${BASE}/themes`);
        xhr.withCredentials = true;
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        const xsrf = readXsrfToken();
        if (xsrf) {
            xhr.setRequestHeader('X-XSRF-TOKEN', xsrf);
        }

        const onAbort = () => {
            xhr.abort();
            reject(new DOMException('Upload aborted', 'AbortError'));
        };
        if (options.signal) {
            if (options.signal.aborted) {
                onAbort();
                return;
            }
            options.signal.addEventListener('abort', onAbort, { once: true });
        }

        xhr.upload.onprogress = (event) => {
            if (!options.onProgress || !event.lengthComputable) {
                return;
            }
            options.onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        };

        xhr.onload = () => {
            options.signal?.removeEventListener('abort', onAbort);
            try {
                const body = JSON.parse(xhr.responseText);
                if (xhr.status >= 200 && xhr.status < 300) {
                    options.onProgress?.(100);
                    resolve(body.data as ThemeInstallResult);
                } else {
                    reject(parseThemeUploadError(body, xhr.status));
                }
            } catch (error) {
                reject(error);
            }
        };
        xhr.onerror = () => {
            options.signal?.removeEventListener('abort', onAbort);
            reject(new Error('Network error while uploading the theme package.'));
        };
        xhr.onabort = () => {
            options.signal?.removeEventListener('abort', onAbort);
            reject(new DOMException('Upload aborted', 'AbortError'));
        };
        xhr.send(form);
    });
}

export async function activateTheme(id: string): Promise<ThemePackage> {
    const { data } = await apiData<ThemePackage>(`${BASE}/themes/${encodeURIComponent(id)}/activate`, {
        method: 'POST',
    });
    return data;
}

export async function deactivateTheme(id: string): Promise<ThemePackage> {
    const { data } = await apiData<ThemePackage>(`${BASE}/themes/${encodeURIComponent(id)}/deactivate`, {
        method: 'POST',
    });
    return data;
}

export function updateTheme(id: string, file: File): Promise<ThemeInstallResult> {
    return new Promise((resolve, reject) => {
        const form = new FormData();
        form.append('package', file);
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${BASE}/themes/${encodeURIComponent(id)}/update`);
        xhr.withCredentials = true;
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        const xsrf = readXsrfToken();
        if (xsrf) {
            xhr.setRequestHeader('X-XSRF-TOKEN', xsrf);
        }
        xhr.onload = () => {
            try {
                const body = JSON.parse(xhr.responseText);
                if (xhr.status >= 200 && xhr.status < 300) {
                    resolve(body.data as ThemeInstallResult);
                } else {
                    reject(body);
                }
            } catch (error) {
                reject(error);
            }
        };
        xhr.onerror = () => reject(new Error('Network error'));
        xhr.send(form);
    });
}

export async function uninstallTheme(id: string): Promise<void> {
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/themes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}

export async function getThemeCompatibility(id: string): Promise<ThemeCompatibilityReport> {
    const { data } = await apiData<ThemeCompatibilityReport>(`${BASE}/themes/${encodeURIComponent(id)}/compatibility`);
    return data;
}

export async function getThemeDiagnostics(id: string): Promise<ThemeDiagnosticsReport> {
    const { data } = await apiData<ThemeDiagnosticsReport>(`${BASE}/themes/${encodeURIComponent(id)}/diagnostics`);
    return data;
}

export async function previewThemeTemplate(
    themeId: string,
    templateId: string,
    viewport: 'desktop' | 'tablet' | 'mobile' = 'desktop',
): Promise<ThemePreviewResult> {
    const { data } = await apiData<ThemePreviewResult>(`${BASE}/themes/${encodeURIComponent(themeId)}/preview`, {
        method: 'POST',
        body: JSON.stringify({ template_id: templateId, viewport }),
    });
    return data;
}

export async function inspectThemeDemo(themeId: string): Promise<StarterImportOperation> {
    const { data } = await apiData<StarterImportOperation>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/demo/inspect`,
        { method: 'POST' },
    );
    return data;
}

export async function resetThemeResource(themeId: string, resourceId: string): Promise<{ theme: ThemePackage; resource?: ThemeResourceRowLike; reset_to_parent?: boolean }> {
    const { data } = await apiData<{ theme: ThemePackage; resource?: ThemeResourceRowLike; reset_to_parent?: boolean }>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/resources/${encodeURIComponent(resourceId)}/reset`,
        { method: 'POST' },
    );
    return data;
}

export async function createChildTheme(
    parentId: string,
    payload: { name: string; package_id?: string; activate?: boolean },
): Promise<{ theme: ThemePackage; report: Record<string, unknown> }> {
    const { data } = await apiData<{ theme: ThemePackage; report: Record<string, unknown> }>(
        `${BASE}/themes/${encodeURIComponent(parentId)}/create-child`,
        { method: 'POST', body: JSON.stringify(payload) },
    );
    return data;
}

export async function getThemeInheritance(themeId: string): Promise<Record<string, unknown>> {
    const { data } = await apiData<Record<string, unknown>>(`${BASE}/themes/${encodeURIComponent(themeId)}/inheritance`);
    return data;
}

export async function compareThemeResource(themeId: string, resourceId: string): Promise<Record<string, unknown>> {
    const { data } = await apiData<Record<string, unknown>>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/resources/${encodeURIComponent(resourceId)}/compare`,
    );
    return data;
}

export function exportChildThemeUrl(themeId: string): string {
    return `${BASE}/themes/${encodeURIComponent(themeId)}/export`;
}

interface ThemeResourceRowLike {
    id: string;
    resource_type: string;
    package_path: string;
    is_customized: boolean;
    customized_at: string | null;
}

export async function listStarterImports(page = 1, perPage = 20): Promise<StarterListResult> {
    const envelope = await apiData<StarterImportOperation[]>(`${BASE}/starter-sites?page=${page}&per_page=${perPage}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as StarterListResult['meta'],
    };
}

export async function getStarterImport(id: string): Promise<StarterImportOperation> {
    const { data } = await apiData<StarterImportOperation>(`${BASE}/starter-sites/${encodeURIComponent(id)}`);
    return data;
}

export function inspectStarterPackage(
    file: File,
    options: { onProgress?: (percent: number) => void; signal?: AbortSignal } = {},
): Promise<StarterImportOperation> {
    return new Promise((resolve, reject) => {
        const form = new FormData();
        form.append('package', file);
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${BASE}/starter-sites/inspect`);
        xhr.withCredentials = true;
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        const xsrf = readXsrfToken();
        if (xsrf) {
            xhr.setRequestHeader('X-XSRF-TOKEN', xsrf);
        }

        const onAbort = () => {
            xhr.abort();
            reject(new DOMException('Upload aborted', 'AbortError'));
        };
        if (options.signal) {
            if (options.signal.aborted) {
                onAbort();
                return;
            }
            options.signal.addEventListener('abort', onAbort, { once: true });
        }

        xhr.upload.onprogress = (event) => {
            if (!options.onProgress || !event.lengthComputable) {
                return;
            }
            options.onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        };

        xhr.onload = () => {
            options.signal?.removeEventListener('abort', onAbort);
            try {
                const body = JSON.parse(xhr.responseText);
                if (xhr.status >= 200 && xhr.status < 300) {
                    options.onProgress?.(100);
                    resolve(body.data as StarterImportOperation);
                } else {
                    reject(parseThemeUploadError(body, xhr.status));
                }
            } catch (error) {
                reject(error);
            }
        };
        xhr.onerror = () => {
            options.signal?.removeEventListener('abort', onAbort);
            reject(new Error('Network error while uploading the starter package.'));
        };
        xhr.onabort = () => {
            options.signal?.removeEventListener('abort', onAbort);
            reject(new DOMException('Upload aborted', 'AbortError'));
        };
        xhr.send(form);
    });
}

export async function executeStarterImport(
    id: string,
    strategy: 'skip' | 'merge' | 'replace_selected' | 'import_new',
    replaceKeys: string[] = [],
): Promise<StarterImportOperation> {
    const { data } = await apiData<StarterImportOperation>(`${BASE}/starter-sites/${encodeURIComponent(id)}/execute`, {
        method: 'POST',
        body: JSON.stringify({
            strategy,
            replace_keys: strategy === 'replace_selected' ? replaceKeys : [],
        }),
    });
    return data;
}

export async function rollbackStarterImport(id: string): Promise<StarterImportOperation> {
    const { data } = await apiData<StarterImportOperation>(`${BASE}/starter-sites/${encodeURIComponent(id)}/rollback`, { method: 'POST' });
    return data;
}

export async function listThemeContentAreas(themeId: string): Promise<ThemeContentAreasPayload> {
    const { data } = await apiData<ThemeContentAreasPayload>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/content-areas`,
    );
    return data;
}

export async function updateThemeContentArea(
    themeId: string,
    areaKey: string,
    payload: UpdateThemeContentAreaPayload,
): Promise<ThemeContentArea> {
    const { data } = await apiData<ThemeContentArea>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/content-areas/${encodeURIComponent(areaKey)}`,
        { method: 'PUT', body: JSON.stringify(payload) },
    );
    return data;
}

export async function resetThemeContentArea(themeId: string, areaKey: string): Promise<ThemeContentArea> {
    const { data } = await apiData<ThemeContentArea>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/content-areas/${encodeURIComponent(areaKey)}/reset`,
        { method: 'POST' },
    );
    return data;
}

export async function listThemeTemplateParts(themeId: string): Promise<ThemeTemplatePartsPayload> {
    const { data } = await apiData<ThemeTemplatePartsPayload>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/template-parts`,
    );
    return data;
}

export async function updateThemeTemplatePartSettings(
    themeId: string,
    partKey: string,
    settings: Record<string, unknown>,
): Promise<ThemeTemplatePart> {
    const { data } = await apiData<ThemeTemplatePart>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/template-parts/${encodeURIComponent(partKey)}`,
        { method: 'PUT', body: JSON.stringify({ settings }) },
    );
    return data;
}

export async function resetThemeTemplatePart(themeId: string, partKey: string): Promise<ThemeTemplatePart> {
    const { data } = await apiData<ThemeTemplatePart>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/template-parts/${encodeURIComponent(partKey)}/reset`,
        { method: 'POST' },
    );
    return data;
}

export type ThemeConfigurationPayload = {
    theme_id: string;
    package_id: string;
    authoring_approach: string;
    is_active: boolean;
    config: Record<string, unknown> | null;
    navigation_locations: Array<{ key: string; name: string; description?: string; order?: number }>;
    location_assignments: Array<{ location: string; name?: string; description?: string; menu_id: string | null; menu_name: string | null }>;
    settings: Array<{
        key: string;
        name: string;
        type: string;
        group: string | null;
        value: unknown;
        is_customized?: boolean;
        definition: Record<string, unknown>;
        diagnostic?: { code: string; message: string } | null;
        section?: string | null;
    }>;
    content_areas: ThemeContentArea[];
    template_parts: ThemeTemplatePart[];
    sections?: import('../types/themes').ThemeSettingsSection[];
    tokens?: Record<string, Record<string, { label?: string; value: unknown; responsive?: Record<string, unknown> }>>;
    token_defaults?: Record<string, Record<string, { label?: string; value: unknown; responsive?: Record<string, unknown> }>>;
    tokens_customized?: boolean;
    orphaned_settings?: Array<{ key: string; value: unknown; is_customized: boolean }>;
    compatibility?: Record<string, unknown>;
};

export async function getThemeConfiguration(themeId: string): Promise<ThemeConfigurationPayload> {
    const { data } = await apiData<ThemeConfigurationPayload>(`${BASE}/themes/${encodeURIComponent(themeId)}/configuration`);
    return data;
}

export async function updateThemeSettings(themeId: string, settings: Record<string, unknown>): Promise<ThemeConfigurationPayload['settings']> {
    const { data } = await apiData<{ settings: ThemeConfigurationPayload['settings'] }>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/settings`,
        { method: 'PUT', body: JSON.stringify({ settings }) },
    );
    return data.settings;
}

export async function resetThemeSettings(themeId: string, payload: { keys?: string[]; all?: boolean }): Promise<ThemeConfigurationPayload['settings']> {
    const { data } = await apiData<{ settings: ThemeConfigurationPayload['settings'] }>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/settings/reset`,
        { method: 'POST', body: JSON.stringify(payload) },
    );
    return data.settings;
}

export async function updateThemeDesignTokens(
    themeId: string,
    tokens: NonNullable<ThemeConfigurationPayload['tokens']>,
): Promise<{ tokens: NonNullable<ThemeConfigurationPayload['tokens']>; tokens_customized: boolean }> {
    const { data } = await apiData<{ tokens: NonNullable<ThemeConfigurationPayload['tokens']>; tokens_customized: boolean }>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/design-tokens`,
        { method: 'PUT', body: JSON.stringify({ tokens }) },
    );
    return data;
}

export async function resetThemeDesignTokens(
    themeId: string,
): Promise<{ tokens: NonNullable<ThemeConfigurationPayload['tokens']>; tokens_customized: boolean }> {
    const { data } = await apiData<{ tokens: NonNullable<ThemeConfigurationPayload['tokens']>; tokens_customized: boolean }>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/design-tokens/reset`,
        { method: 'POST' },
    );
    return data;
}

export async function assignThemeLocation(themeId: string, location: string, menuId: string): Promise<void> {
    await apiData(`${BASE}/themes/${encodeURIComponent(themeId)}/locations/${encodeURIComponent(location)}`, {
        method: 'PUT',
        body: JSON.stringify({ menu_id: menuId }),
    });
}

export async function unassignThemeLocation(themeId: string, location: string): Promise<void> {
    await apiData(`${BASE}/themes/${encodeURIComponent(themeId)}/locations/${encodeURIComponent(location)}`, {
        method: 'DELETE',
    });
}

export type AdvancedTheme = { css: string; enabled: boolean; script: string | null; thumbnail: string | null };

export async function themeAdvanced(id: string, changes?: Partial<Omit<AdvancedTheme, 'thumbnail'>>) {
    const path = BASE + '/themes/' + encodeURIComponent(id) + '/advanced';
    if (changes) await apiData(path, { method: 'PUT', body: JSON.stringify(changes) });
    return (await apiData<AdvancedTheme>(path)).data;
}

export type ThemeCustomizerOverlay = {
    settings: Record<string, unknown>;
    identity: { site_name?: string; tagline?: string; logo_media_id?: string | null };
    locations: Record<string, string | null>;
    areas: Record<string, { is_enabled?: boolean; fields?: Record<string, unknown> }>;
    parts: Record<string, { settings?: Record<string, unknown> }>;
    tokens?: Record<string, unknown>;
    custom_css?: string;
    files?: Record<string, string>;
};

export async function startThemeCustomizerPreview(
    themeId: string,
    overlay: ThemeCustomizerOverlay,
): Promise<{ token: string; preview_path: string; expires_in: number }> {
    const { data } = await apiData<{ token: string; preview_path: string; expires_in: number }>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/customizer-preview`,
        { method: 'POST', body: JSON.stringify({ overlay }) },
    );
    return data;
}

export async function updateThemeCustomizerPreview(
    themeId: string,
    token: string,
    overlay: ThemeCustomizerOverlay,
): Promise<{ token: string; preview_path: string }> {
    const { data } = await apiData<{ token: string; preview_path: string }>(
        `${BASE}/themes/${encodeURIComponent(themeId)}/customizer-preview`,
        { method: 'PUT', body: JSON.stringify({ token, overlay }) },
    );
    return data;
}

export async function clearThemeCustomizerPreview(themeId: string, token: string): Promise<void> {
    await apiData(`${BASE}/themes/${encodeURIComponent(themeId)}/customizer-preview?token=${encodeURIComponent(token)}`, {
        method: 'DELETE',
    });
}
