<script setup lang="ts">
import { useDeveloperMode } from '@/composables/useDeveloperMode';

/**
 * General website settings.
 * Visual design is locked — wire behaviour without changing layout or styling.
 * Reuses ConfirmDialog and DropdownMenu introduced for Posts and Pages.
 */
import InputError from '@/components/InputError.vue';
import MediaPicker from '@/components/media/MediaPicker.vue';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import type { SelectOption } from '@/components/ui/select';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { getMedia, mediaFileUrl } from '@/lib/media-api';
import { batchSettings, getSettingsGroup } from '@/lib/settings-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { SharedData } from '@/types';
import type { ContentMediaAssociation } from '@/types/media';
import type { SettingMediaSummary, SettingsGroup } from '@/types/settings';
import { Head, router, usePage } from '@inertiajs/vue3';
import {
    Activity,
    ExternalLink,
    FileText,
    Globe2,
    Image as ImageIcon,
    Info,
    LayoutGrid,
    Newspaper,
    RotateCcw,
    Save,
    Search,
    Settings,
    Sparkles,
    Trash2,
    Upload,
} from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import SettingsSelect from '@/components/website-settings/SettingsSelect.vue';
import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';
import { categories } from './categories';

const developerMode = useDeveloperMode();
const { canViewSettings, canUpdateSettings, canManageSettings, canViewContent, canViewMedia, canViewDesignSystem } = useCmsPermissions();
const page = usePage<SharedData>();
const siteUrl = computed(() => page.props.cms?.site_url ?? '/');
const adminEmail = computed(() => page.props.auth.user?.email ?? '');
const runtimeName = computed(() => page.props.cms?.runtime_label ?? 'Laravel PHP');
const cmsVersion = computed(() => page.props.cms?.version || '1.0.0');
const environmentLabel = computed(() => page.props.cms?.environment || 'Production');

const loading = ref(true);
const saving = ref(false);
const resetting = ref(false);
const forbidden = ref(false);
const error = ref('');
const flash = ref('');
const errors = ref<Record<string, string>>({});
const generalGroup = ref<SettingsGroup | null>(null);
const brandingGroup = ref<SettingsGroup | null>(null);
const values = ref<Record<string, unknown>>({});
const brandValues = ref<Record<string, unknown>>({});
const mediaMeta = ref<Record<string, SettingMediaSummary | null>>({});
const logoPickerOpen = ref(false);
const faviconPickerOpen = ref(false);
const resetConfirmOpen = ref(false);
const snapshot = ref('');
const searchQuery = ref('');
const searchOpen = ref(false);
const searchIndex = ref(0);
const searchRoot = ref<HTMLElement | null>(null);

type SearchHit = { label: string; href: string; icon: typeof Settings; keywords: string };
type SelectChoice = { value: string; label: string };

const localeOptions: SelectChoice[] = [
    { value: 'en', label: 'English (en)' },
    { value: 'en_US', label: 'English (United States)' },
    { value: 'en_GB', label: 'English (United Kingdom)' },
    { value: 'fr', label: 'French (fr)' },
    { value: 'es', label: 'Spanish (es)' },
];
const timezoneOptions: SelectChoice[] = [
    { value: 'Africa/Lagos', label: '(UTC+01:00) Lagos' },
    { value: 'UTC', label: '(UTC+00:00) UTC' },
    { value: 'Europe/London', label: '(UTC+00:00) London' },
    { value: 'America/New_York', label: '(UTC-05:00) New York' },
    { value: 'Asia/Dubai', label: '(UTC+04:00) Dubai' },
];
const dateFormatOptions: SelectChoice[] = [
    { value: 'M j, Y', label: 'Jan 10, 2026' },
    { value: 'F j, Y', label: 'January 10, 2026' },
    { value: 'Y-m-d', label: '2026-01-10' },
    { value: 'd/m/Y', label: '10/01/2026' },
];
const timeFormatOptions: SelectChoice[] = [
    { value: 'g:i A', label: '10:34 AM' },
    { value: 'H:i', label: '10:34' },
    { value: 'h:i A', label: '10:34 AM (12-hour)' },
];
const weekOptions: SelectChoice[] = [
    { value: 'Monday', label: 'Monday' },
    { value: 'Sunday', label: 'Sunday' },
    { value: 'Saturday', label: 'Saturday' },
];
const categoryKeywords: Record<string, string> = {
    General: 'site name tagline url email language timezone date time week logo favicon',
    'Writing & Publishing': 'writing publishing defaults formats',
    Reading: 'homepage posts reading display',
    Permalinks: 'permalinks urls slugs',
    Media: 'uploads images storage sizes',
    Discussion: 'comments moderation spam',
    SEO: 'metadata sitemap indexing robots',
    Email: 'smtp mail notifications',
    Integrations: 'api webhooks services',
    'Runtime & System': 'runtime cache queue backups php',
};

