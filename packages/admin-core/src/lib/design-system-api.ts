import { apiData } from './api';
import type { DesignSystemCategory, DesignSystemPayload, DesignTokenMap } from '../types/design-system';

const BASE = '/api/v1/builder/design-system';

export async function getDesignSystem(): Promise<DesignSystemPayload> {
    const { data } = await apiData<DesignSystemPayload>(BASE);
    return data;
}

export async function getDesignSystemCategory(
    category: DesignSystemCategory,
): Promise<{ category: DesignSystemCategory; tokens: DesignTokenMap; version: string }> {
    const { data } = await apiData<{ category: DesignSystemCategory; tokens: DesignTokenMap; version: string }>(
        `${BASE}/${encodeURIComponent(category)}`,
    );
    return data;
}

export async function updateDesignSystem(tokens: DesignSystemPayload['tokens']): Promise<DesignSystemPayload> {
    const { data } = await apiData<DesignSystemPayload>(BASE, {
        method: 'PUT',
        body: JSON.stringify({ tokens }),
    });
    return data;
}

export async function updateDesignSystemCategory(category: DesignSystemCategory, tokens: DesignTokenMap): Promise<DesignSystemPayload> {
    const { data } = await apiData<DesignSystemPayload>(`${BASE}/${encodeURIComponent(category)}`, {
        method: 'PUT',
        body: JSON.stringify({ tokens }),
    });
    return data;
}

export async function resetThemeDesignTokens(): Promise<DesignSystemPayload> {
    const { data } = await apiData<DesignSystemPayload>(`${BASE}/reset-theme-tokens`, {
        method: 'POST',
    });
    return data;
}
