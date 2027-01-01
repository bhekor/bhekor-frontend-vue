/**
 * TypeScript contracts for the Website Settings API (`/api/v1/settings`).
 */

export type SettingsGroupKey = 'general' | 'branding' | 'seo' | 'reading' | (string & {});

export type SettingValueType =
    | 'string'
    | 'text'
    | 'integer'
    | 'boolean'
    | 'url'
    | 'email'
    | 'timezone'
    | 'locale'
    | 'enum'
    | 'media_uuid'
    | 'term_uuid'
    | (string & {});

export interface SettingUiOption {
    value: string;
    label: string;
}

export interface SettingUiMeta {
    component?: string;
    placeholder?: string;
    rows?: number;
    min?: number;
    max?: number;
    accept?: string;
    taxonomy?: string;
    options?: SettingUiOption[];
    prefix?: string;
    suffix?: string;
}

export interface SettingMediaSummary {
    id: string;
    title: string | null;
    mime_type: string;
    category: string;
    visibility?: string;
}

export interface SettingTermSummary {
    id: string;
    name: string;
    slug: string;
}

export interface SettingDefinition {
    key: string;
    label: string;
    description: string | null;
    group: string;
    type: SettingValueType;
    value: unknown;
    sensitive?: boolean;
    default: unknown;
    is_set: boolean;
    read_only: boolean;
    ui: SettingUiMeta;
    media?: SettingMediaSummary | null;
    term?: SettingTermSummary | null;
}

export interface SettingsGroup {
    key: string;
    label: string;
    description: string | null;
    settings: SettingDefinition[];
}

export interface SettingsCatalog {
    groups: SettingsGroup[];
}

export type SettingsValuesPayload = Record<string, unknown>;

export interface SettingsUpdateMeta {
    admin_path_changed?: boolean;
    admin_path?: string;
    admin_base_url?: string;
    admin_redirect_url?: string;
}

export interface SettingsGroupUpdateResult {
    group: SettingsGroup;
    meta: SettingsUpdateMeta;
}
