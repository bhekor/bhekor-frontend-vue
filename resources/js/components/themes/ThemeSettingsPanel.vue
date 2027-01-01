<script setup lang="ts">
import CustomizerSection from '@/components/themes/CustomizerSection.vue';
import ThemeChoiceIllustration from '@/components/themes/ThemeChoiceIllustration.vue';
import ThemeFieldControl from '@/components/themes/ThemeFieldControl.vue';
import { adminUrl } from '@/lib/admin-url';
import { mediaFileUrl } from '@/lib/media-api';
import type { ThemeConfigurationPayload } from '@/lib/themes-api';
import type { ContentItem } from '@/types/content';
import type { NavigationMenu } from '@/types/navigation';
import type { ThemeContentArea, ThemeFieldDefinition, ThemeSettingsSection, ThemeTemplatePart } from '@/types/themes';
import {
    Code2,
    FileText,
    Image,
    LayoutGrid,
    LayoutTemplate,
    Menu,
    Newspaper,
    Palette,
    PanelBottom,
    PanelTop,
    Search,
    Settings2,
    Share2,
    SlidersHorizontal,
    Type,
    Wallpaper,
} from 'lucide-vue-next';
import { computed, ref, type Component } from 'vue';

type SettingRow = ThemeConfigurationPayload['settings'][number];
type TokenMap = NonNullable<ThemeConfigurationPayload['tokens']>;

const props = defineProps<{
    sections: ThemeSettingsSection[];
    settings: SettingRow[];
    settingsDraft: Record<string, unknown>;
    identityDraft: { site_name: string; tagline: string; logo_media_id: string | null };
    locationDraft: Record<string, string | null>;
    locationRows: Array<{ location: string; name?: string; description?: string; menu_id: string | null }>;
    menus: NavigationMenu[];
    contentAreas: ThemeContentArea[];
    areaDraft: Record<string, { enabled: boolean; fields: Record<string, unknown> }>;
    templateParts: ThemeTemplatePart[];
    partDraft: Record<string, Record<string, unknown>>;
    tokens: TokenMap;
    tokenDefaults: TokenMap;
    viewport: 'desktop' | 'tablet' | 'mobile';
    pages: ContentItem[];
    posts: ContentItem[];
    reading: { homepage_display: string; posts_per_page: number };
    orphaned: Array<{ key: string; value: unknown }>;
    compatibility: Record<string, unknown>;
    canUpdateSettings: boolean;
    canManageThemeSettings: boolean;
    canManageThemeLocations: boolean;
    canManageThemeAreas: boolean;
    canManageThemeParts: boolean;
    canUpdateDesignSystem: boolean;
    themeId: string;
}>();

const emit = defineEmits<{
    remember: [];
    'update-setting': [key: string, value: unknown];
    'reset-setting': [key: string];
    'reset-section': [section: ThemeSettingsSection];
    'restore-defaults': [];
    'update-identity': [patch: Partial<{ site_name: string; tagline: string; logo_media_id: string | null }>];
    'pick-logo': [];
    'update-location': [location: string, menuId: string | null];
    'update-area': [key: string, patch: { enabled?: boolean; fields?: Record<string, unknown> }];
    'update-part': [key: string, field: string, value: unknown];
    'update-token': [category: string, key: string, value: unknown, breakpoint?: 'desktop' | 'tablet' | 'mobile'];
    'update-reading': [patch: Partial<{ homepage_display: string; posts_per_page: number }>];
}>();

const openSection = ref(props.sections[0]?.key ?? '');

const SECTION_ICONS: Record<string, Component> = {
    site_identity: Image,
    general: Settings2,
    colors: Palette,
    typography: Type,
    layout: LayoutTemplate,
    header: PanelTop,
    footer: PanelBottom,
    menus: Menu,
    widgets: LayoutGrid,
    homepage: Newspaper,
    blog: FileText,
    single_post: FileText,
    pages: FileText,
    archive_search: Search,
    buttons: SlidersHorizontal,
    forms: FileText,
    social_links: Share2,
    custom_code: Code2,
    performance: Wallpaper,
    advanced: Settings2,
};

