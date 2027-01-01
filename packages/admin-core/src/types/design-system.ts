export type DesignSystemCategory = 'colors' | 'typography' | 'spacing' | 'layout' | 'buttons' | 'radii' | 'borders' | 'shadows';

export interface DesignToken {
    label: string;
    system?: boolean;
    value: string | Record<string, string>;
    responsive?: Record<string, string | Record<string, string>>;
}

export type DesignTokenMap = Record<string, DesignToken>;

export type DesignSystemTokens = Record<DesignSystemCategory, DesignTokenMap>;

export interface DesignSystemThemeTokensMeta {
    theme_id: string | null;
    theme_name: string | null;
    is_customized: boolean;
    resource_id: string | null;
    inherited: boolean;
}

export interface DesignSystemPayload {
    id: string;
    version: string;
    tokens: DesignSystemTokens;
    css: string;
    updated_at: string | null;
    theme_tokens?: DesignSystemThemeTokensMeta;
}

export const DESIGN_SYSTEM_CATEGORIES: { key: DesignSystemCategory; label: string }[] = [
    { key: 'colors', label: 'Colors' },
    { key: 'typography', label: 'Typography' },
    { key: 'spacing', label: 'Spacing' },
    { key: 'layout', label: 'Layout' },
    { key: 'buttons', label: 'Buttons' },
    { key: 'radii', label: 'Radii' },
    { key: 'borders', label: 'Borders' },
    { key: 'shadows', label: 'Shadows' },
];

export const TOKEN_PREFIX = '$token:';

export function isTokenReference(value: unknown): value is string {
    return typeof value === 'string' && value.startsWith(TOKEN_PREFIX);
}

export function tokenReference(path: string): string {
    return `${TOKEN_PREFIX}${path}`;
}
