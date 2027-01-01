<script setup lang="ts">
import { useDeveloperMode } from '@/composables/useDeveloperMode';

import { clearWebsiteCache } from '@/lib/settings-api';
async function clearPages() {
    try {
        if (await clearWebsiteCache()) toast.success('Website caches cleared.');
    } catch {
        toast.error('Unable to clear caches. Settings management permission is required.');
    }
}

import { Checkbox } from '@/components/ui/checkbox';
import SettingsSkeleton from '@/components/website-settings/SettingsSkeleton.vue';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { batchSettings, listSettings } from '@/lib/settings-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { SettingsCatalog } from '@/types/settings';
import { Head, Link, usePage } from '@inertiajs/vue3';
import {
    ArrowDownToLine,
    ArrowLeftRight,
    ArrowUpFromLine,
    BookOpen,
    ChevronRight,
    Database,
    ExternalLink,
    Image as ImageIcon,
    Info,
    Layers3,
    Lightbulb,
    Link2,
    Mail,
    MessageCircle,
    PencilLine,
    Puzzle,
    Sparkles,
    RotateCcw,
    Search,
    Settings,
    ShieldCheck,
    SlidersHorizontal,
    SquareTerminal,
    Zap,
} from 'lucide-vue-next';
import { computed, onMounted, ref, type Component } from 'vue';

type SettingsCard = { title: string; description: string; icon: Component; href: string };

const developerMode = useDeveloperMode();
const { canViewSettings, canUpdateSettings, canManageSettings, canResetSite } = useCmsPermissions();
const page = usePage();
const siteUrl = computed(
    () => (page.props as { cms?: { site_url?: string }; auth?: { user?: { name?: string }; primary_role?: string } }).cms?.site_url ?? '/',
);

const cards: SettingsCard[] = [
    {
        title: 'General',
        description: 'Site title, tagline, site URL, language, and timezone.',
        icon: SlidersHorizontal,
        href: '/website-settings/general',
    },
    {
        title: 'Writing & Publishing',
        description: 'Default content settings, formats, and publishing options.',
        icon: PencilLine,
        href: '/website-settings/writing',
    },
    { title: 'Reading', description: 'Homepage, posts page, and content display settings.', icon: BookOpen, href: '/website-settings/reading' },
    { title: 'Permalinks', description: 'URL structure and permalink settings for your website.', icon: Link2, href: '/website-settings/permalinks' },
    { title: 'Media', description: 'File uploads, storage, image sizes, and media organization.', icon: ImageIcon, href: '/website-settings/media' },
    { title: 'Discussion', description: 'Comments, moderation, and anti-spam settings.', icon: MessageCircle, href: '/website-settings/discussion' },
    { title: 'SEO', description: 'Site metadata, sitemaps, indexing, and SEO integrations.', icon: Search, href: '/website-settings/seo' },
    { title: 'Email', description: 'Outgoing email (SMTP), templates, and notification settings.', icon: Mail, href: '/website-settings/email' },
    {
        title: 'Integrations',
        description: 'External services, APIs, webhooks, and third-party connections.',
        icon: Puzzle,
        href: '/website-settings/integrations',
    },
    { title: 'Security', description: 'Change the console and sign-in address.', icon: ShieldCheck, href: '/website-settings/security' },
    { title: 'AI Configuration', description: 'AI Chat providers, API keys, endpoints and models.', icon: Sparkles, href: '/website-settings/ai' },
    {
        title: 'Runtime & System',
        description: 'Backend runtime, performance, cache, queues, backups, and maintenance.',
        icon: Layers3,
        href: '/website-settings/runtime',
    },
];

const loading = ref(true);
const forbidden = ref(false);
const error = ref('');
const message = ref('');
const catalog = ref<SettingsCatalog | null>(null);
const busy = ref(false);
const importFile = ref<HTMLInputElement | null>(null);

