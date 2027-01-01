<script setup lang="ts">
import BrandIcon from '@/components/BrandIcon.vue';
import { useDeveloperMode } from '@/composables/useDeveloperMode';

import CustomizerSection from '@/components/themes/CustomizerSection.vue';
import CustomizerSidebar from '@/components/themes/CustomizerSidebar.vue';
import ThemeAgentPanel from '@/components/themes/ThemeAgentPanel.vue';
import ThemeAdvancedPanel from '@/components/themes/ThemeAdvancedPanel.vue';
import { themeAdvanced, type AdvancedTheme } from '@/lib/themes-api';
import AppContent from '@/components/AppContent.vue';
import AppShell from '@/components/AppShell.vue';
import CustomizePanelSkeleton from '@/components/themes/CustomizePanelSkeleton.vue';
import MediaPicker from '@/components/media/MediaPicker.vue';
import ThemeFieldControl from '@/components/themes/ThemeFieldControl.vue';
import ThemeFilesWorkspace from '@/components/themes/files/ThemeFilesWorkspace.vue';
import ThemeSettingsPanel from '@/components/themes/ThemeSettingsPanel.vue';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { listContents } from '@/lib/content-api';
import { mediaFileUrl } from '@/lib/media-api';
import { listMenus } from '@/lib/navigation-api';
import { getSettingsGroup, updateSettingsGroup } from '@/lib/settings-api';
import {
    assignThemeLocation,
    clearThemeCustomizerPreview,
    getTheme,
    getThemeConfiguration,
    startThemeCustomizerPreview,
    unassignThemeLocation,
    updateThemeContentArea,
    updateThemeCustomizerPreview,
    updateThemeDesignTokens,
    updateThemeSettings,
    updateThemeTemplatePartSettings,
    type ThemeConfigurationPayload,
    type ThemeCustomizerOverlay,
} from '@/lib/themes-api';
import type { ContentItem } from '@/types/content';
import type { ContentMediaAssociation } from '@/types/media';
import type { NavigationMenu } from '@/types/navigation';
import type { ThemeFieldDefinition, ThemePackage, ThemeSettingsSection } from '@/types/themes';
import { Head, router } from '@inertiajs/vue3';
import {
    ArrowUpRight,
    ChevronDown,
    Code2,
    Folder,
    Image,
    LayoutGrid,
    Monitor,
    Palette,
    PanelTop,
    Redo2,
    RotateCcw,
    Settings,
    SlidersHorizontal,
    Smartphone,
    Sparkles,
    Tablet,
    Undo2,
    X,
} from 'lucide-vue-next';
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';

const developerMode = useDeveloperMode();
const props = defineProps<{ themeId: string }>();

type SettingRow = ThemeConfigurationPayload['settings'][number];
type TokenMap = NonNullable<ThemeConfigurationPayload['tokens']>;
const advanced = ref<AdvancedTheme | null>(null);
const cssKey = 'custom_code.css';
const advancedCss = computed(() => String(settingsDraft[cssKey] ?? ''));

function editAdvanced(change: Partial<AdvancedTheme>) {
    if (!advanced.value || saving.value) return;
    remember();
    if (change.css !== undefined) settingsDraft[cssKey] = change.css;
    if (change.enabled !== undefined) advanced.value.enabled = change.enabled;
    if (change.script !== undefined) advanced.value.script = change.script;
}

type DraftSnapshot = {
    script: string | null;
    enabled: boolean;
    settings: Record<string, unknown>;
    identity: { site_name: string; tagline: string; logo_media_id: string | null };
    locations: Record<string, string | null>;
    areas: Record<string, { enabled: boolean; fields: Record<string, unknown> }>;
    parts: Record<string, Record<string, unknown>>;
    tokens: TokenMap;
    reading: { homepage_display: string; posts_per_page: number };
};

const {
    canManageThemeSettings,
    canManageThemeLocations,
    canManageThemeAreas,
    canManageThemeParts,
    canUpdateSettings,
    canViewNavigation,
    canUpdateDesignSystem,
    canUpdateThemes,
    canExportThemes,
} = useCmsPermissions();

const theme = ref<ThemePackage | null>(null);
const configuration = ref<ThemeConfigurationPayload | null>(null);
const menus = ref<NavigationMenu[]>([]);
const pages = ref<ContentItem[]>([]);
const posts = ref<ContentItem[]>([]);
const loading = ref(true);
const saving = ref(false);
const message = ref('');
const error = ref('');
const viewport = ref<'desktop' | 'tablet' | 'mobile'>('desktop');
const openSection = ref('Site Identity');
const activeRail = ref('Customize');
const panelOpen = ref(true);
const previewKey = ref(0);
const previewToken = ref('');
const previewPath = ref('');
const previewReady = ref(false);
const logoPickerOpen = ref(false);
const filesWorkspace = ref<{ confirmLeave: () => boolean } | null>(null);
const fileDrafts = ref<Record<string, string>>({});

const settingsDraft = reactive<Record<string, unknown>>({});
const identityDraft = reactive({ site_name: '', tagline: '', logo_media_id: null as string | null });
const locationDraft = reactive<Record<string, string | null>>({});
const areaDraft = reactive<Record<string, { enabled: boolean; fields: Record<string, unknown> }>>({});
const partDraft = reactive<Record<string, Record<string, unknown>>>({});
const tokensDraft = ref<TokenMap>({});
const readingDraft = reactive({ homepage_display: 'latest_posts', posts_per_page: 10 });

const saved = ref<DraftSnapshot | null>(null);
const undoStack = ref<DraftSnapshot[]>([]);
const redoStack = ref<DraftSnapshot[]>([]);
const applyingHistory = ref(false);

let overlayTimer: ReturnType<typeof setTimeout> | null = null;
let lastRememberAt = 0;