const settingMap = computed(() => Object.fromEntries((generalGroup.value?.settings ?? []).map((setting) => [setting.key, setting])));
const logoId = computed(() => String(brandValues.value['branding.logo_media_id'] ?? '') || null);
const faviconId = computed(() => String(brandValues.value['branding.favicon_media_id'] ?? '') || null);
const formState = computed(() => JSON.stringify({ values: values.value, brandValues: brandValues.value }));
const isDirty = computed(() => snapshot.value !== '' && snapshot.value !== formState.value);
useUnsavedChanges(isDirty);

const searchHits = computed<SearchHit[]>(() => {
    const hits: SearchHit[] = categories.map((category) => ({
        label: category.name,
        href: category.href,
        icon: category.icon,
        keywords: `${category.name} ${categoryKeywords[category.name] ?? ''}`,
    }));
    hits.unshift({ label: 'Dashboard', href: '/dashboard', icon: LayoutGrid, keywords: 'dashboard home' });
    if (canViewContent.value) {
        hits.push(
            { label: 'Posts', href: '/content?type=post', icon: Newspaper, keywords: 'posts blog articles' },
            { label: 'Pages', href: '/content?type=page', icon: FileText, keywords: 'pages' },
        );
    }
    if (canViewMedia.value) {
        hits.push({ label: 'Media Library', href: '/media', icon: ImageIcon, keywords: 'media library images files uploads' });
    }
    hits.push({ label: 'Activity', href: '/activity', icon: Activity, keywords: 'activity logs notifications' });
    if (developerMode.value && canViewDesignSystem.value) {
        hits.push({ label: 'Design System', href: '/builder/design-system', icon: Sparkles, keywords: 'design tools theme tokens' });
    }
    return hits;
});
const filteredSearch = computed(() => {
    const query = searchQuery.value.trim().toLowerCase();
    if (!query) return [];
    return searchHits.value.filter((hit) => `${hit.label} ${hit.keywords}`.toLowerCase().includes(query)).slice(0, 8);
});
watch(filteredSearch, () => {
    searchIndex.value = 0;
});

function valueFor(key: string, fallback = ''): string {
    const value = values.value[key];
    return value === null || value === undefined || value === '' ? fallback : String(value);
}

function setValue(key: string, value: string) {
    values.value = { ...values.value, [key]: value };
    clearFieldError(key);
}

function clearFieldError(key: string) {
    if (!errors.value[key]) return;
    const next = { ...errors.value };
    delete next[key];
    errors.value = next;
}

function selectOptions(key: string, presets: SelectChoice[], fallback: string): SelectOption[] {
    const current = valueFor(key, fallback);
    if (current && !presets.some((option) => option.value === current)) {
        return [{ value: current, label: current }, ...presets];
    }
    return presets;
}

function isHttpUrl(value: string): boolean {
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
}

function isImageMime(mime?: string | null): boolean {
    return !mime || mime.toLowerCase().startsWith('image/');
}

