<script setup lang="ts">
import { useDeveloperMode } from '@/composables/useDeveloperMode';

import ThemeAlertBanner from '@/components/themes/ThemeAlertBanner.vue';
import ThemeInstallDialog from '@/components/themes/ThemeInstallDialog.vue';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { collectPages } from '@/lib/collect-pages';
import { activateTheme, deactivateTheme, listThemes, uninstallTheme } from '@/lib/themes-api';
import { toast } from '@/shared/notifications';
import type { ThemeInstallResult, ThemePackage } from '@/types/themes';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    Check,
    CheckCircle2,
    ChevronDown,
    CircleHelp,
    Eye,
    FileArchive,
    Grid2X2,
    Image as ImagePlaceholder,
    Layers3,
    Lightbulb,
    List,
    MoreHorizontal,
    Palette,
    Pencil,
    Power,
    Search,
    ShoppingCart,
    Trash2,
    Upload,
} from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';

const developerMode = useDeveloperMode();
const {
    canViewThemes,
    canViewMarketplace,
    canInstallThemes,
    canActivateThemes,
    canDeleteThemes,
    canDevelopThemes,
    canViewStarterSites,
    canImportStarterSites,
} = useCmsPermissions();
const items = ref<ThemePackage[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const actingId = ref<string | null>(null);
const installOpen = ref(false);
const search = ref('');
const status = ref('all');

const layout = ref<'grid' | 'list'>('grid');
const selectedId = ref('');
const notice = ref('');
const noticeVariant = ref<'success' | 'error' | 'warning' | 'info'>('success');
const noticeTitle = ref('');

function showNotice(message: string, variant: 'success' | 'error' | 'warning' | 'info' = 'success', title = '') {
    notice.value = message;
    noticeVariant.value = variant;
    noticeTitle.value = title;
    error.value = null;
    toast[variant](message, title ? { title } : undefined);
}

function clearNotice() {
    notice.value = '';
    noticeTitle.value = '';
}
const currentItems = computed(() => {
    return items.value.map((t) => ({
        id: t.id,
        name: t.name,
        version: t.version,
        description: t.description || 'No description provided.',

        active: t.is_active,
        source: t,
    }));
});
const filteredItems = computed(() =>
    currentItems.value.filter(
        (t) =>
            (!search.value || t.name.toLowerCase().includes(search.value.toLowerCase())) &&
            (status.value === 'all' || (status.value === 'active' ? t.active : !t.active)),
    ),
);
const selected = computed(
    () => filteredItems.value.find((t) => t.id === selectedId.value) || filteredItems.value.find((t) => t.active) || filteredItems.value[0],
);
async function load() {
    if (!canViewThemes.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        items.value = await collectPages((page) => listThemes(page, 100));
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load themes.';
        }
    } finally {
        loading.value = false;
    }
}

async function onInstalled(result: ThemeInstallResult) {
    await load();
    const activated = Boolean(result.theme.is_active);
    const templates = typeof result.report?.templates_imported === 'number' ? result.report.templates_imported : null;
    showNotice(
        activated
            ? `“${result.theme.name}” is installed and active${templates != null ? ` with ${templates} templates` : ''}.`
            : `“${result.theme.name}” is installed${templates != null ? ` with ${templates} templates` : ''}. Activate it when you are ready.`,
        'success',
        activated ? 'Theme installed & activated' : 'Theme installed',
    );
    selectedId.value = result.theme.id;
}

async function activate(id: string) {
    const item = currentItems.value.find((t) => t.id === id);
    if (item && 'source' in item && item.source) {
        if (!canActivateThemes.value) {
            return;
        }
        actingId.value = id;
        try {
            await activateTheme(id);
            await load();
            showNotice(`“${item.name}” is now the active theme.`, 'success', 'Theme activated');
        } catch (err) {
            error.value = err instanceof ApiClientError ? err.message : 'Activation failed.';
            toast.error(error.value);
        } finally {
            actingId.value = null;
        }
    } else {
        showNotice('Theme activation will be available when the marketplace is connected.', 'info', 'Coming soon');
    }
}

async function deactivate(id: string) {
    const item = currentItems.value.find((t) => t.id === id);
    if (!item || !canActivateThemes.value) {
        return;
    }
    if (
        !confirm(
            `Deactivate “${item.name}”? The public site will fall back to CMS defaults (templates and design tokens) until another theme is activated.`,
        )
    ) {
        return;
    }
    actingId.value = id;
    try {
        await deactivateTheme(id);
        await load();
        showNotice(`“${item.name}” was deactivated.`, 'success', 'Theme deactivated');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Deactivation failed.';
        toast.error(error.value);
    } finally {
        actingId.value = null;
    }
}