const previewWidth = computed(() => (viewport.value === 'mobile' ? '390px' : viewport.value === 'tablet' ? '768px' : '100%'));
const declaredSettings = computed(() => configuration.value?.settings ?? []);
const contentAreas = computed(() => configuration.value?.content_areas ?? []);
const templateParts = computed(() => configuration.value?.template_parts ?? []);
const locationRows = computed(() => configuration.value?.location_assignments ?? []);
const themeSettingsSections = computed(() => (configuration.value?.sections ?? []).filter((section) => section.key !== 'site_identity'));
const settingGroups = computed(() => {
    const declared = Array.isArray(configuration.value?.config?.settings)
        ? []
        : ((configuration.value?.config?.settings as { groups?: Array<{ key: string; name: string }> } | undefined)?.groups ?? []);
    const groups: Array<{ key: string; name: string; fields: SettingRow[] }> = [];
    const used = new Set<string>();
    for (const group of declared) {
        const fields = declaredSettings.value.filter((setting) => setting.group === group.key);
        fields.forEach((field) => used.add(field.key));
        if (fields.length) groups.push({ key: group.key, name: group.name, fields });
    }
    const leftovers = declaredSettings.value.filter((setting) => !used.has(setting.key));
    const byGroup = new Map<string, SettingRow[]>();
    for (const setting of leftovers) {
        const key = setting.group || 'general';
        byGroup.set(key, [...(byGroup.get(key) ?? []), setting]);
    }
    for (const [key, fields] of byGroup) {
        groups.push({
            key,
            name: key === 'general' ? 'General Settings' : key.replace(/[-_]/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
            fields,
        });
    }
    return groups;
});
const headerParts = computed(() => templateParts.value.filter((part) => (part.area ?? '').toLowerCase() === 'header'));
const footerParts = computed(() => templateParts.value.filter((part) => (part.area ?? '').toLowerCase() === 'footer'));
const otherParts = computed(() =>
    templateParts.value.filter((part) => !['header', 'footer'].includes((part.area ?? '').toLowerCase())),
);
const accordion = computed(() => {
    const items: Array<{ id: string; name: string; icon: typeof Settings }> = [{ id: 'identity', name: 'Site Identity', icon: Image }];
    for (const group of settingGroups.value) {
        items.push({ id: `settings:${group.key}`, name: group.name, icon: group.key === 'layout' ? PanelTop : Settings });
    }
    if (headerParts.value.length) items.push({ id: 'header', name: 'Header', icon: PanelTop });
    if (footerParts.value.length) items.push({ id: 'footer', name: 'Footer', icon: PanelTop });
    if (locationRows.value.length) items.push({ id: 'menus', name: 'Menus', icon: LayoutGrid });
    if (contentAreas.value.length) items.push({ id: 'areas', name: 'Content Areas', icon: LayoutGrid });
    if (otherParts.value.length) items.push({ id: 'parts', name: 'Template Parts', icon: Code2 });
    return items;
});
const dirty = computed(() => JSON.stringify(snapshot()) !== JSON.stringify(saved.value));
const canSave = computed(
    () =>
        dirty.value &&
        (advanced.value?.script != null || canManageThemeSettings.value ||
            canManageThemeLocations.value ||
            canManageThemeAreas.value ||
            canManageThemeParts.value ||
            canUpdateSettings.value ||
            canUpdateDesignSystem.value),
);
const previewSrc = computed(() => {
    if (!previewPath.value) return '';
    return previewPath.value;
});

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
        min: typeof definition.min === 'number' ? definition.min : undefined,
        max: typeof definition.max === 'number' ? definition.max : undefined,
        step: typeof definition.step === 'number' ? definition.step : undefined,
        placeholder: typeof definition.placeholder === 'string' ? definition.placeholder : null,
    };
}

function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
}

function snapshot(): DraftSnapshot {
    return {
        settings: clone({ ...settingsDraft }),
        script: advanced.value?.script ?? null,
        enabled: advanced.value?.enabled ?? true,
        identity: clone({ ...identityDraft }),
        locations: clone({ ...locationDraft }),
        areas: clone({ ...areaDraft }),
        parts: clone({ ...partDraft }),
        tokens: clone(tokensDraft.value),
        reading: clone({ ...readingDraft }),
    };
}

function applySnapshot(next: DraftSnapshot) {
    applyingHistory.value = true;
    Object.keys(settingsDraft).forEach((key) => delete settingsDraft[key]);
    Object.assign(settingsDraft, clone(next.settings));
    if (advanced.value) Object.assign(advanced.value, { script: next.script, enabled: next.enabled });
    identityDraft.site_name = next.identity.site_name;
    identityDraft.tagline = next.identity.tagline;
    identityDraft.logo_media_id = next.identity.logo_media_id;
    Object.keys(locationDraft).forEach((key) => delete locationDraft[key]);
    Object.assign(locationDraft, clone(next.locations));
    Object.keys(areaDraft).forEach((key) => delete areaDraft[key]);
    Object.assign(areaDraft, clone(next.areas));
    Object.keys(partDraft).forEach((key) => delete partDraft[key]);
    Object.assign(partDraft, clone(next.parts));
    tokensDraft.value = clone(next.tokens ?? {});
    readingDraft.homepage_display = next.reading?.homepage_display ?? 'latest_posts';
    readingDraft.posts_per_page = next.reading?.posts_per_page ?? 10;
    applyingHistory.value = false;
}

function remember() {
    if (applyingHistory.value) return;
    const now = Date.now();
    if (undoStack.value.length && now - lastRememberAt < 500) {
        lastRememberAt = now;
        return;
    }
    undoStack.value.push(snapshot());
    redoStack.value = [];
    lastRememberAt = now;
}

function undo() {
    const previous = undoStack.value.pop();
    if (!previous) return;
    redoStack.value.push(snapshot());
    applySnapshot(previous);
}

function redo() {
    const next = redoStack.value.pop();
    if (!next) return;
    undoStack.value.push(snapshot());
    applySnapshot(next);
}