function validateForm(): boolean {
    const next: Record<string, string> = {};
    const name = valueFor('general.site_name').trim();
    const url = valueFor('general.site_url').trim();
    const email = valueFor('general.admin_email').trim();
    const tagline = valueFor('general.tagline').trim();
    const week = valueFor('general.week_starts_on', 'Monday');
    if (!name) next['general.site_name'] = 'Site name is required.';
    else if (name.length > 191) next['general.site_name'] = 'Site name must be 191 characters or fewer.';
    if (!url) next['general.site_url'] = 'Site URL is required.';
    else if (!isHttpUrl(url)) next['general.site_url'] = 'Enter a valid URL starting with http:// or https://.';
    if (!email) next['general.admin_email'] = 'Administrator email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next['general.admin_email'] = 'Enter a valid email address.';
    if (tagline.length > 255) next['general.tagline'] = 'Tagline must be 255 characters or fewer.';
    if (!weekOptions.some((option) => option.value === week)) next['general.week_starts_on'] = 'Choose Monday, Sunday, or Saturday.';
    for (const key of ['branding.logo_media_id', 'branding.favicon_media_id'] as const) {
        const meta = mediaMeta.value[key];
        if (meta?.visibility && meta.visibility !== 'public') {
            next[key] = 'Choose a public image so it can appear on the website.';
        }
    }
    errors.value = next;
    if (Object.keys(next).length > 0) {
        error.value = 'Please correct the highlighted fields.';
        return false;
    }
    return true;
}

function groupPayload(group: SettingsGroup, source: Record<string, unknown>) {
    return Object.fromEntries(
        group.settings
            .filter((setting) => !setting.read_only && !setting.sensitive)
            .map((setting) => {
                let value = source[setting.key] ?? null;
                if (typeof value === 'string') {
                    value = value.trim();
                    if ((setting.type === 'url' || setting.type === 'email') && value === '') value = null;
                }
                return [setting.key, value];
            }),
    );
}

function applyGroups(general: SettingsGroup, branding: SettingsGroup) {
    generalGroup.value = general;
    brandingGroup.value = branding;
    values.value = Object.fromEntries(general.settings.map((setting) => [setting.key, setting.value ?? null]));
    if (!String(values.value['general.site_url'] ?? '').trim()) {
        const fallbackUrl = siteUrl.value && siteUrl.value !== '/' ? siteUrl.value : window.location.origin;
        values.value['general.site_url'] = fallbackUrl;
    }
    if (!String(values.value['general.admin_email'] ?? '').trim() && adminEmail.value) {
        values.value['general.admin_email'] = adminEmail.value;
    }
    brandValues.value = Object.fromEntries(branding.settings.map((setting) => [setting.key, setting.value ?? null]));
    mediaMeta.value = Object.fromEntries(
        branding.settings.filter((setting) => setting.type === 'media_uuid').map((setting) => [setting.key, setting.media ?? null]),
    );
    snapshot.value = formState.value;
}

async function hydrateMediaVisibility() {
    const keys = ['branding.logo_media_id', 'branding.favicon_media_id'] as const;
    const next = { ...mediaMeta.value };
    await Promise.all(
        keys.map(async (key) => {
            const id = String(brandValues.value[key] ?? '');
            if (!id) return;
            try {
                const item = await getMedia(id);
                next[key] = {
                    id,
                    title: item.title ?? next[key]?.title ?? null,
                    mime_type: item.mime_type || next[key]?.mime_type || 'image/png',
                    category: String(item.category || next[key]?.category || 'image'),
                    visibility: item.visibility ? String(item.visibility) : undefined,
                };
            } catch {
                // Keep the saved summary when the media record cannot be loaded.
            }
        }),
    );
    mediaMeta.value = next;
}