const COLOR_PRESETS = [
    { name: 'Journal', colors: { primary: '#0B3D2E', accent: '#B00020', background: '#FFFFFF', text: '#111111' } },
    { name: 'Ink', colors: { primary: '#111111', accent: '#5C5C5C', background: '#FFFFFF', text: '#111111' } },
    { name: 'Ocean', colors: { primary: '#0F4C81', accent: '#1D4ED8', background: '#F8FAFC', text: '#0F172A' } },
];

const FONT_PRESETS = [
    { name: 'Editorial', body: '"Libre Franklin", "Segoe UI", sans-serif', heading: '"Newsreader", Georgia, serif' },
    { name: 'Modern', body: 'ui-sans-serif, system-ui, sans-serif', heading: 'ui-sans-serif, system-ui, sans-serif' },
    { name: 'Classic', body: 'Georgia, serif', heading: 'Georgia, serif' },
];

const inputClass =
    'h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-3 text-[13px] text-[#171628] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)] disabled:opacity-60';

const headerParts = computed(() => props.templateParts.filter((part) => (part.area ?? '').toLowerCase() === 'header'));
const footerParts = computed(() => props.templateParts.filter((part) => (part.area ?? '').toLowerCase() === 'footer'));

function fieldsFor(section: ThemeSettingsSection): SettingRow[] {
    return props.settings.filter((setting) => section.fields.includes(setting.key) && isVisible(setting));
}

function fieldDefinition(setting: SettingRow): ThemeFieldDefinition {
    const definition = setting.definition ?? {};
    return {
        key: setting.key,
        name: setting.name,
        type: setting.type,
        description: typeof definition.description === 'string' ? definition.description : null,
        default: definition.default,
        required: Boolean(definition.required),
        options: Array.isArray(definition.options) ? (definition.options as ThemeFieldDefinition['options']) : undefined,
        presets: Array.isArray(definition.presets) ? (definition.presets as ThemeFieldDefinition['presets']) : undefined,
        min: typeof definition.min === 'number' ? definition.min : undefined,
        max: typeof definition.max === 'number' ? definition.max : undefined,
        step: typeof definition.step === 'number' ? definition.step : undefined,
        placeholder: typeof definition.placeholder === 'string' ? definition.placeholder : null,
        responsive: Boolean(definition.responsive),
        visible_when: (definition.visible_when as ThemeFieldDefinition['visible_when']) ?? null,
        fields: Array.isArray(definition.fields) ? (definition.fields as ThemeFieldDefinition[]) : undefined,
        item_fields: Array.isArray(definition.item_fields) ? (definition.item_fields as ThemeFieldDefinition[]) : undefined,
    };
}

function isVisible(setting: SettingRow): boolean {
    const condition = setting.definition?.visible_when as { setting?: string; key?: string; equals?: unknown; in?: unknown[] } | undefined;
    if (!condition) return true;
    const key = condition.setting || condition.key;
    if (!key) return true;
    const current = props.settingsDraft[key];
    if (Array.isArray(condition.in)) return condition.in.includes(current);
    if ('equals' in condition) return current === condition.equals;
    return Boolean(current);
}

function tokenLabel(category: string, key: string): string {
    return props.tokens[category]?.[key]?.label || key;
}

function tokenValue(category: string, key: string): unknown {
    const token = props.tokens[category]?.[key];
    if (!token) return '';
    if (props.viewport !== 'desktop' && token.responsive && typeof token.responsive === 'object') {
        const override = (token.responsive as Record<string, unknown>)[props.viewport];
        if (override && typeof override === 'object' && token.value && typeof token.value === 'object') {
            return { ...(token.value as Record<string, unknown>), ...(override as Record<string, unknown>) };
        }
        if (override !== undefined) return override;
    }
    return token.value;
}

function scalarToken(category: string, key: string): string {
    const value = tokenValue(category, key);
    return typeof value === 'string' ? value : '';
}

function tokenNumber(category: string, key: string): string {
    return scalarToken(category, key).replace(/px$/i, '');
}

function typographyToken(key: string): Record<string, string> {
    const value = tokenValue('typography', key);
    return value && typeof value === 'object' ? (value as Record<string, string>) : {};
}

function applyColorPreset(preset: (typeof COLOR_PRESETS)[number]) {
    emit('remember');
    for (const [key, value] of Object.entries(preset.colors)) {
        if (props.tokens.colors?.[key]) emit('update-token', 'colors', key, value);
    }
}