function overlayPayload(): ThemeCustomizerOverlay {
    const settings: Record<string, unknown> = {};
    for (const setting of declaredSettings.value) {
        if (saved.value && JSON.stringify(settingsDraft[setting.key]) !== JSON.stringify(saved.value.settings[setting.key])) {
            settings[setting.key] = settingsDraft[setting.key];
        }
    }
    const identity: ThemeCustomizerOverlay['identity'] = {};
    if (saved.value) {
        if (identityDraft.site_name !== saved.value.identity.site_name) identity.site_name = identityDraft.site_name;
        if (identityDraft.tagline !== saved.value.identity.tagline) identity.tagline = identityDraft.tagline;
        if (identityDraft.logo_media_id !== saved.value.identity.logo_media_id) identity.logo_media_id = identityDraft.logo_media_id;
    }
    const locations: Record<string, string | null> = {};
    for (const [location, menuId] of Object.entries(locationDraft)) {
        if (!saved.value || saved.value.locations[location] !== menuId) locations[location] = menuId;
    }
    const areas: ThemeCustomizerOverlay['areas'] = {};
    for (const area of contentAreas.value) {
        const draft = areaDraft[area.key];
        const baseline = saved.value?.areas[area.key];
        if (!draft || !baseline) continue;
        const fieldsChanged = JSON.stringify(draft.fields) !== JSON.stringify(baseline.fields);
        if (draft.enabled !== baseline.enabled || fieldsChanged) {
            areas[area.key] = { is_enabled: draft.enabled, fields: draft.fields };
        }
    }
    const parts: ThemeCustomizerOverlay['parts'] = {};
    for (const part of templateParts.value) {
        const draft = partDraft[part.key];
        const baseline = saved.value?.parts[part.key];
        if (draft && baseline && JSON.stringify(draft) !== JSON.stringify(baseline)) {
            parts[part.key] = { settings: draft };
        }
    }
    const tokens = saved.value && JSON.stringify(tokensDraft.value) !== JSON.stringify(saved.value.tokens) ? tokensDraft.value : undefined;
    const cssChanged = saved.value && (settingsDraft[cssKey] !== saved.value.settings[cssKey] || (advanced.value?.enabled ?? true) !== saved.value.enabled);
    const customCss = cssChanged ? (advanced.value?.enabled === false ? '' : advancedCss.value) : undefined;
    return {
        settings,
        identity,
        locations,
        areas,
        parts,
        tokens,
        custom_css: customCss,
        files: Object.keys(fileDrafts.value).length ? fileDrafts.value : undefined,
    };
}

function onFileDrafts(files: Record<string, string>) {
    fileDrafts.value = files;
    schedulePreview();
}

function leaveCustomizer() {
    if (activeRail.value === 'Theme Files' && filesWorkspace.value && !filesWorkspace.value.confirmLeave()) return;
    if (dirty.value && saved.value && activeRail.value === 'Advanced' && !window.confirm('Discard unsaved changes and leave?')) return;
    router.visit(adminUrl('/themes'));
}

function seedFromConfiguration(payload: ThemeConfigurationPayload) {
    configuration.value = payload;
    for (const setting of payload.settings) {
        settingsDraft[setting.key] = setting.value ?? setting.definition.default ?? (setting.type === 'boolean' ? false : '');
    }
    for (const row of payload.location_assignments) {
        locationDraft[row.location] = row.menu_id;
    }
    for (const area of payload.content_areas) {
        const fields: Record<string, unknown> = {};
        for (const field of area.field_schema ?? []) {
            fields[field.key] = area.field_values?.[field.key] ?? field.default ?? (field.type === 'boolean' ? false : '');
        }
        areaDraft[area.key] = { enabled: area.is_enabled, fields };
    }
    for (const part of payload.template_parts) {
        const values: Record<string, unknown> = {};
        for (const field of part.settings_schema ?? []) {
            values[field.key] = part.settings_values?.[field.key] ?? field.default ?? (field.type === 'boolean' ? false : '');
        }
        partDraft[part.key] = values;
    }
    tokensDraft.value = clone(payload.tokens ?? {});
}

async function loadIdentity() {
    try {
        const [general, branding] = await Promise.all([getSettingsGroup('general'), getSettingsGroup('branding')]);
        const siteName = general.settings.find((setting) => setting.key === 'general.site_name')?.value;
        const tagline = general.settings.find((setting) => setting.key === 'general.tagline')?.value;
        const logo = branding.settings.find((setting) => setting.key === 'branding.logo_media_id')?.value;
        identityDraft.site_name = typeof siteName === 'string' ? siteName : '';
        identityDraft.tagline = typeof tagline === 'string' ? tagline : '';
        identityDraft.logo_media_id = typeof logo === 'string' && logo !== '' ? logo : null;
        try {
            const reading = await getSettingsGroup('reading');
            const display = reading.settings.find((setting) => setting.key === 'reading.homepage_display')?.value;
            const perPage = reading.settings.find((setting) => setting.key === 'reading.posts_per_page')?.value;
            readingDraft.homepage_display = typeof display === 'string' ? display : 'latest_posts';
            readingDraft.posts_per_page = typeof perPage === 'number' ? perPage : Number(perPage ?? 10) || 10;
        } catch {
            readingDraft.homepage_display = 'latest_posts';
            readingDraft.posts_per_page = 10;
        }
    } catch {
        identityDraft.site_name = theme.value?.name ?? '';
        identityDraft.tagline = '';
        identityDraft.logo_media_id = null;
    }
}