async function load() {
    loading.value = true;
    error.value = '';
    forbidden.value = false;
    if (!canViewSettings.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    try {
        const [general, branding] = await Promise.all([getSettingsGroup('general'), getSettingsGroup('branding')]);
        applyGroups(general, branding);
        await hydrateMediaVisibility();
        snapshot.value = formState.value;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
        else error.value = err instanceof ApiClientError ? err.message : 'Unable to load general settings.';
    } finally {
        loading.value = false;
    }
}

function selectedMedia(id: string | null): ContentMediaAssociation[] {
    if (!id) return [];
    const key = id === logoId.value ? 'branding.logo_media_id' : 'branding.favicon_media_id';
    const meta = mediaMeta.value[key];
    return [{ id, role: 'attachment', sort_order: 0, mime_type: meta?.mime_type, title: meta?.title ?? undefined }];
}

async function onMediaConfirm(key: string, items: ContentMediaAssociation[]) {
    const media = items[0];
    if (media && !isImageMime(media.mime_type)) {
        errors.value = { ...errors.value, [key]: 'Choose a PNG, SVG, WebP, or ICO image.' };
        error.value = 'Choose a PNG, SVG, WebP, or ICO image.';
        return;
    }
    let visibility = media?.visibility;
    if (media?.id && !visibility) {
        try {
            visibility = (await getMedia(media.id)).visibility;
        } catch {
            visibility = undefined;
        }
    }
    brandValues.value = { ...brandValues.value, [key]: media?.id ?? null };
    mediaMeta.value = {
        ...mediaMeta.value,
        [key]: media
            ? {
                  id: media.id,
                  title: media.title ?? null,
                  mime_type: media.mime_type ?? 'image/png',
                  category: 'image',
                  visibility: visibility ? String(visibility) : undefined,
              }
            : null,
    };
    if (visibility && visibility !== 'public') {
        errors.value = { ...errors.value, [key]: 'Choose a public image so it can appear on the website.' };
        error.value = 'Choose a public image so it can appear on the website.';
    } else {
        clearFieldError(key);
    }
    if (key === 'branding.logo_media_id') logoPickerOpen.value = false;
    else faviconPickerOpen.value = false;
}

function removeMedia(key: string) {
    brandValues.value = { ...brandValues.value, [key]: null };
    mediaMeta.value = { ...mediaMeta.value, [key]: null };
}

async function save() {
    if (!canUpdateSettings.value || !generalGroup.value || !brandingGroup.value) return;
    error.value = '';
    flash.value = '';
    if (!validateForm()) return;
    saving.value = true;
    errors.value = {};
    try {
        const result = await batchSettings({
            general: groupPayload(generalGroup.value, values.value),
            branding: groupPayload(brandingGroup.value, brandValues.value),
        });
        applyGroups(result.general, result.branding);
        await hydrateMediaVisibility();
        snapshot.value = formState.value;
        flash.value = 'Settings saved.';
        toast.success(flash.value);
        void router.reload({ only: ['cms'] });
    } catch (err) {
        if (err instanceof ApiClientError) {
            errors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else error.value = 'Unable to save settings.';
        notifyApiError(err, { fallback: 'Unable to save settings.', dedupeKey: 'general-settings-save' });
    } finally {
        saving.value = false;
    }
}

async function discard() {
    if (generalGroup.value && brandingGroup.value) applyGroups(generalGroup.value, brandingGroup.value);
    await hydrateMediaVisibility();
    snapshot.value = formState.value;
    errors.value = {};
    error.value = '';
    flash.value = '';
}

function requestReset() {
    if (!canManageSettings.value || resetting.value || !generalGroup.value || !brandingGroup.value) return;
    resetConfirmOpen.value = true;
}

async function resetDefaults() {
    if (!canManageSettings.value || !generalGroup.value || !brandingGroup.value) return;
    resetting.value = true;
    error.value = '';
    flash.value = '';
    try {
        await batchSettings({ general: {}, branding: {} }, true);
        await load();
        flash.value = 'Settings reset to defaults.';
        toast.success(flash.value);
        resetConfirmOpen.value = false;
        void router.reload({ only: ['cms'] });
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to reset settings.';
        notifyApiError(err, { fallback: 'Unable to reset settings.', dedupeKey: 'general-settings-reset' });
    } finally {
        resetting.value = false;
    }
}

function openHit(hit: SearchHit) {
    searchOpen.value = false;

    router.visit(adminUrl(hit.href));
}

function onSearchKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') {
        event.preventDefault();
        searchOpen.value = true;
        searchIndex.value = Math.min(searchIndex.value + 1, Math.max(filteredSearch.value.length - 1, 0));
        return;
    }
    if (event.key === 'ArrowUp') {
        event.preventDefault();
        searchIndex.value = Math.max(searchIndex.value - 1, 0);
        return;
    }
    if (event.key === 'Escape') {
        searchOpen.value = false;
        return;
    }
    if (event.key === 'Enter') {
        event.preventDefault();
        const hit = filteredSearch.value[searchIndex.value] ?? filteredSearch.value[0];
        if (hit) openHit(hit);
    }
}

