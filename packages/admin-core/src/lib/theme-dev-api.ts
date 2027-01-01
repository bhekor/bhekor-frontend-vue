import { apiData } from './api';
import type { ThemeDevSession, ThemeDevSessionState } from '../types/themes';

const BASE = '/api/v1/theme-dev';

export async function getThemeDevSession(): Promise<ThemeDevSessionState> {
    const { data } = await apiData<ThemeDevSessionState>(`${BASE}/session`);
    return data;
}

export async function startThemeDevSession(): Promise<ThemeDevSessionState> {
    const { data } = await apiData<ThemeDevSessionState>(`${BASE}/session`, {
        method: 'POST',
    });
    return data;
}

export async function disconnectThemeDevSession(): Promise<ThemeDevSessionState> {
    const { data } = await apiData<ThemeDevSessionState>(`${BASE}/session`, {
        method: 'DELETE',
    });
    return data;
}

export type { ThemeDevSession };