async function ensurePreview() {
    if (!theme.value) return;
    if (!theme.value.is_active && !previewToken.value && overlayPayload().custom_css === undefined) {
        previewPath.value = `${(theme.value.site_preview_path || `/theme-preview/${theme.value.id}`).replace(/\/$/, '')}/`;
        previewReady.value = true;
        previewKey.value += 1;
        return;
    }
    try {
        if (!previewToken.value) {
            const started = await startThemeCustomizerPreview(theme.value.id, overlayPayload());
            previewToken.value = started.token;
            previewPath.value = started.preview_path;
        } else {
            const updated = await updateThemeCustomizerPreview(theme.value.id, previewToken.value, overlayPayload());
            previewPath.value = updated.preview_path;
        }
        previewReady.value = true;
        previewKey.value += 1;
    } catch (err) {
        previewPath.value = theme.value.site_preview_path
            ? `${theme.value.site_preview_path.replace(/\/$/, '')}/?data=live`
            : `/theme-preview/${theme.value.id}/?data=live`;
        previewReady.value = true;
        previewKey.value += 1;
        error.value = err instanceof Error ? err.message : 'Live draft preview is unavailable; showing the saved theme.';
    }
}

function schedulePreview() {
    if (loading.value || applyingHistory.value) return;
    if (overlayTimer) clearTimeout(overlayTimer);
    overlayTimer = setTimeout(() => {
        void ensurePreview();
    }, 350);
}

async function load() {
    loading.value = true;
    error.value = '';
    try {
        theme.value = await getTheme(props.themeId);
        const payload = await getThemeConfiguration(props.themeId);
        seedFromConfiguration(payload);
        advanced.value = await themeAdvanced(props.themeId).catch(() => null);
        if (advanced.value) settingsDraft[cssKey] = advanced.value.css;
        await loadIdentity();
        if (canViewNavigation.value) {
            try {
                menus.value = (await listMenus({ sort: 'name', per_page: 100 })).items;
            } catch {
                menus.value = [];
            }
        }
        try {
            const [pageRows, postRows] = await Promise.all([
                listContents({ content_type: 'page', status: 'published', per_page: 100 }),
                listContents({ content_type: 'post', status: 'published', per_page: 20 }),
            ]);
            pages.value = pageRows.items;
            posts.value = postRows.items;
        } catch {
            pages.value = [];
            posts.value = [];
        }
        saved.value = snapshot();
        undoStack.value = [];
        redoStack.value = [];
        await ensurePreview();
        if (!openSection.value && accordion.value[0]) openSection.value = accordion.value[0].name;
    } catch (err) {
        error.value = err instanceof Error ? err.message : 'Unable to load this theme.';
    } finally {
        loading.value = false;
    }
}

function normalizeSettingValue(setting: SettingRow, value: unknown): unknown {
    if (setting.type === 'boolean' || setting.type === 'toggle') return Boolean(value);
    if (setting.type === 'number' || setting.type === 'slider') return value === '' || value === null ? null : Number(value);
    if (value === undefined) return setting.definition.default ?? '';
    return value;
}

async function save() {
    if (!theme.value || saving.value || !canSave.value || !saved.value) return;
    saving.value = true;
    message.value = '';
    error.value = '';
    try {
        const changes: Partial<AdvancedTheme> = {};
        if (advanced.value) {
            if (advanced.value.script !== saved.value.script) changes.script = advanced.value.script;
            if (advanced.value.enabled !== saved.value.enabled) changes.enabled = advanced.value.enabled;
            if (settingsDraft[cssKey] !== saved.value.settings[cssKey]) changes.css = advancedCss.value;
        }
        if (Object.keys(changes).length) {
            advanced.value = await themeAdvanced(theme.value.id, changes);
            settingsDraft[cssKey] = advanced.value.css;
            saved.value.settings[cssKey] = advanced.value.css;
            saved.value.script = advanced.value.script;
            saved.value.enabled = advanced.value.enabled;
            // Code-only saves should never require access to global settings.
            if (!dirty.value) {
                undoStack.value = [];
                redoStack.value = [];
                message.value = changes.script !== undefined ? 'Saved. Script remains an undeployed draft.' : 'Theme changes saved.';
                await ensurePreview();
                return;
            }
        }
        if (canUpdateSettings.value) {
            const general = await getSettingsGroup('general');
            const branding = await getSettingsGroup('branding');
            if (
                identityDraft.site_name !== saved.value.identity.site_name ||
                identityDraft.tagline !== saved.value.identity.tagline
            ) {
                const values = Object.fromEntries(
                    general.settings.filter((setting) => !setting.read_only).map((setting) => [setting.key, setting.value ?? null]),
                );
                values['general.site_name'] = identityDraft.site_name;
                values['general.tagline'] = identityDraft.tagline;
                await updateSettingsGroup('general', values);
            }
            if (identityDraft.logo_media_id !== saved.value.identity.logo_media_id) {
                const values = Object.fromEntries(
                    branding.settings.filter((setting) => !setting.read_only).map((setting) => [setting.key, setting.value ?? null]),
                );
                values['branding.logo_media_id'] = identityDraft.logo_media_id;
                await updateSettingsGroup('branding', values);
            }
            if (
                readingDraft.homepage_display !== saved.value.reading.homepage_display ||
                readingDraft.posts_per_page !== saved.value.reading.posts_per_page
            ) {
                const reading = await getSettingsGroup('reading');
                const values = Object.fromEntries(
                    reading.settings.filter((setting) => !setting.read_only).map((setting) => [setting.key, setting.value ?? null]),
                );
                values['reading.homepage_display'] = readingDraft.homepage_display;
                values['reading.posts_per_page'] = readingDraft.posts_per_page;
                await updateSettingsGroup('reading', values);
            }
        }

        if (canManageThemeSettings.value) {
            const dirtySettings: Record<string, unknown> = {};
            for (const setting of declaredSettings.value) {
                if (!(advanced.value && setting.key === cssKey) && JSON.stringify(settingsDraft[setting.key]) !== JSON.stringify(saved.value.settings[setting.key])) {
                    dirtySettings[setting.key] = normalizeSettingValue(setting, settingsDraft[setting.key]);
                }
            }
            if (Object.keys(dirtySettings).length) {
                await updateThemeSettings(theme.value.id, dirtySettings);
            }
        }

        if (canManageThemeLocations.value) {
            for (const row of locationRows.value) {
                const next = locationDraft[row.location] ?? null;
                if (next === (saved.value.locations[row.location] ?? null)) continue;
                if (next) await assignThemeLocation(theme.value.id, row.location, next);
                else await unassignThemeLocation(theme.value.id, row.location);
            }
        }

        if (canManageThemeAreas.value) {
            for (const area of contentAreas.value) {
                const draft = areaDraft[area.key];
                const baseline = saved.value.areas[area.key];
                if (!draft || !baseline) continue;
                const fieldsChanged = JSON.stringify(draft.fields) !== JSON.stringify(baseline.fields);
                if (draft.enabled === baseline.enabled && !fieldsChanged) continue;
                if (area.mode === 'fields') {
                    await updateThemeContentArea(theme.value.id, area.key, { fields: { ...draft.fields }, is_enabled: draft.enabled });
                } else {
                    await updateThemeContentArea(theme.value.id, area.key, { is_enabled: draft.enabled });
                }
            }
        }

        if (canManageThemeParts.value) {
            for (const part of templateParts.value) {
                if (part.type !== 'framework') continue;
                const draft = partDraft[part.key];
                const baseline = saved.value.parts[part.key];
                if (!draft || JSON.stringify(draft) === JSON.stringify(baseline)) continue;
                await updateThemeTemplatePartSettings(theme.value.id, part.key, { ...draft });
            }
        }

        if (canUpdateDesignSystem.value && JSON.stringify(tokensDraft.value) !== JSON.stringify(saved.value.tokens)) {
            await updateThemeDesignTokens(theme.value.id, tokensDraft.value);
        }

        const payload = await getThemeConfiguration(theme.value.id);
        seedFromConfiguration(payload);
        await loadIdentity();
        saved.value = snapshot();
        undoStack.value = [];
        redoStack.value = [];
        message.value = changes.script !== undefined ? 'Saved. Script remains an undeployed draft.' : 'Theme changes saved.';
        await ensurePreview();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Could not save theme changes.';
    } finally {
        saving.value = false;
    }
}