function onDocumentPointer(event: MouseEvent) {
    if (!searchRoot.value?.contains(event.target as Node)) searchOpen.value = false;
}

onMounted(() => {
    void load();
    document.addEventListener('pointerdown', onDocumentPointer);
});
onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', onDocumentPointer);
});
</script>

<template>
    <Head title="General settings" />
    <AppLayout>
        <div class="general-settings-page settings-editor text-[#171626]">
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading title="General" description="Basic website information and system preferences." />

                <div ref="searchRoot" class="relative mb-5 max-w-[500px] flex-1">
                    <label class="settings-surface flex h-10 w-full items-center gap-3 rounded-[10px] bg-white px-3.5 text-slate-500"
                        ><Search class="size-[18px]" /><Input
                            v-model="searchQuery"
                            placeholder="Search settings..."
                            aria-label="Search settings"
                            class="h-auto w-full border-0 bg-transparent p-0 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:ring-0"
                            @focus="searchOpen = true"
                            @keydown="onSearchKeydown"
                    /></label>
                    <div
                        v-if="searchOpen && searchQuery.trim()"
                        class="absolute left-0 top-[calc(100%+6px)] z-40 max-h-80 w-full overflow-auto rounded-[12px] bg-white p-1.5 shadow-[0_8px_24px_rgba(36,24,68,.08)]"
                    >
                        <button
                            v-for="(hit, index) in filteredSearch"
                            :key="`${hit.label}-${hit.href ?? 'soon'}`"
                            type="button"
                            class="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] font-semibold text-[#18172c] hover:bg-[#f6f1ff]"
                            :class="index === searchIndex && 'bg-[#f6f1ff]'"
                            @mousedown.prevent="openHit(hit)"
                        >
                            <component :is="hit.icon" class="size-[18px] shrink-0 text-violet-700" />{{ hit.label }}
                        </button>
                        <p v-if="filteredSearch.length === 0" class="px-3 py-2 text-[13px] text-[#4c4961]">No matching pages</p>
                    </div>
                </div>

                <div v-if="forbidden" class="rounded-xl bg-amber-50 p-6 text-sm text-amber-900">
                    You do not have permission to view website settings.
                </div>
                <div v-else class="general-settings-layout grid items-stretch gap-4 xl:grid-cols-[268px_minmax(0,1.62fr)_minmax(360px,1fr)]">
                    <SettingsNav active="General" :loading="loading" />

                    <section class="space-y-3.5">
                        <article class="settings-surface rounded-[14px] bg-white p-4">
                            <header class="mb-4 flex items-center gap-3">
                                <span class="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700"
                                    ><Info class="size-6"
                                /></span>
                                <div>
                                    <h2 class="text-[18px] font-extrabold leading-5 tracking-tight text-[#141427]">Site Information</h2>
                                    <p class="mt-0.5 text-[13px] leading-4 text-[#25243b]">
                                        Set your site's basic details, identity, and administrative contact.
                                    </p>
                                </div>
                            </header>
                            <div class="space-y-2">
                                <div
                                    v-for="field in [
                                        { key: 'general.site_name', label: 'Site Name', required: true },
                                        { key: 'general.tagline', label: 'Tagline', required: false },
                                        { key: 'general.site_url', label: 'Site URL', required: true },
                                        { key: 'general.admin_email', label: 'Administrator Email', required: true },
                                    ]"
                                    :key="field.key"
                                    class="grid grid-cols-[minmax(150px,0.55fr)_minmax(0,1fr)] items-center gap-3"
                                >
                                    <label :for="field.key" class="text-[13px] font-semibold text-[#17172b]"
                                        >{{ field.label }} <span v-if="field.required" class="text-red-600">*</span></label
                                    >
                                    <div>
                                        <Input
                                            :id="field.key"
                                            :type="field.key === 'general.site_url' ? 'url' : field.key === 'general.admin_email' ? 'email' : 'text'"
                                            :model-value="valueFor(field.key)"
                                            :disabled="!canUpdateSettings || !!settingMap[field.key]?.read_only"
                                            class="h-[37px] rounded-[9px] border-0 bg-[var(--admin-control-fill)] px-3 text-[13px] shadow-none hover:bg-[var(--admin-control-fill-hover)] focus-visible:ring-violet-300"
                                            @update:model-value="setValue(field.key, String($event))"
                                        /><InputError :message="errors[field.key]" />
                                    </div>
                                </div>
                            </div>
                        </article>

                        <article class="settings-surface rounded-[14px] bg-white p-4">
                            <header class="mb-4 flex items-center gap-3">
                                <span class="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700"
                                    ><Globe2 class="size-6"
                                /></span>
                                <div>
                                    <h2 class="text-[18px] font-extrabold leading-5 tracking-tight text-[#141427]">Localization</h2>
                                    <p class="mt-0.5 text-[13px] leading-4 text-[#25243b]">
                                        Configure your site's language, timezone and date/time formats.
                                    </p>
                                </div>
                            </header>
                            <div class="space-y-2">
                                <div
                                    v-for="field in [
                                        { key: 'general.locale', label: 'Language', options: localeOptions, fallback: 'en' },
                                        { key: 'general.timezone', label: 'Timezone', options: timezoneOptions, fallback: 'UTC' },
                                        { key: 'general.date_format', label: 'Date Format', options: dateFormatOptions, fallback: 'Y-m-d' },
                                        { key: 'general.time_format', label: 'Time Format', options: timeFormatOptions, fallback: 'H:i' },
                                        { key: 'general.week_starts_on', label: 'Week Starts On', options: weekOptions, fallback: 'Monday' },
                                    ]"
                                    :key="field.key"
                                    class="grid grid-cols-[minmax(150px,0.55fr)_minmax(0,1fr)] items-center gap-3"
                                >
                                    <label
                                        :for="field.key === 'general.week_starts_on' ? 'week-start' : field.key"
                                        class="text-[13px] font-semibold"
                                        >{{ field.label }}</label
                                    >
                                    <div class="min-w-0 [&>div]:flex [&>div]:w-full">
                                        <SettingsSelect
                                            :id="field.key === 'general.week_starts_on' ? 'week-start' : field.key"
                                            :model-value="valueFor(field.key, field.fallback)"
                                            :options="selectOptions(field.key, field.options, field.fallback)"
                                            :disabled="!canUpdateSettings || !!settingMap[field.key]?.read_only"
                                            :label="field.label"
                                            @update:model-value="setValue(field.key, $event)"
                                        />
                                        <InputError :message="errors[field.key]" />
                                    </div>
                                </div>
                            </div>
                        </article>
                    </section>

                    <aside class="space-y-3.5">
                        <section class="settings-surface rounded-[14px] bg-white p-4">
                            <header class="mb-3 flex items-center gap-3">
                                <span class="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700"
                                    ><ImageIcon class="size-6"
                                /></span>
                                <div>
                                    <h2 class="text-[18px] font-extrabold leading-5 tracking-tight text-[#141427]">Site Identity</h2>
                                    <p class="mt-0.5 text-[13px] text-[#25243b]">Upload your site logo and favicon.</p>
                                </div>
                            </header>
                            <div class="space-y-3.5">
                                <div>
                                    <h3 class="mb-1.5 text-[14px] font-bold">Site Logo</h3>
                                    <div class="flex min-h-[92px] items-center gap-3 rounded-[11px] bg-[#f7f6fb] p-2.5">
                                        <img
                                            v-if="logoId"
                                            :src="mediaFileUrl(logoId)"
                                            :alt="mediaMeta['branding.logo_media_id']?.title ?? 'Site logo'"
                                            class="size-[70px] shrink-0 rounded-[11px] bg-[#f6f0ff] object-contain"
                                        /><span
                                            v-else
                                            class="flex size-[70px] shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[40px] font-bold text-white"
                                            >B</span
                                        >
                                        <div class="min-w-0 flex-1">
                                            <div class="truncate text-[13px] font-bold">
                                                {{ mediaMeta['branding.logo_media_id']?.title ?? 'logo.png' }}
                                            </div>
                                            <p class="mt-0.5 text-[11px] text-[#4c4961]">512 × 512 px • PNG, SVG, WebP</p>
                                            <div class="mt-2 flex gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    class="h-8 rounded-[8px] px-3 text-[12px]"
                                                    :disabled="!canUpdateSettings"
                                                    @click="logoPickerOpen = true"
                                                    ><Upload class="size-3.5" />Change Logo</Button
                                                ><Button
                                                    v-if="logoId"
                                                    type="button"
                                                    variant="outline"
                                                    size="icon"
                                                    class="size-8 rounded-[8px]"
                                                    aria-label="Remove logo"
                                                    :disabled="!canUpdateSettings"
                                                    @click="removeMedia('branding.logo_media_id')"
                                                    ><Trash2 class="size-4" /></Button
                                                ><Button
                                                    v-else
                                                    type="button"
                                                    variant="outline"
                                                    size="icon"
                                                    class="size-8 rounded-[8px]"
                                                    aria-label="Clear logo"
                                                    disabled
                                                    ><Trash2 class="size-4"
                                                /></Button>
                                            </div>
                                        </div>
                                    </div>
                                    <InputError :message="errors['branding.logo_media_id']" />
                                </div>
                                <div>
                                    <h3 class="mb-1.5 text-[14px] font-bold">Favicon</h3>
                                    <div class="flex min-h-[86px] items-center gap-3 rounded-[11px] bg-[#f7f6fb] p-2.5">
                                        <img
                                            v-if="faviconId"
                                            :src="mediaFileUrl(faviconId)"
                                            :alt="mediaMeta['branding.favicon_media_id']?.title ?? 'Favicon'"
                                            class="size-[54px] shrink-0 rounded-[10px] bg-[#f6f0ff] object-contain"
                                        /><span
                                            v-else
                                            class="flex size-[54px] shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[31px] font-bold text-white"
                                            >B</span
                                        >
                                        <div class="min-w-0 flex-1">
                                            <div class="truncate text-[13px] font-bold">
                                                {{ mediaMeta['branding.favicon_media_id']?.title ?? 'favicon.png' }}
                                            </div>
                                            <p class="mt-0.5 text-[11px] text-[#4c4961]">32 × 32 px • ICO, PNG, SVG</p>
                                            <div class="mt-1.5 flex gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    class="h-8 rounded-[8px] px-3 text-[12px]"
                                                    :disabled="!canUpdateSettings"
                                                    @click="faviconPickerOpen = true"
                                                    ><Upload class="size-3.5" />Change Favicon</Button
                                                ><Button
                                                    type="button"
                                                    variant="outline"
                                                    size="icon"
                                                    class="size-8 rounded-[8px]"
                                                    aria-label="Remove favicon"
                                                    :disabled="!canUpdateSettings || !faviconId"
                                                    @click="removeMedia('branding.favicon_media_id')"
                                                    ><Trash2 class="size-4"
                                                /></Button>
                                            </div>
                                        </div>
                                    </div>
                                    <InputError :message="errors['branding.favicon_media_id']" />
                                </div>
                            </div>
                        </section>

                        <section class="settings-surface rounded-[14px] bg-white p-4">
                            <header class="mb-3 flex items-center gap-3">
                                <span class="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700"
                                    ><Info class="size-6"
                                /></span>
                                <h2 class="text-[18px] font-extrabold leading-5 tracking-tight text-[#141427]">Quick Info</h2>
                            </header>
                            <dl class="space-y-3 text-[13px]">
                                <div class="grid grid-cols-[minmax(115px,0.7fr)_minmax(0,1fr)] items-center gap-2">
                                    <dt>Site URL</dt>
                                    <dd class="flex min-w-0 items-center gap-1.5 font-semibold text-[#6d16d2]">
                                        <a :href="valueFor('general.site_url', siteUrl)" target="_blank" rel="noreferrer" class="truncate">{{
                                            valueFor('general.site_url', siteUrl)
                                        }}</a
                                        ><ExternalLink class="size-3.5 shrink-0" />
                                    </dd>
                                </div>
                                <div class="grid grid-cols-[minmax(115px,0.7fr)_minmax(0,1fr)] items-center gap-2">
                                    <dt>CMS Version</dt>
                                    <dd class="flex items-center gap-2 font-semibold">
                                        v{{ cmsVersion }}
                                        <span class="rounded-full bg-[#daf5e4] px-2.5 py-1 text-[11px] text-[#19713a]">Up to date</span>
                                    </dd>
                                </div>
                                <div class="grid grid-cols-[minmax(115px,0.7fr)_minmax(0,1fr)] items-center gap-2">
                                    <dt>Active Runtime</dt>
                                    <dd>
                                        <span
                                            class="inline-flex items-center gap-1.5 rounded-full bg-[#f0e5ff] px-2.5 py-1 font-semibold text-[#6822bd]"
                                            ><span class="size-2 rounded-full bg-[#20b94f]" />{{ runtimeName }}</span
                                        >
                                    </dd>
                                </div>
                                <div class="grid grid-cols-[minmax(115px,0.7fr)_minmax(0,1fr)] items-center gap-2">
                                    <dt>Environment</dt>
                                    <dd class="font-medium">{{ environmentLabel }}</dd>
                                </div>
                            </dl>
                        </section>
                    </aside>
                </div>

                <div v-if="error" class="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">{{ error }}</div>
                <div v-if="flash" class="mt-3 rounded-lg bg-violet-50 px-4 py-2.5 text-sm text-violet-800">{{ flash }}</div>
            </main>

            <footer v-if="!loading && !forbidden" class="bg-white px-5 py-3 md:px-7">
                <div class="mx-auto flex max-w-[1700px] flex-wrap items-center gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        class="h-[42px] rounded-[10px] border-0 bg-[#f0eef7] px-4 text-[13px] font-semibold hover:bg-[#e7e3f3]"
                        :disabled="!canManageSettings || resetting"
                        @click="requestReset"
                        ><RotateCcw class="size-4" />Reset to Defaults</Button
                    ><span v-if="isDirty" class="hidden text-xs text-slate-500 sm:inline">Unsaved changes</span>
                    <div class="ml-auto flex flex-wrap gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            class="h-[42px] rounded-[10px] border-0 bg-[#f0eef7] px-5 text-[13px] font-semibold hover:bg-[#e7e3f3]"
                            :disabled="!isDirty || saving"
                            @click="discard"
                            >Discard Changes</Button
                        ><Button
                            type="button"
                            class="h-[42px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-6 text-[13px] font-semibold text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                            :disabled="!canUpdateSettings || saving || !isDirty"
                            @click="save"
                            ><Save class="size-4" />{{ saving ? 'Saving…' : 'Save Changes' }}</Button
                        >
                    </div>
                </div>
            </footer>

            <MediaPicker
                :open="logoPickerOpen"
                :multiple="false"
                initial-category="image"
                :selected="selectedMedia(logoId)"
                @update:open="logoPickerOpen = $event"
                @confirm="onMediaConfirm('branding.logo_media_id', $event)"
            />
            <MediaPicker
                :open="faviconPickerOpen"
                :multiple="false"
                initial-category="image"
                :selected="selectedMedia(faviconId)"
                @update:open="faviconPickerOpen = $event"
                @confirm="onMediaConfirm('branding.favicon_media_id', $event)"
            />
            <ConfirmDialog
                v-model:open="resetConfirmOpen"
                title="Reset to defaults"
                description="Reset general and site identity settings to their default values?"
                confirm-label="Reset to Defaults"
                :loading="resetting"
                @confirm="resetDefaults"
            />
        </div>
    </AppLayout>
</template>