const settingsByKey = computed(() =>
    Object.fromEntries((catalog.value?.groups ?? []).flatMap((group) => group.settings.map((setting) => [setting.key, setting.value]))),
);
const websiteName = computed(() => String(settingsByKey.value['general.site_name'] || 'Branble CMS'));
const websiteAddress = computed(() =>
    String(settingsByKey.value['general.site_url'] || (siteUrl.value !== '/' ? siteUrl.value : window.location.origin)),
);
const timezone = computed(() => {
    const zone = String(settingsByKey.value['general.timezone'] || 'Africa/Lagos');
    const parts = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(new Date());
    const offset = parts.find((part) => part.type === 'timeZoneName')?.value.replace('GMT', 'UTC') ?? 'UTC+01:00';
    const city = zone.split('/').pop()?.replaceAll('_', ' ') ?? 'Lagos';
    return `(${offset}) ${city}`;
});
const language = computed(() => {
    const locale = String(settingsByKey.value['general.locale'] || 'en');
    const languageName = new Intl.DisplayNames([locale.replaceAll('_', '-')], { type: 'language' }).of(locale.split(/[-_]/)[0]) ?? 'English';
    return `${languageName.charAt(0).toUpperCase()}${languageName.slice(1)} (${locale})`;
});

async function load() {
    loading.value = true;
    error.value = '';
    try {
        catalog.value = await listSettings();
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
        else error.value = err instanceof ApiClientError ? err.message : 'Unable to load settings overview.';
    } finally {
        loading.value = false;
    }
}

function downloadJson(name: string, value: unknown) {
    const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(href);
}

async function exportSettings() {
    try {
        busy.value = true;
        const data = await listSettings();
        for (const group of data.groups) group.settings = group.settings.filter((s) => !s.sensitive);
        downloadJson('branble-settings.json', data);
        message.value = 'Settings exported.';
        toast.success(message.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to export settings.';
        notifyApiError(err, { fallback: 'Unable to export settings.', dedupeKey: 'settings-export' });
    } finally {
        busy.value = false;
        window.setTimeout(() => (message.value = ''), 3500);
    }
}

async function importSettings(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !canUpdateSettings.value) return;
    try {
        busy.value = true;
        const imported = JSON.parse(await file.text()) as SettingsCatalog;
        if (!Array.isArray(imported.groups) || !imported.groups.length) throw new Error('The settings file is not a valid Branble export.');
        if (!window.confirm('Import these website settings? This may change the admin URL and site availability.')) return;
        const groups: Record<string, Record<string, unknown>> = {};
        for (const group of imported.groups) {
            if (!Array.isArray(group.settings) || !catalog.value?.groups.some((g) => g.key === group.key) || Object.hasOwn(groups, group.key))
                throw new Error('Invalid settings group.');
            groups[group.key] = Object.fromEntries(
                group.settings.filter((item) => !item.read_only && !item.sensitive && item.is_set).map((item) => [item.key, item.value]),
            );
        }
        if (!Object.values(groups).some((values) => Object.keys(values).length)) throw new Error('This file has no saved preferences to import.');
        await batchSettings(groups);
        await load();
        message.value = 'Settings imported.';
        toast.success(message.value);
    } catch (err) {
        error.value = err instanceof Error ? err.message : 'Unable to import settings.';
        notifyApiError(err, { fallback: 'Unable to import settings.', dedupeKey: 'settings-import' });
    } finally {
        busy.value = false;
        input.value = '';
        window.setTimeout(() => (message.value = ''), 3500);
    }
}

