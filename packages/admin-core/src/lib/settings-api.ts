import { apiData } from './api';
import type { SettingDefinition, SettingsCatalog, SettingsGroup, SettingsGroupUpdateResult, SettingsValuesPayload } from '../types/settings';

const BASE = '/api/v1/settings';

export async function listSettings(): Promise<SettingsCatalog> {
    const { data } = await apiData<SettingsCatalog>(BASE);
    return data;
}

export async function getSettingsGroup(group: string): Promise<SettingsGroup> {
    const { data } = await apiData<SettingsGroup>(`${BASE}/${encodeURIComponent(group)}`);
    return data;
}

export async function updateSettingsGroup(group: string, values: SettingsValuesPayload): Promise<SettingsGroupUpdateResult> {
    const envelope = await apiData<SettingsGroup>(`${BASE}/${encodeURIComponent(group)}`, {
        method: 'PUT',
        body: JSON.stringify({ values }),
    });
    return {
        group: envelope.data,
        meta: envelope.meta as SettingsGroupUpdateResult['meta'],
    };
}

export async function resetSetting(key: string): Promise<{ setting: SettingDefinition; meta: Record<string, unknown> }> {
    const envelope = await apiData<SettingDefinition>(`${BASE}/${encodeURIComponent(key)}/reset`, {
        method: 'POST',
    });
    return {
        setting: envelope.data,
        meta: envelope.meta,
    };
}

export type SiteResetDescription = {
    confirmation_required: string;
    preserved: string[];
    cleared: string[];
};

export type SiteResetResult = {
    counts: Record<string, number>;
    preserved: string[];
};

export async function describeSiteReset(): Promise<SiteResetDescription> {
    const { data } = await apiData<SiteResetDescription>(`${BASE}/site-reset`);
    return data;
}

export async function resetSite(confirmation: string): Promise<{ result: SiteResetResult; meta: Record<string, unknown> }> {
    const envelope = await apiData<SiteResetResult>(`${BASE}/site-reset`, {
        method: 'POST',
        body: JSON.stringify({ confirmation }),
    });
    return {
        result: envelope.data,
        meta: envelope.meta,
    };
}

export async function batchSettings(groups: Record<string, SettingsValuesPayload>, reset = false) {
    const result = await apiData<Record<string, SettingsGroup>>(BASE + '/batch', { method: 'POST', body: JSON.stringify({ groups, reset }) });
    const meta = result.meta as { admin_path_changed?: boolean; admin_path?: string };
    if (meta?.admin_path_changed && meta.admin_path) window.location.assign('/' + meta.admin_path + '/website-settings');
    return result.data;
}

export async function clearWebsiteCache() {
    if (!window.confirm('Clear website settings and public page caches?')) return;
    await apiData(BASE + '/clear-cache', { method: 'POST' });
    return true;
}