function discard() {
    if (!saved.value) return;
    remember();
    applySnapshot(saved.value);
    message.value = 'Unsaved changes discarded.';
}

function resetSetting(setting: SettingRow) {
    remember();
    settingsDraft[setting.key] = setting.definition.default ?? (setting.type === 'boolean' ? false : '');
}

function resetSettingKey(key: string) {
    const setting = declaredSettings.value.find((row) => row.key === key);
    if (setting) resetSetting(setting);
}

function resetThemeSection(section: ThemeSettingsSection) {
    remember();
    for (const key of section.fields) {
        const setting = declaredSettings.value.find((row) => row.key === key);
        if (setting) settingsDraft[setting.key] = setting.definition.default ?? (setting.type === 'boolean' ? false : '');
    }
    if (section.key === 'site_identity' && saved.value) {
        identityDraft.site_name = saved.value.identity.site_name;
        identityDraft.tagline = saved.value.identity.tagline;
        identityDraft.logo_media_id = saved.value.identity.logo_media_id;
    }
    if (['colors', 'typography', 'layout', 'buttons'].includes(section.key)) {
        const defaults = configuration.value?.token_defaults ?? {};
        for (const category of section.token_categories) {
            if (defaults[category]) tokensDraft.value = { ...tokensDraft.value, [category]: clone(defaults[category]) };
        }
    }
    if (section.key === 'menus' && saved.value) {
        Object.assign(locationDraft, clone(saved.value.locations));
    }
}

function restoreThemeDefaults() {
    remember();
    for (const setting of declaredSettings.value) {
        settingsDraft[setting.key] = setting.definition.default ?? (setting.type === 'boolean' ? false : '');
    }
    tokensDraft.value = clone(configuration.value?.token_defaults ?? tokensDraft.value);
}

function updateToken(category: string, key: string, value: unknown, breakpoint?: 'desktop' | 'tablet' | 'mobile') {
    const current = tokensDraft.value[category]?.[key] ?? { label: key, value: '' };
    if (breakpoint && breakpoint !== 'desktop' && category === 'typography') {
        const responsive = { ...((current.responsive as Record<string, unknown>) ?? {}) };
        responsive[breakpoint] = value && typeof value === 'object' ? { fontSize: (value as Record<string, string>).fontSize } : value;
        tokensDraft.value = {
            ...tokensDraft.value,
            [category]: {
                ...tokensDraft.value[category],
                [key]: { ...current, responsive },
            },
        };
        return;
    }
    tokensDraft.value = {
        ...tokensDraft.value,
        [category]: {
            ...tokensDraft.value[category],
            [key]: { ...current, value },
        },
    };
}

function onLogoConfirm(items: ContentMediaAssociation[]) {
    remember();
    identityDraft.logo_media_id = items[0]?.id ?? null;
    logoPickerOpen.value = false;
}

function openPreview() {
    window.open(theme.value?.is_active ? '/' : previewSrc.value || '/', '_blank', 'noopener');
}

function setRail(name: string) {
    if (activeRail.value === 'Theme Files' && name !== 'Theme Files' && filesWorkspace.value && !filesWorkspace.value.confirmLeave()) {
        return;
    }
    panelOpen.value = true;
    if (name === activeRail.value) return;
    activeRail.value = name;
    if (name === 'Theme Settings') openSection.value = themeSettingsSections.value[0]?.name ?? 'Site Identity';

}

watch(
    [settingsDraft, () => advanced.value?.enabled, identityDraft, locationDraft, areaDraft, partDraft, tokensDraft, readingDraft],
    () => schedulePreview(),
    { deep: true },
);

onMounted(() => {
    document.documentElement.classList.add('theme-customizer-open');
    void load();
});