async function resetDefaults() {
    if (!canManageSettings.value || !catalog.value?.groups.length) return;
    if (!window.confirm('Reset all website settings to their default values?')) return;
    try {
        busy.value = true;
        await batchSettings(Object.fromEntries(catalog.value.groups.map((g) => [g.key, {}])), true);
        await load();
        message.value = 'Settings reset to defaults.';
        toast.success(message.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to reset settings.';
        notifyApiError(err, { fallback: 'Unable to reset settings.', dedupeKey: 'settings-reset' });
    } finally {
        busy.value = false;
        window.setTimeout(() => (message.value = ''), 3500);
    }
}

const backupDialog = ref<HTMLDialogElement>();
onMounted(async () => {
    await load();
    if (new URLSearchParams(window.location.search).has('backups')) backupDialog.value?.showModal();
});
</script>

<template>
    <Head title="Settings" />
    <AppLayout>
        <div class="settings-overview min-h-full text-[#171626]">
            <dialog ref="backupDialog" class="m-auto max-w-md rounded-xl bg-white p-6 shadow-xl backdrop:bg-black/40">
                <h2 class="text-lg font-bold">Settings backups</h2>
                <p class="my-3">
                    Download a copy of website preferences or merge a previous export. Secrets, content, media and database backups are excluded.
                </p>
                <div class="flex gap-4 text-violet-700">
                    <button :disabled="busy" @click="exportSettings">Download</button>
                    <button
                        :disabled="busy || !canUpdateSettings"
                        @click="
                            backupDialog?.close();
                            importFile?.click();
                        "
                    >
                        Restore
                    </button>
                    <button @click="backupDialog?.close()">Close</button>
                </div>
            </dialog>
            <main v-if="canViewSettings" class="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
                <div v-if="error" class="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{{ error }}</div>
                <div v-if="message" class="rounded-lg bg-violet-50 px-4 py-3 text-sm text-violet-800">{{ message }}</div>
                <SettingsSkeleton v-if="loading" layout="overview" :count="cards.length" />
                <div v-else class="settings-dashboard-grid grid items-start gap-5 xl:grid-cols-[minmax(0,2.25fr)_minmax(360px,1fr)]">
                    <section class="min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-4">
                            <div class="flex items-center gap-4">
                                <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                                    ><Settings class="size-[22px]"
                                /></span>
                                <div>
                                    <h1 class="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">Settings</h1>
                                    <p class="mt-1 text-[16px] text-[#25243e]">Configure your Branble CMS website, system, and preferences.</p>
                                </div>
                            </div>
                        </div>
                        <div class="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <template v-for="card in cards" :key="card.title">
                                <Link
                                    :href="adminUrl(card.href)"
                                    class="settings-surface flex min-h-[84px] items-center gap-3 rounded-[12px] bg-white px-3 py-2 transition-colors hover:bg-violet-50"
                                >
                                    <span class="flex size-[50px] shrink-0 items-center justify-center rounded-[12px] bg-[#f0e5ff] text-[#6f18dd]"
                                        ><component :is="card.icon" class="size-[28px]" /></span
                                    ><span class="min-w-0 flex-1"
                                        ><span class="block text-[15px] font-bold leading-[18px] tracking-[-0.02em] text-[#141427]">{{
                                            card.title
                                        }}</span
                                        ><span class="mt-0.5 block text-[13px] leading-[17px] text-[#24233b]">{{ card.description }}</span></span
                                    ><ChevronRight class="size-[17px] shrink-0 text-[#151527]" />
                                </Link>
                            </template>
                        </div>
                        <div
                            class="relative mt-5 flex items-center gap-3 overflow-hidden rounded-[14px] border bg-gradient-to-r p-3 transition-colors hover:border-violet-400 focus-within:ring-2 focus-within:ring-violet-300 sm:pr-5"
                            :class="developerMode ? 'border-violet-400 from-violet-100 to-violet-50' : 'border-violet-200 from-white to-violet-50'"
                        >
                            <span
                                aria-hidden="true"
                                class="pointer-events-none absolute inset-y-0 right-0 w-28 bg-[radial-gradient(#8b5cf6_1px,transparent_1px)] [background-size:10px_10px] [mask-image:linear-gradient(to_left,#000,transparent)] opacity-25"
                            ></span>
                            <span
                                class="grid size-10 shrink-0 place-items-center rounded-xl transition-colors sm:size-[50px]"
                                :class="developerMode ? 'bg-violet-700 text-white' : 'bg-[#f0e5ff] text-violet-700'"
                            >
                                <SquareTerminal class="size-6 sm:size-7" aria-hidden="true" />
                            </span>
                            <div class="min-w-0 flex-1">
                                <label
                                    for="developer-mode"
                                    class="flex cursor-pointer flex-wrap items-center gap-2 text-[15px] font-bold tracking-tight text-[#141427] after:absolute after:inset-0"
                                >
                                    Developer mode
                                    <span
                                        aria-hidden="true"
                                        class="rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-normal"
                                        :class="developerMode ? 'bg-violet-700 text-white' : 'bg-slate-100 text-slate-600'"
                                    >{{ developerMode ? 'On' : 'Off' }}</span>
                                </label>
                                <p id="developer-help" class="mt-1 text-[13px] leading-[18px] text-[#514c67]">
                                    Show advanced design and development tools in this browser.
                                    Page Builder stays available when you create or edit a page.
                                </p>
                            </div>
                            <Checkbox id="developer-mode" v-model:checked="developerMode" aria-describedby="developer-help" class="relative cursor-pointer" />
                        </div>
                    </section>

                    <aside class="space-y-3 xl:mt-2">
                        <section class="settings-surface rounded-[15px] bg-white p-4">
                            <div class="mb-3 flex items-center gap-3">
                                <span class="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700"
                                    ><Info class="size-6"
                                /></span>
                                <h2 class="text-[18px] font-extrabold tracking-tight text-[#151527]">Website Overview</h2>
                            </div>
                            <dl class="space-y-2 text-[14px] text-[#17172b]">
                                <div class="flex items-center gap-3">
                                    <dt class="w-[120px] shrink-0">Site Name:</dt>
                                    <dd class="font-semibold">{{ websiteName }}</dd>
                                </div>
                                <div class="flex items-center gap-3">
                                    <dt class="w-[120px] shrink-0">Site URL:</dt>
                                    <dd class="flex min-w-0 items-center gap-2 font-semibold text-[#6d16d2]">
                                        <a :href="websiteAddress" target="_blank" rel="noreferrer" class="truncate">{{ websiteAddress }}</a
                                        ><ExternalLink class="size-4 shrink-0" />
                                    </dd>
                                </div>
                                <div class="flex items-center gap-3">
                                    <dt class="w-[120px] shrink-0">Timezone:</dt>
                                    <dd class="font-medium">{{ timezone }}</dd>
                                </div>
                                <div class="flex items-center gap-3">
                                    <dt class="w-[120px] shrink-0">Language:</dt>
                                    <dd class="font-medium">{{ language }}</dd>
                                </div>
                                <div class="flex items-center gap-3">
                                    <dt class="w-[120px] shrink-0">Runtime:</dt>
                                    <dd>
                                        <span
                                            class="inline-flex items-center gap-1.5 rounded-full bg-[#f0e5ff] px-2.5 py-1 font-semibold text-[#6822bd]"
                                            ><span class="size-2 rounded-full bg-[#20b94f]" />Laravel PHP</span
                                        >
                                    </dd>
                                </div>
                                <div class="flex items-center gap-3">
                                    <dt class="w-[120px] shrink-0">Version:</dt>
                                    <dd class="flex items-center gap-3 font-medium">
                                        <Link :href="adminUrl('/website-settings/runtime')">View runtime versions</Link>
                                    </dd>
                                </div>
                            </dl>
                        </section>

                        <section class="settings-surface rounded-[15px] bg-white p-4">
                            <div class="mb-2 flex items-center gap-3">
                                <span class="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700"
                                    ><Zap class="size-6"
                                /></span>
                                <h2 class="text-[18px] font-extrabold tracking-tight text-[#151527]">Quick Actions</h2>
                            </div>
                            <div class="grid gap-1">
                                <button
                                    class="flex min-h-[39px] w-full items-center gap-3 rounded-lg bg-white px-2 text-left text-[14px] font-semibold text-[#17172b] hover:bg-[#fbf9ff]"
                                    :disabled="busy || !canManageSettings"
                                    @click="clearPages()"
                                >
                                    <Layers3 class="size-[19px] shrink-0 text-[#17172b]" />Clear Cache<ChevronRight class="ml-auto size-[17px]" />
                                </button>
                                <button
                                    class="flex min-h-[39px] w-full items-center gap-3 rounded-lg bg-white px-2 text-left text-[14px] font-semibold text-[#17172b] hover:bg-[#fbf9ff]"
                                    @click="backupDialog?.showModal()"
                                >
                                    <Database class="size-[19px] shrink-0 text-[#17172b]" />Manage Backups<ChevronRight class="ml-auto size-[17px]" />
                                </button>
                                <Link
                                    :href="adminUrl('/infrastructure/runtime')"
                                    class="flex min-h-[39px] items-center gap-3 rounded-lg bg-white px-2 text-[14px] font-semibold text-[#17172b] hover:bg-[#fbf9ff]"
                                    ><ArrowLeftRight class="size-[19px] shrink-0" />Runtime Migration Manager<ChevronRight
                                        class="ml-auto size-[17px]"
                                /></Link>
                                <button
                                    class="flex min-h-[39px] w-full items-center gap-3 rounded-lg bg-white px-2 text-left text-[14px] font-semibold text-[#17172b] hover:bg-[#fbf9ff]"
                                    :disabled="busy"
                                    @click="exportSettings"
                                >
                                    <ArrowUpFromLine class="size-[19px] shrink-0" />Export Settings<ChevronRight class="ml-auto size-[17px]" />
                                </button>
                                <button
                                    class="flex min-h-[39px] w-full items-center gap-3 rounded-lg bg-white px-2 text-left text-[14px] font-semibold text-[#17172b] hover:bg-[#fbf9ff]"
                                    :disabled="busy || !canUpdateSettings"
                                    @click="importFile?.click()"
                                >
                                    <ArrowDownToLine class="size-[19px] shrink-0" />Import Settings<ChevronRight class="ml-auto size-[17px]" />
                                </button>
                                <button
                                    class="flex min-h-[39px] w-full items-center gap-3 rounded-lg bg-white px-2 text-left text-[14px] font-semibold text-[#17172b] hover:bg-[#fbf9ff]"
                                    :disabled="busy || !canManageSettings"
                                    @click="resetDefaults"
                                >
                                    <RotateCcw class="size-[19px] shrink-0" />Reset to Defaults<ChevronRight class="ml-auto size-[17px]" />
                                </button>
                                <Link
                                    v-if="canResetSite"
                                    :href="adminUrl('/website-settings/danger')"
                                    class="flex min-h-[39px] items-center gap-3 rounded-lg bg-white px-2 text-[14px] font-semibold text-red-700 hover:bg-red-50"
                                    ><RotateCcw class="size-[19px] shrink-0" />Reset Entire Site<ChevronRight class="ml-auto size-[17px]"
                                /></Link>
                            </div>
                            <input ref="importFile" type="file" accept="application/json,.json" class="hidden" @change="importSettings" />
                        </section>

                        <section class="settings-surface rounded-[15px] bg-white p-3">
                            <div class="rounded-[10px] bg-[#f2e8ff] p-3.5">
                                <div class="mb-2 flex items-center gap-3">
                                    <Lightbulb class="size-6 text-[#6f18dd]" />
                                    <h2 class="text-[18px] font-extrabold text-[#151527]">Settings Tip</h2>
                                </div>
                                <p class="text-[14px] leading-[20px] text-[#24233b]">
                                    These settings control the overall behaviour, performance, and integrations of your Branble CMS website.
                                </p>
                            </div>
                        </section>
                    </aside>
                </div>
            </main>
            <main v-else class="p-8 text-sm text-red-700">You do not have permission to view website settings.</main>
        </div>
    </AppLayout>
</template>