async function remove(id: string) {
    if (
        !canDeleteThemes.value ||
        !confirm(
            'Uninstall this theme? Package files, templates, content areas, settings, and related records will be permanently removed. Site pages, posts, and menus are not deleted.',
        )
    ) {
        return;
    }
    actingId.value = id;
    try {
        await uninstallTheme(id);
        await load();
        showNotice('Theme uninstalled. Package files and generated records were removed.', 'success', 'Theme uninstalled');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Uninstall failed.';
        toast.error(error.value);
    } finally {
        actingId.value = null;
    }
}
function browse(which: string) {
    if (which === 'starters') openDemoImport();
    else if (which === 'marketplace' && canViewMarketplace.value) router.visit(adminUrl('/marketplace?type=theme'));
    else {
        search.value = '';
        status.value = 'all';
    }
}
function openInstall() {
    if (!canInstallThemes.value) {
        return;
    }
    installOpen.value = true;
}

function openDemoImport() {
    if (!canViewStarterSites.value && !canImportStarterSites.value) {
        showNotice('You do not have permission to import starter websites.', 'warning', 'Permission required');
        return;
    }
    router.visit(adminUrl('/themes/starters'));
}

onMounted(() => void load());
</script>

<template>
    <Head title="Themes" /><AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
                <header class="mb-7 flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <div class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                            <Palette class="size-[22px]" />
                        </div>
                        <div>
                            <h1 class="text-[22px] font-extrabold leading-tight tracking-[-.03em]">Themes</h1>
                            <p class="mt-1 text-[14px] font-medium">Install, activate, customize, and manage website themes.</p>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2.5">
                        <Button
                            v-if="developerMode && canDevelopThemes"
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            as-child
                            ><Link :href="adminUrl('/themes/develop')"><Pencil class="mr-2 size-[17px]" />Development</Link></Button
                        >
                        <Button
                            v-if="canViewStarterSites || canImportStarterSites"
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            @click="openDemoImport"
                        >
                            <FileArchive class="mr-2 size-[17px]" />Import Demo
                        </Button>
                        <Button
                            v-if="canInstallThemes"
                            class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                            @click="openInstall"
                            ><Upload class="mr-2 size-[18px]" />Upload Theme</Button
                        >
                    </div>
                </header>
                <div v-if="forbidden || error || notice" class="mb-4 space-y-2">
                    <ThemeAlertBanner
                        v-if="forbidden"
                        variant="error"
                        title="Permission required"
                        message="You do not have permission to view themes."
                        :dismissible="false"
                    />
                    <ThemeAlertBanner v-else-if="error" variant="error" title="Something went wrong" :message="error" @dismiss="error = null" />
                    <ThemeAlertBanner
                        v-if="notice"
                        :variant="noticeVariant"
                        :title="noticeTitle || undefined"
                        :message="notice"
                        @dismiss="clearNotice"
                    />
                </div>
                <nav
                    class="mb-5 inline-flex flex-wrap gap-1.5 rounded-[14px] border border-[#e5e1ef] bg-white p-1 shadow-[0_2px_8px_rgba(38,24,70,.05)]"
                >
                    <button
                        v-for="entry in [
                            { id: 'installed', label: 'Installed Themes', count: items.length },
                            ...(canViewMarketplace ? [{ id: 'marketplace', label: 'Theme Marketplace', count: 0 }] : []),
                            ...(canViewStarterSites || canImportStarterSites ? [{ id: 'starters', label: 'Starter Websites', count: 0 }] : []),
                        ]"
                        :key="entry.id"
                        class="flex h-10 items-center gap-2 rounded-[11px] px-5 text-[14px] font-semibold transition"
                        :class="
                            entry.id === 'installed'
                                ? 'bg-gradient-to-r from-[#7d26ee] to-[#641ddb] text-white shadow-md'
                                : 'text-[#211c3a] hover:bg-[#f6f2fc]'
                        "
                        @click="browse(entry.id)"
                    >
                        <span>{{ entry.label }}</span><span v-if="entry.count" class="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">{{
                            entry.count
                        }}</span>
                    </button>
                </nav>
                <div class="grid items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_356px]">
                    <section class="min-w-0">
                        <div class="mb-5 flex flex-wrap items-center gap-3">
                            <label class="relative w-full max-w-[280px] shrink-0"
                                ><Search class="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#242039]" /><input
                                    v-model="search"
                                    class="h-11 w-full rounded-[10px] border border-[#dfdbea] bg-white pl-11 pr-3 text-[13px] shadow-sm outline-none focus:border-violet-400"
                                    placeholder="Search themes..." /></label
                            ><label class="relative"
                                ><select
                                    aria-label="Filter by theme status"
                                    v-model="status"
                                    class="h-11 min-w-[150px] appearance-none rounded-[10px] border border-[#dfdbea] bg-white pl-3.5 pr-9 text-[13px] shadow-sm"
                                >
                                    <option value="all">All Statuses</option>
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive</option></select
                                ><ChevronDown class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2"
                            /></label>
                            <div class="ml-auto inline-flex h-11 rounded-[10px] border border-[#dfdbea] bg-white p-1 shadow-sm">
                                <button
                                    class="grid w-12 place-items-center rounded-[8px]"
                                    :class="layout === 'grid' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                                    aria-label="Grid view"
                                    @click="layout = 'grid'"
                                >
                                    <Grid2X2 class="size-[18px]" /></button
                                ><button
                                    class="grid w-12 place-items-center rounded-[8px]"
                                    :class="layout === 'list' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                                    aria-label="List view"
                                    @click="layout = 'list'"
                                >
                                    <List class="size-[18px]" />
                                </button>
                            </div>
                        </div>
                        <div v-if="loading" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            <div v-for="n in 4" :key="n" class="h-[315px] animate-pulse rounded-[14px] bg-white" />
                        </div>
                        <div
                            v-else-if="!filteredItems.length && !forbidden && !error"
                            class="rounded-xl border border-dashed p-10 text-center text-sm text-[#66637a]"
                        >
                            {{ items.length ? 'No themes match your filters.' : 'No themes installed.' }}
                        </div>
                        <div v-else-if="layout === 'grid'" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            <article
                                v-for="theme in filteredItems"
                                :key="theme.id"
                                class="overflow-hidden rounded-[14px] border bg-white p-2 shadow-[0_3px_8px_rgba(29,22,55,.06)]"
                                :class="selected?.id === theme.id ? 'border-violet-500 ring-1 ring-violet-400' : 'border-[#e5e1ed]'"
                                @click="selectedId = theme.id"
                            >
                                <div
                                    class="relative grid h-[154px] place-items-center overflow-hidden rounded-[10px] bg-gradient-to-br from-[#f3ecff] via-[#e8e9ff] to-[#fbe8f0]"
                                >
                                    <div
                                        class="absolute inset-0 bg-[radial-gradient(circle_at_70%_35%,rgba(154,104,255,.2),transparent_40%),linear-gradient(135deg,transparent_55%,rgba(126,81,210,.14))]"
                                    ></div>
                                    <div
                                        class="relative grid size-[60px] place-items-center rounded-[17px] border border-white/80 bg-white/75 text-violet-500 shadow-sm"
                                    >
                                        <ImagePlaceholder class="size-7" />
                                    </div>
                                    <span
                                        v-if="theme.active"
                                        class="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#d8fbe3] px-3 py-1 text-[11px] font-bold text-[#087536]"
                                        ><Check class="size-3.5" />Active</span
                                    >
                                </div>
                                <div class="px-1.5 pb-1 pt-3">
                                    <div class="flex items-center justify-between gap-2">
                                        <h2 class="truncate text-[15px] font-extrabold tracking-tight">{{ theme.name }}</h2>
                                        <span class="shrink-0 rounded-full bg-[#f1eff7] px-2 py-1 text-[10px] font-bold">v{{ theme.version }}</span>
                                    </div>
                                    <p class="mt-1.5 line-clamp-2 min-h-[38px] text-[12px] leading-[19px] text-[#302d45]">{{ theme.description }}</p>
                                    <div class="mt-2 flex gap-2">
                                        <Button
                                            v-if="theme.active"
                                            as-child
                                            class="h-9 flex-1 rounded-[8px] border border-violet-500 bg-[#fbf8ff] text-[12px] font-bold text-violet-800 hover:bg-violet-50"
                                            variant="outline"
                                            ><Link :href="adminUrl(`/themes/${theme.id}/customize`)"
                                                ><Pencil class="mr-1.5 size-4" />Customize</Link
                                            ></Button
                                        ><Button
                                            v-else-if="canActivateThemes"
                                            class="h-9 flex-1 rounded-[8px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[12px] font-semibold"
                                            :disabled="actingId === theme.id"
                                            @click.stop="activate(theme.id)"
                                            ><CircleHelp class="mr-1.5 size-4" />Activate</Button
                                        ><DropdownMenu :modal="false"
                                            ><DropdownMenuTrigger as-child
                                                ><Button variant="outline" class="h-9 w-10 rounded-[8px] px-0" aria-label="Theme actions" @click.stop
                                                    ><MoreHorizontal class="size-4" /></Button></DropdownMenuTrigger
                                            ><DropdownMenuContent
                                                align="end"
                                                :side-offset="8"
                                                :collision-padding="16"
                                                class="z-50 min-w-44 rounded-[12px] border border-[#e5e1ed] bg-white p-1.5 shadow-[0_12px_32px_rgba(23,22,38,0.12)]"
                                                @click.stop
                                                ><DropdownMenuItem as-child class="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                                    ><Link :href="adminUrl(`/themes/${theme.id}`)"
                                                        ><Eye class="mr-1.5 size-3.5" />View details</Link
                                                    ></DropdownMenuItem
                                                ><DropdownMenuItem
                                                    v-if="theme.active"
                                                    as-child
                                                    class="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                                    ><Link :href="adminUrl(`/themes/${theme.id}/customize`)"
                                                        ><Pencil class="mr-1.5 size-3.5" />Customize</Link
                                                    ></DropdownMenuItem
                                                ><DropdownMenuItem
                                                    v-if="!theme.active && canActivateThemes"
                                                    class="cursor-pointer rounded-[8px] px-3 py-2 text-xs font-semibold text-violet-700 focus:bg-violet-50 focus:text-violet-800"
                                                    :disabled="actingId === theme.id"
                                                    @select="activate(theme.id)"
                                                    ><CheckCircle2 class="size-3.5" />{{
                                                        actingId === theme.id ? 'Activating…' : 'Activate theme'
                                                    }}</DropdownMenuItem
                                                ><DropdownMenuItem
                                                    v-if="theme.active && canActivateThemes"
                                                    class="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                                    :disabled="actingId === theme.id"
                                                    @select="deactivate(theme.id)"
                                                    ><Power class="mr-1.5 size-3.5" />Deactivate</DropdownMenuItem
                                                ><template v-if="canDeleteThemes"
                                                    ><DropdownMenuSeparator class="my-1 bg-[#efeaf8]" /><DropdownMenuItem
                                                        v-if="!theme.active && canActivateThemes"
                                                        class="cursor-pointer rounded-[8px] px-3 py-2 text-xs text-red-600 focus:bg-red-50 focus:text-red-600"
                                                        :disabled="actingId === theme.id"
                                                        @select="remove(theme.id)"
                                                        ><Trash2 class="mr-1.5 size-3.5" />Uninstall</DropdownMenuItem
                                                    ><DropdownMenuItem
                                                        v-else
                                                        class="cursor-pointer rounded-[8px] px-3 py-2 text-xs text-red-600/70 focus:bg-red-50 focus:text-red-600"
                                                        @select="
                                                            showNotice(
                                                                'Deactivate this theme before uninstalling it.',
                                                                'warning',
                                                                'Uninstall blocked',
                                                            )
                                                        "
                                                        ><Trash2 class="mr-1.5 size-3.5" />Uninstall</DropdownMenuItem
                                                    ></template
                                                ></DropdownMenuContent
                                            ></DropdownMenu
                                        >
                                    </div>
                                </div>
                            </article>
                        </div>
                        <div v-else class="space-y-2">
                            <article
                                v-for="theme in filteredItems"
                                :key="theme.id"
                                class="flex items-center gap-4 rounded-xl border border-[#e5e1ed] bg-white p-3"
                                @click="selectedId = theme.id"
                            >
                                <div
                                    class="grid size-16 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#f3ecff] to-[#e6e7ff] text-violet-500"
                                >
                                    <ImagePlaceholder class="size-7" />
                                </div>
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-2">
                                        <b>{{ theme.name }}</b><span
                                            v-if="theme.active"
                                            class="rounded-full bg-[#d8fbe3] px-2 py-0.5 text-xs text-green-800"
                                            >Active</span
                                        >
                                    </div>
                                    <p class="line-clamp-2 text-sm text-muted-foreground">{{ theme.description }}</p>
                                </div>
                                <Button v-if="!theme.active" class="bg-violet-700" @click.stop="activate(theme.id)">Activate</Button>
                            </article>
                        </div>
                    </section>
                    <aside class="space-y-4">
                        <section v-if="selected" class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                            <div class="flex gap-4">
                                <div
                                    class="grid h-[126px] w-[112px] shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#f3ecff] to-[#e6e7ff] text-violet-500"
                                >
                                    <ImagePlaceholder class="size-9" />
                                </div>
                                <div class="min-w-0">
                                    <h2 class="text-[19px] font-extrabold leading-tight">{{ selected.name }}</h2>
                                    <span
                                        v-if="selected.active"
                                        class="mt-2 inline-block rounded-full bg-[#d8fbe3] px-3 py-1 text-[11px] font-bold text-green-800"
                                        >Active Theme</span
                                    >
                                    <p class="mt-2 text-[12px]">
                                        Version: <b>v{{ selected.version }}</b>
                                    </p>
                                </div>
                            </div>
                            <p class="mt-4 text-[13px] leading-[21px]">{{ selected.description }}</p>
                            <div class="mt-3 divide-y divide-[#efedf3]">
                                <Link v-if="selected.active" :href="adminUrl(`/themes/${selected.id}/customize`)">Customize</Link
                                ><Link :href="adminUrl(`/themes/${selected.id}`)">View details</Link>
                            </div>
                        </section>
                        <section class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                            <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                                <Lightbulb class="size-5 text-violet-700" />Theme Tips
                            </h2>
                            <ul class="space-y-2.5 text-[12px] leading-[18px]">
                                <li class="flex gap-2.5">
                                    <Check class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />Theme updates won’t
                                    overwrite your content or customizations.
                                </li>
                                <li v-if="developerMode" class="flex gap-2.5">
                                    <Check class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />Use the Theme Builder to
                                    design headers, footers and templates.
                                </li>
                                <li class="flex gap-2.5">
                                    <Check class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />Use
                                    <button type="button" class="font-bold text-violet-700 hover:underline" @click="openDemoImport">
                                        Import Demo
                                    </button>
                                    to load starter content in minutes.
                                </li>
                            </ul>
                        </section>
                    </aside>
                </div>
                <section
                    v-if="canViewMarketplace || canViewStarterSites"
                    class="mt-6 grid items-center gap-5 overflow-hidden rounded-[15px] border border-[#e5e1ed] bg-gradient-to-r from-white to-[#f4edff] p-5 md:grid-cols-[240px_1fr] md:p-6"
                >
                    <div class="grid h-[135px] place-items-center rounded-xl bg-[#eee5ff]">
                        <div class="flex items-end gap-2">
                            <div class="h-20 w-12 rounded-t-lg border border-violet-200 bg-white p-2">
                                <div class="mb-2 h-2 rounded bg-violet-600" />
                                <div class="space-y-1">
                                    <div class="h-1 rounded bg-violet-200" />
                                    <div class="h-1 rounded bg-violet-200" />
                                    <div class="h-5 rounded bg-purple-100" />
                                </div>
                            </div>
                            <div class="h-28 w-16 rounded-t-lg border border-violet-200 bg-white p-2 shadow">
                                <div class="mb-3 h-2 rounded bg-violet-700" />
                                <div class="space-y-1.5">
                                    <div class="h-2 rounded bg-violet-200" />
                                    <div class="h-2 rounded bg-violet-200" />
                                    <div class="h-7 rounded bg-purple-100" />
                                </div>
                            </div>
                            <div class="h-16 w-12 rounded-t-lg border border-violet-200 bg-white p-2">
                                <div class="mb-2 h-2 rounded bg-violet-500" />
                                <div class="h-1 rounded bg-violet-200" />
                            </div>
                        </div>
                    </div>
                    <div>
                        <h2 class="text-[23px] font-extrabold tracking-tight">Explore More Themes</h2>
                        <p class="mt-1 max-w-[600px] text-[14px] leading-6">
                            Find professionally designed themes in the Branble Marketplace, or get started quickly with a ready-made Starter Website.
                        </p>
                        <div class="mt-4 flex flex-wrap gap-3">
                            <Button
                                v-if="canViewMarketplace"
                                class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5"
                                @click="browse('marketplace')"
                                ><ShoppingCart class="mr-2 size-[18px]" />Browse Marketplace</Button
                            ><Button
                                v-if="canViewStarterSites"
                                variant="outline"
                                class="h-11 rounded-[10px] border-[#cfc5e2] bg-white px-5"
                                @click="browse('starters')"
                                ><Layers3 class="mr-2 size-[18px]" />Browse Starter Websites</Button
                            >
                        </div>
                    </div>
                </section>
            </main>
        </div>
        <ThemeInstallDialog v-model:open="installOpen" :can-activate="canActivateThemes" @installed="onInstalled" />
    </AppLayout>
</template>