function applyFontPreset(preset: (typeof FONT_PRESETS)[number]) {
    emit('remember');
    for (const key of Object.keys(props.tokens.typography ?? {})) {
        const current = typographyToken(key);
        emit('update-token', 'typography', key, {
            ...current,
            fontFamily: key.startsWith('h') ? preset.heading : preset.body,
        });
    }
}

function canEditTokens(): boolean {
    return props.canUpdateDesignSystem;
}

function updatePxToken(category: string, key: string, raw: string) {
    const numeric = raw.replace(/[^\d.]/g, '');
    emit('update-token', category, key, numeric === '' ? '' : `${numeric}px`);
}

function spacingBar(key: string): string {
    const value = Number.parseFloat(tokenNumber('spacing', key));
    if (!Number.isFinite(value)) return '24%';
    return `${Math.min(100, Math.max(12, value))}%`;
}
</script>

<template>
    <section class="space-y-2">
        <CustomizerSection
            v-for="section in sections"
            :key="section.key"
            :title="section.name"
            :icon="SECTION_ICONS[section.key] ?? Settings2"
            :expanded="openSection === section.key"
            @toggle="openSection = openSection === section.key ? '' : section.key"
        >
            <div class="space-y-4">
                <p v-if="section.description" class="px-2 text-xs leading-[18px] text-[#635e75]">{{ section.description }}</p>

                <template v-if="section.key === 'site_identity'">
                    <label class="block px-2 text-[13px] font-semibold text-[#232136]">
                        Site Title
                        <input
                            :class="[inputClass, 'mt-1.5']"
                            :value="identityDraft.site_name"
                            :disabled="!canUpdateSettings"
                            @focus="emit('remember')"
                            @input="emit('update-identity', { site_name: ($event.target as HTMLInputElement).value })"
                        />
                    </label>
                    <label class="block px-2 text-[13px] font-semibold text-[#232136]">
                        Tagline
                        <textarea
                            class="mt-1.5 min-h-16 w-full rounded-xl border-0 bg-[#f4f2f8] p-3 text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                            :value="identityDraft.tagline"
                            :disabled="!canUpdateSettings"
                            @focus="emit('remember')"
                            @input="emit('update-identity', { tagline: ($event.target as HTMLTextAreaElement).value })"
                        />
                    </label>
                    <div class="space-y-2 px-2">
                        <p class="text-[13px] font-semibold text-[#232136]">Logo</p>
                        <div v-if="identityDraft.logo_media_id" class="flex items-center gap-2 rounded-2xl bg-[#f6f4fa] p-2">
                            <img :src="mediaFileUrl(identityDraft.logo_media_id)" alt="Site logo" class="h-10 w-10 rounded-xl object-contain" />
                            <button class="text-[11px] font-semibold text-violet-700" :disabled="!canUpdateSettings" @click="emit('pick-logo')">Change</button>
                            <button class="text-[11px] text-[#6d687c]" :disabled="!canUpdateSettings" @click="emit('remember'); emit('update-identity', { logo_media_id: null })">Remove</button>
                        </div>
                        <button v-else class="h-10 rounded-xl bg-[#f4f2f8] px-3 text-[12px] font-semibold" :disabled="!canUpdateSettings" @click="emit('pick-logo')">Select Logo</button>
                    </div>
                </template>

                <template v-if="section.key === 'colors'">
                    <div class="grid grid-cols-3 gap-2 px-2">
                        <button
                            v-for="preset in COLOR_PRESETS"
                            :key="preset.name"
                            class="rounded-2xl bg-[#f6f4fa] p-2 text-center"
                            :disabled="!canEditTokens()"
                            @click="applyColorPreset(preset)"
                        >
                            <span class="mx-auto mb-1.5 flex justify-center gap-1">
                                <span class="size-4 rounded-full" :style="{ background: preset.colors.primary }" />
                                <span class="size-4 rounded-full" :style="{ background: preset.colors.accent }" />
                                <span class="size-4 rounded-full shadow-[inset_0_0_0_1px_rgba(40,30,70,.08)]" :style="{ background: preset.colors.background }" />
                            </span>
                            <span class="text-[11px] font-semibold text-[#5c5872]">{{ preset.name }}</span>
                        </button>
                    </div>
                    <label v-for="key in Object.keys(tokens.colors ?? {})" :key="key" class="block px-2 text-[13px] font-semibold text-[#232136]">
                        {{ tokenLabel('colors', key) }}
                        <div class="mt-1.5 flex items-center gap-2">
                            <input
                                type="color"
                                class="h-10 w-12 shrink-0 cursor-pointer appearance-none rounded-xl border-0 bg-[#f4f2f8] p-1"
                                :value="/^#[0-9a-fA-F]{6}$/.test(scalarToken('colors', key)) ? scalarToken('colors', key) : '#000000'"
                                :disabled="!canEditTokens()"
                                @focus="emit('remember')"
                                @input="emit('update-token', 'colors', key, ($event.target as HTMLInputElement).value)"
                            />
                            <input
                                :class="inputClass"
                                :value="scalarToken('colors', key)"
                                :disabled="!canEditTokens()"
                                @focus="emit('remember')"
                                @input="emit('update-token', 'colors', key, ($event.target as HTMLInputElement).value)"
                            />
                        </div>
                    </label>
                </template>

                <template v-else-if="section.key === 'typography'">
                    <div class="grid grid-cols-3 gap-2 px-2">
                        <button
                            v-for="preset in FONT_PRESETS"
                            :key="preset.name"
                            class="rounded-2xl bg-[#f6f4fa] px-2 py-3 text-center"
                            :disabled="!canEditTokens()"
                            @click="applyFontPreset(preset)"
                        >
                            <span class="block text-[15px] font-semibold text-[#232136]" :style="{ fontFamily: preset.heading }">Ag</span>
                            <span class="mt-1 block text-[11px] font-semibold text-[#5c5872]">{{ preset.name }}</span>
                        </button>
                    </div>
                    <div v-for="key in Object.keys(tokens.typography ?? {})" :key="key" class="space-y-2 rounded-2xl bg-[#f7f5fb] p-3">
                        <p class="text-[12px] font-bold">{{ tokenLabel('typography', key) }}</p>
                        <ThemeFieldControl
                            :field="{ key, name: tokenLabel('typography', key), type: 'typography' }"
                            :model-value="typographyToken(key)"
                            :disabled="!canEditTokens()"
                            :viewport="viewport"
                            hide-label
                            @update:model-value="emit('remember'); emit('update-token', 'typography', key, $event, viewport)"
                        />
                    </div>
                </template>

                <template v-else-if="section.key === 'layout'">
                    <div v-for="setting in fieldsFor(section)" :key="`layout-field.${setting.key}`" class="space-y-1 px-2">
                        <ThemeFieldControl
                            :field="fieldDefinition(setting)"
                            :model-value="settingsDraft[setting.key]"
                            :disabled="!canManageThemeSettings"
                            :viewport="viewport"
                            @update:model-value="emit('remember'); emit('update-setting', setting.key, $event)"
                        />
                        <p v-if="setting.diagnostic?.message" class="text-[10px] text-amber-700">{{ setting.diagnostic.message }}</p>
                        <button class="text-[10px] font-medium text-[#8a84a0] hover:text-violet-700" :disabled="!canManageThemeSettings" @click="emit('reset-setting', setting.key)">Reset to default</button>
                    </div>
                    <label v-for="key in Object.keys(tokens.layout ?? {})" :key="`layout.${key}`" class="block px-2 text-[13px] font-semibold text-[#232136]">
                        {{ tokenLabel('layout', key) }}
                        <div class="relative mt-1.5">
                            <input
                                :class="[inputClass, 'pr-10']"
                                :value="tokenNumber('layout', key)"
                                :disabled="!canEditTokens()"
                                @focus="emit('remember')"
                                @input="updatePxToken('layout', key, ($event.target as HTMLInputElement).value)"
                            />
                            <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#8a84a0]">px</span>
                        </div>
                    </label>
                    <div v-if="Object.keys(tokens.spacing ?? {}).length" class="space-y-2 px-2">
                        <p class="text-[13px] font-semibold text-[#232136]">Spacing</p>
                        <div class="grid grid-cols-3 gap-2">
                            <label v-for="key in Object.keys(tokens.spacing ?? {})" :key="key" class="text-center">
                                <span class="mb-1 block h-1.5 rounded-full bg-violet-200">
                                    <span class="block h-1.5 rounded-full bg-violet-500" :style="{ width: spacingBar(key) }" />
                                </span>
                                <input
                                    type="number"
                                    class="h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-1 text-center text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                                    :value="tokenNumber('spacing', key)"
                                    :disabled="!canEditTokens()"
                                    @focus="emit('remember')"
                                    @input="updatePxToken('spacing', key, ($event.target as HTMLInputElement).value)"
                                />
                                <span class="mt-1 block text-[10px] font-semibold text-[#8a84a0]">{{ tokenLabel('spacing', key) }}</span>
                            </label>
                        </div>
                    </div>
                </template>

                <template v-else-if="section.key === 'buttons'">
                    <div v-for="key in Object.keys(tokens.buttons ?? {})" :key="key" class="space-y-2 rounded-2xl bg-[#f7f5fb] p-3">
                        <div class="flex items-center justify-between gap-2">
                            <p class="text-[12px] font-bold">{{ tokenLabel('buttons', key) }}</p>
                            <span
                                class="rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                                :style="{
                                    background: String((tokenValue('buttons', key) as Record<string, string> | undefined)?.background ?? '#111'),
                                    color: String((tokenValue('buttons', key) as Record<string, string> | undefined)?.color ?? '#fff'),
                                }"
                            >
                                Preview
                            </span>
                        </div>
                        <label v-for="prop in ['background', 'color', 'borderRadius', 'padding']" :key="prop" class="block text-[12px] font-semibold text-[#4b465c]">
                            {{ prop }}
                            <input
                                :class="[inputClass, 'mt-1']"
                                :value="String((tokenValue('buttons', key) as Record<string, string> | undefined)?.[prop] ?? '')"
                                :disabled="!canEditTokens()"
                                @focus="emit('remember')"
                                @input="
                                    emit('update-token', 'buttons', key, {
                                        ...((tokens.buttons?.[key]?.value as Record<string, string>) ?? {}),
                                        [prop]: ($event.target as HTMLInputElement).value,
                                    })
                                "
                            />
                        </label>
                    </div>
                </template>

                <template v-else-if="section.key === 'menus'">
                    <label v-for="row in locationRows" :key="row.location" class="block px-2 text-[13px] font-semibold text-[#232136]">
                        {{ row.name || row.location }}
                        <select
                            :class="[inputClass, 'mt-1.5']"
                            :value="locationDraft[row.location] ?? ''"
                            :disabled="!canManageThemeLocations"
                            @change="emit('remember'); emit('update-location', row.location, ($event.target as HTMLSelectElement).value || null)"
                        >
                            <option value="">— Unassigned —</option>
                            <option v-for="menu in menus" :key="menu.id" :value="menu.id">{{ menu.name }}</option>
                        </select>
                    </label>
                    <a class="px-2 text-[11px] font-semibold text-violet-700" :href="adminUrl('/navigation')">Open Navigation Manager</a>
                </template>

                <template v-else-if="section.key === 'widgets'">
                    <div v-for="area in contentAreas" :key="area.key" class="space-y-2 rounded-2xl bg-[#f7f5fb] p-3">
                        <div class="flex items-center justify-between gap-2">
                            <p class="text-[12px] font-bold">{{ area.name }}</p>
                            <button
                                type="button"
                                role="switch"
                                class="relative h-6 w-11 shrink-0 rounded-full transition"
                                :class="areaDraft[area.key]?.enabled ? 'bg-violet-600' : 'bg-[#ddd8ea]'"
                                :disabled="!canManageThemeAreas"
                                @click="emit('remember'); emit('update-area', area.key, { enabled: !areaDraft[area.key]?.enabled })"
                            >
                                <span class="absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition" :class="areaDraft[area.key]?.enabled ? 'left-[22px]' : 'left-0.5'" />
                            </button>
                        </div>
                        <p v-if="area.description" class="text-[11px] leading-4 text-[#8a84a0]">{{ area.description }}</p>
                        <template v-if="area.mode === 'fields'">
                            <ThemeFieldControl
                                v-for="field in area.field_schema ?? []"
                                :key="field.key"
                                :field="field"
                                :model-value="areaDraft[area.key]?.fields[field.key]"
                                :disabled="!canManageThemeAreas"
                                @update:model-value="emit('remember'); emit('update-area', area.key, { fields: { ...areaDraft[area.key].fields, [field.key]: $event } })"
                            />
                        </template>
                        <a v-else-if="area.document_id" class="inline-flex text-[11px] font-semibold text-violet-700" :href="adminUrl(`/builder/${area.document_id}/edit`)">
                            Edit composition in Builder
                        </a>
                    </div>
                </template>

                <template v-else-if="section.key === 'header' || section.key === 'footer'">
                    <div
                        v-for="part in section.key === 'header' ? headerParts : footerParts"
                        :key="part.key"
                        class="space-y-2 rounded-2xl bg-[#f7f5fb] p-3"
                    >
                        <p class="text-[12px] font-bold">{{ part.name }}</p>
                        <ThemeFieldControl
                            v-for="field in part.settings_schema ?? []"
                            :key="field.key"
                            :field="field"
                            :model-value="partDraft[part.key]?.[field.key]"
                            :disabled="!canManageThemeParts"
                            @update:model-value="emit('remember'); emit('update-part', part.key, field.key, $event)"
                        />
                    </div>
                </template>

                <template v-if="section.key === 'homepage'">
                    <div class="px-2">
                        <p class="mb-2 text-[13px] font-semibold text-[#232136]">Homepage display</p>
                        <div class="rounded-2xl bg-violet-50 p-2 shadow-[0_0_0_2px_#7c3aed]">
                            <ThemeChoiceIllustration kind="latest_posts" :active="true" />
                            <span class="mt-1 block text-center text-[11px] font-semibold text-violet-700">Latest posts</span>
                        </div>
                    </div>
                    <label class="block px-2 text-[13px] font-semibold text-[#232136]">
                        Posts per page
                        <input
                            type="number"
                            min="1"
                            max="100"
                            :class="[inputClass, 'mt-1.5']"
                            :value="reading.posts_per_page"
                            :disabled="!canUpdateSettings"
                            @focus="emit('remember')"
                            @input="emit('update-reading', { posts_per_page: Number(($event.target as HTMLInputElement).value) })"
                        />
                    </label>
                    <p class="px-2 text-[11px] leading-4 text-[#8a84a0]">The homepage currently lists the latest published posts.</p>
                    <p v-if="posts.length" class="px-2 text-[11px] text-[#8a84a0]">{{ posts.length }} published posts are available to the homepage preview.</p>
                </template>

                <div v-for="setting in section.key === 'layout' ? [] : fieldsFor(section)" :key="setting.key" class="space-y-1 px-2">
                    <ThemeFieldControl
                        :field="fieldDefinition(setting)"
                        :model-value="settingsDraft[setting.key]"
                        :disabled="!canManageThemeSettings"
                        :viewport="viewport"
                        @update:model-value="emit('remember'); emit('update-setting', setting.key, $event)"
                    />
                    <p v-if="setting.diagnostic?.message" class="text-[10px] text-amber-700">{{ setting.diagnostic.message }}</p>
                    <button class="text-[10px] font-medium text-[#8a84a0] hover:text-violet-700" :disabled="!canManageThemeSettings" @click="emit('reset-setting', setting.key)">Reset to default</button>
                </div>

                <div v-if="section.key === 'advanced'" class="space-y-2 px-2">
                    <p v-if="compatibility.theme_version" class="text-[11px] text-[#8a84a0]">Theme version {{ compatibility.theme_version }}</p>
                    <div v-for="row in orphaned" :key="row.key" class="rounded-xl bg-amber-50 p-2 text-[11px] text-amber-800">
                        Saved setting <span class="font-semibold">{{ row.key }}</span> is no longer declared by this theme and was kept unused.
                    </div>
                    <button class="text-[11px] font-semibold text-violet-700" :disabled="!canManageThemeSettings" @click="emit('restore-defaults')">Restore theme defaults</button>
                </div>

                <button
                    v-if="section.key !== 'advanced'"
                    class="mx-2 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-violet-700 hover:bg-violet-100 focus-visible:outline-violet-600"
                    @click="emit('reset-section', section)"
                >
                    Reset section
                </button>
            </div>
        </CustomizerSection>
    </section>
</template>