onUnmounted(() => {
    document.documentElement.classList.remove('theme-customizer-open');
    if (overlayTimer) clearTimeout(overlayTimer);
    if (theme.value && previewToken.value) {
        void clearThemeCustomizerPreview(theme.value.id, previewToken.value);
    }
});
</script>

<template>
    <Head :title="`Customize ${theme?.name ?? 'Theme'}`" />
    <AppShell variant="header">
        <AppContent class="!m-0 !h-[100dvh] !min-h-0 !max-w-none !gap-0 !overflow-hidden !rounded-none">
            <div class="customizer flex min-h-0 flex-1 flex-col overflow-hidden bg-[#f8f7fb] text-[#111127]">
                <header class="editor-topbar z-20 flex h-14 shrink-0 items-center gap-2 bg-[#19142f] px-3 lg:gap-5 lg:px-5 text-white shadow-md">
                    <a :href="adminUrl('/themes')" class="flex shrink-0 items-center gap-3 text-[15px] font-semibold" @click.prevent="leaveCustomizer">
                        <BrandIcon class="size-8 rounded-[9px]" />
                        <span>Branble CMS</span>
                    </a>
                    <span class="h-7 w-px bg-white/25" />
                    <div class="shrink-0 text-sm font-medium">Theme Customizer</div>
                    <div class="ml-3 inline-flex h-10 min-w-[240px] items-center gap-2 rounded-lg bg-white px-3 text-left text-sm font-semibold text-[#16132a] shadow-sm">
                        <Palette class="size-4 text-violet-700" />
                        <span class="truncate">{{ theme?.name ?? 'Theme' }} ({{ theme?.is_active ? 'Active' : 'Installed' }})</span>
                        <ChevronDown class="ml-auto size-4 opacity-40" />
                    </div>
                    <div class="mx-auto flex h-10 items-center rounded-xl bg-white/10 p-1">
                        <button
                            v-for="device in [
                                { key: 'desktop', icon: Monitor },
                                { key: 'tablet', icon: Tablet },
                                { key: 'mobile', icon: Smartphone },
                            ]"
                            :key="device.key"
                            class="grid h-8 w-11 place-items-center rounded-md"
                            :class="viewport === device.key ? 'bg-violet-600 text-white' : 'text-white/70 hover:bg-white/10'"
                            :aria-label="`${device.key} preview`"
                            @click="viewport = device.key as 'desktop' | 'tablet' | 'mobile'"
                        >
                            <component :is="device.icon" class="size-[18px]" />
                        </button>
                    </div>
                    <div class="flex h-10 shrink-0 items-center overflow-hidden rounded-xl bg-white/10">
                        <button class="grid h-full w-11 place-items-center hover:bg-white/10" title="Undo" :disabled="!undoStack.length" @click="undo"><Undo2 class="size-4" /></button>
                        <button class="grid h-full w-11 place-items-center hover:bg-white/10" title="Redo" :disabled="!redoStack.length" @click="redo"><Redo2 class="size-4" /></button>
                    </div>
                    <button class="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-[#17142c] hover:bg-violet-50" @click="openPreview">
                        <ArrowUpRight class="size-4" />Preview Site
                    </button>
                    <button class="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-[#17142c] hover:bg-violet-50" @click="discard">
                        <RotateCcw class="size-4" />Reset
                    </button>
                    <button
                        class="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-gradient-to-r from-[#7f25f2] to-[#5910d8] px-4 text-sm font-semibold text-white shadow disabled:opacity-60"
                        :disabled="saving || !canSave"
                        @click="save"
                    >
                        <SlidersHorizontal class="size-4" />{{ saving ? 'Saving…' : dirty ? 'Save Changes' : 'Saved' }}
                    </button>
                </header>

                <div class="flex min-h-0 flex-1 overflow-hidden">
                    <nav class="flex w-[86px] shrink-0 flex-col items-center gap-1 overflow-y-auto [scrollbar-width:none] bg-gradient-to-b from-[#211a3b] to-[#17152e] px-1.5 py-3 text-white">
                        <button class="mb-3 grid size-10 place-items-center rounded-lg text-white/75 hover:bg-white/10" title="Close customizer" @click="leaveCustomizer">
                            <X class="size-5" />
                        </button>
                        <button
                            v-for="item in [
                                { name: 'Customize', icon: SlidersHorizontal },
                                { name: 'Theme Settings', icon: Settings },
                                { name: 'Theme Files', icon: Folder },
                                { name: 'Advanced', icon: Code2 },
                                { name: 'AI Agent', icon: Sparkles },
                            ]"
                            :key="item.name"
                            class="flex w-full shrink-0 flex-col items-center gap-1 rounded-lg px-1 py-3 text-[10px] font-medium leading-tight"
                            :aria-expanded="panelOpen && activeRail === item.name"
                            :class="panelOpen && activeRail === item.name ? 'bg-gradient-to-r from-[#8628f4] to-[#5d19d8] shadow-lg' : 'text-white/80 hover:bg-white/10'"
                            @click="setRail(item.name)"
                        >
                            <component :is="item.icon" class="size-5" />
                            <span class="text-center">{{ item.name }}</span>
                        </button>
                    </nav>

                    <ThemeAgentPanel
                        v-show="activeRail === 'AI Agent' && panelOpen"
                        :theme="theme"
                        @collapse="panelOpen = false"
                    />

                    <ThemeFilesWorkspace
                        v-if="activeRail === 'Theme Files'"
                        v-show="panelOpen"
                        @collapse="panelOpen = false"
                        ref="filesWorkspace"
                        :theme-id="themeId"
                        :can-update="canUpdateThemes"
                        :can-export="canExportThemes"
                        @close="leaveCustomizer"
                        @drafts="onFileDrafts"
                    />

                    <ThemeAdvancedPanel
                        v-else-if="activeRail === 'Advanced'"
                        v-show="panelOpen"
                        @collapse="panelOpen = false"
                        :theme="theme" :advanced="advanced" :css="advancedCss"
                        :baseline="saved" :can-edit="canManageThemeSettings" :busy="saving" :loading="loading"
                        @edit="editAdvanced" @save="save" @close="leaveCustomizer" @refresh="ensurePreview"
                    />
                    <CustomizerSidebar v-else-if="activeRail !== 'AI Agent'" v-show="panelOpen" @collapse="panelOpen = false" :title="activeRail" :theme="theme" :thumbnail="advanced?.thumbnail" @close="leaveCustomizer">
                            <CustomizePanelSkeleton v-if="loading" class="px-1" />
                            <p v-else-if="error && !configuration" class="rounded-2xl bg-red-50 p-3 text-[12px] text-red-700">{{ error }}</p>

                            <ThemeSettingsPanel
                                v-else-if="activeRail === 'Theme Settings'"
                                :sections="themeSettingsSections"
                                :settings="declaredSettings"
                                :settings-draft="settingsDraft"
                                :identity-draft="identityDraft"
                                :location-draft="locationDraft"
                                :location-rows="locationRows"
                                :menus="menus"
                                :content-areas="contentAreas"
                                :area-draft="areaDraft"
                                :template-parts="templateParts"
                                :part-draft="partDraft"
                                :tokens="tokensDraft"
                                :token-defaults="configuration?.token_defaults ?? {}"
                                :viewport="viewport"
                                :pages="pages"
                                :posts="posts"
                                :reading="readingDraft"
                                :orphaned="configuration?.orphaned_settings ?? []"
                                :compatibility="configuration?.compatibility ?? {}"
                                :can-update-settings="canUpdateSettings"
                                :can-manage-theme-settings="canManageThemeSettings"
                                :can-manage-theme-locations="canManageThemeLocations"
                                :can-manage-theme-areas="canManageThemeAreas"
                                :can-manage-theme-parts="canManageThemeParts"
                                :can-update-design-system="canUpdateDesignSystem"
                                :theme-id="themeId"
                                @remember="remember"
                                @update-setting="(key, value) => (settingsDraft[key] = value)"
                                @reset-setting="resetSettingKey"
                                @reset-section="resetThemeSection"
                                @restore-defaults="restoreThemeDefaults"
                                @update-identity="(patch) => Object.assign(identityDraft, patch)"
                                @pick-logo="logoPickerOpen = true"
                                @update-location="(location, menuId) => (locationDraft[location] = menuId)"
                                @update-area="(key, patch) => { if (patch.enabled !== undefined) areaDraft[key].enabled = patch.enabled; if (patch.fields) areaDraft[key].fields = patch.fields; }"
                                @update-part="(key, field, value) => (partDraft[key][field] = value)"
                                @update-token="updateToken"
                                @update-reading="(patch) => Object.assign(readingDraft, patch)"
                            />

                            <section v-else class="space-y-2">
                                <CustomizerSection
                                    v-for="section in accordion"
                                    :key="section.id"
                                    :title="section.name"
                                    :icon="section.icon"
                                    :expanded="openSection === section.name"
                                    @toggle="openSection = openSection === section.name ? '' : section.name"
                                >
                                    <div class="space-y-3">
                                        <template v-if="section.id === 'identity'">
                                            <label class="block px-2 text-[13px] font-semibold text-[#232136]">
                                                Site Title
                                                <input
                                                    class="mt-1.5 h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-3 text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                                                    :value="identityDraft.site_name"
                                                    :disabled="!canUpdateSettings"
                                                    @focus="remember"
                                                    @input="identityDraft.site_name = ($event.target as HTMLInputElement).value"
                                                />
                                            </label>
                                            <label class="block px-2 text-[13px] font-semibold text-[#232136]">
                                                Tagline
                                                <textarea
                                                    class="mt-1.5 min-h-16 w-full rounded-xl border-0 bg-[#f4f2f8] p-3 text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                                                    :value="identityDraft.tagline"
                                                    :disabled="!canUpdateSettings"
                                                    @focus="remember"
                                                    @input="identityDraft.tagline = ($event.target as HTMLTextAreaElement).value"
                                                />
                                            </label>
                                            <div class="space-y-2 px-2">
                                                <p class="text-[13px] font-semibold text-[#232136]">Logo</p>
                                                <div v-if="identityDraft.logo_media_id" class="flex items-center gap-2 rounded-2xl bg-[#f6f4fa] p-2">
                                                    <img :src="mediaFileUrl(identityDraft.logo_media_id)" alt="Site logo" class="h-10 w-10 rounded-xl object-contain" />
                                                    <button class="text-[11px] font-semibold text-violet-700" :disabled="!canUpdateSettings" @click="logoPickerOpen = true">Change</button>
                                                    <button class="text-[11px] text-[#6d687c]" :disabled="!canUpdateSettings" @click="remember(); identityDraft.logo_media_id = null">Remove</button>
                                                </div>
                                                <button v-else class="h-10 rounded-xl bg-[#f4f2f8] px-3 text-[12px] font-semibold" :disabled="!canUpdateSettings" @click="logoPickerOpen = true">Select Logo</button>
                                            </div>
                                        </template>

                                        <template v-else-if="section.id.startsWith('settings:')">
                                            <div v-for="setting in settingGroups.find((group) => `settings:${group.key}` === section.id)?.fields ?? []" :key="setting.key" class="space-y-1 px-2">
                                                <ThemeFieldControl
                                                    :field="fieldDefinition(setting)"
                                                    :model-value="settingsDraft[setting.key]"
                                                    :disabled="!canManageThemeSettings"
                                                    @update:model-value="remember(); settingsDraft[setting.key] = $event"
                                                />
                                                <button class="text-[10px] font-medium text-[#8a84a0] hover:text-violet-700" :disabled="!canManageThemeSettings" @click="resetSetting(setting)">Reset to default</button>
                                            </div>
                                        </template>

                                        <template v-else-if="section.id === 'header' || section.id === 'footer' || section.id === 'parts'">
                                            <div
                                                v-for="part in section.id === 'header' ? headerParts : section.id === 'footer' ? footerParts : otherParts"
                                                :key="part.key"
                                                class="space-y-2 rounded-2xl bg-[#f7f5fb] p-3"
                                            >
                                                <div class="flex items-center justify-between gap-2">
                                                    <p class="text-[12px] font-bold">{{ part.name }}</p>
                                                    <span class="text-[10px] uppercase tracking-wide text-[#8a859f]">{{ part.type }}</span>
                                                </div>
                                                <p v-if="part.description" class="text-[11px] leading-4 text-[#8a84a0]">{{ part.description }}</p>
                                                <template v-if="part.type === 'framework'">
                                                    <ThemeFieldControl
                                                        v-for="field in part.settings_schema ?? []"
                                                        :key="field.key"
                                                        :field="field"
                                                        :model-value="partDraft[part.key]?.[field.key]"
                                                        :disabled="!canManageThemeParts"
                                                        @update:model-value="remember(); partDraft[part.key][field.key] = $event"
                                                    />
                                                    <p v-if="!(part.settings_schema ?? []).length" class="text-[11px] text-[#8a84a0]">This part has no editable settings.</p>
                                                </template>
                                                <a
                                                    v-else-if="developerMode && part.document_id"
                                                    class="inline-flex text-[11px] font-semibold text-violet-700"
                                                    :href="adminUrl(`/builder/${part.document_id}/edit`)"
                                                >
                                                    Edit in Theme Builder
                                                </a>
                                            </div>
                                        </template>

                                        <template v-else-if="section.id === 'menus'">
                                            <label v-for="row in locationRows" :key="row.location" class="block px-2 text-[13px] font-semibold text-[#232136]">
                                                {{ row.name || row.location }}
                                                <select
                                                    class="mt-1.5 h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-3 text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                                                    :value="locationDraft[row.location] ?? ''"
                                                    :disabled="!canManageThemeLocations"
                                                    @change="remember(); locationDraft[row.location] = ($event.target as HTMLSelectElement).value || null"
                                                >
                                                    <option value="">— Unassigned —</option>
                                                    <option v-for="menu in menus" :key="menu.id" :value="menu.id">{{ menu.name }}</option>
                                                </select>
                                            </label>
                                            <a class="px-2 text-[11px] font-semibold text-violet-700" :href="adminUrl('/navigation')">Open Navigation Manager</a>
                                        </template>

                                        <template v-else-if="section.id === 'areas'">
                                            <div v-for="area in contentAreas" :key="area.key" class="space-y-2 rounded-2xl bg-[#f7f5fb] p-3">
                                                <div class="flex items-center justify-between gap-2">
                                                    <p class="text-[12px] font-bold">{{ area.name }}</p>
                                                    <button
                                                        type="button"
                                                        role="switch"
                                                        class="relative h-6 w-11 shrink-0 rounded-full transition"
                                                        :class="areaDraft[area.key]?.enabled ? 'bg-violet-600' : 'bg-[#ddd8ea]'"
                                                        :disabled="!canManageThemeAreas"
                                                        @click="remember(); areaDraft[area.key].enabled = !areaDraft[area.key].enabled"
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
                                                        @update:model-value="remember(); areaDraft[area.key].fields[field.key] = $event"
                                                    />
                                                </template>
                                                <a
                                                    v-else-if="developerMode && area.document_id"
                                                    class="inline-flex text-[11px] font-semibold text-violet-700"
                                                    :href="adminUrl(`/builder/${area.document_id}/edit`)"
                                                >
                                                    Edit composition in Builder
                                                </a>
                                                <a v-else class="inline-flex text-[11px] font-semibold text-violet-700" :href="adminUrl(`/themes/${themeId}/content-areas`)">
                                                    Open Content Areas
                                                </a>
                                            </div>
                                        </template>
                                    </div>
                                </CustomizerSection>
                            </section>
                    </CustomizerSidebar>

                    <main v-if="activeRail !== 'Theme Files' || !panelOpen" class="customizer-preview relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[#eceaf3]">
                        <div v-if="message || error" class="absolute right-5 top-4 z-40 rounded-2xl bg-white px-4 py-2 text-sm shadow-[0_8px_24px_rgba(28,20,48,.12)]" @click="message = ''; error = ''">
                            <span>{{ message || error }}</span>
                            <button class="ml-3 text-[#807b8e]">×</button>
                        </div>
                        <div class="flex h-full items-stretch justify-center overflow-hidden p-0">
                            <iframe
                                v-if="previewReady && previewSrc"
                                :key="previewKey"
                                title="Theme customizer preview"
                                class="h-full border-0 bg-white shadow-[0_0_20px_rgba(28,20,48,.12)]"
                                :style="{ width: previewWidth, maxWidth: '100%' }"
                                :src="previewSrc"
                            />
                            <div v-else class="grid h-full w-full place-items-center text-sm text-[#6d687c]">Loading theme preview…</div>
                        </div>
                    </main>
                </div>
            </div>
        </AppContent>
    </AppShell>
    <MediaPicker :open="logoPickerOpen" :multiple="false" :selected="identityDraft.logo_media_id ? [{ id: identityDraft.logo_media_id, role: 'attachment', sort_order: 0 }] : []" @update:open="logoPickerOpen = $event" @confirm="onLogoConfirm" />
</template>

<style>
html.theme-customizer-open,
html.theme-customizer-open body,
html.theme-customizer-open #app {
    height: 100dvh;
    max-height: 100dvh;
    overflow: hidden;
}

html.theme-customizer-open #app > div {
    height: 100dvh;
    max-height: 100dvh;
    min-height: 0;
    overflow: hidden;
}

html.theme-customizer-open .customizer-preview iframe {
    overflow: auto;
}
</style>
