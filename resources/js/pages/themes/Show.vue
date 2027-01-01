<script setup lang="ts">
import { useDeveloperMode } from '@/composables/useDeveloperMode';

import { fontLinks } from '@/lib/google-fonts';
import ThemeAlertBanner from '@/components/themes/ThemeAlertBanner.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import {
    activateTheme,
    compareThemeResource,
    createChildTheme,
    deactivateTheme,
    executeStarterImport,
    exportChildThemeUrl,
    getTheme,
    getThemeDiagnostics,
    inspectThemeDemo,
    previewThemeTemplate,
    resetThemeResource,
    uninstallTheme,
    updateTheme,
} from '@/lib/themes-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type {
    StarterImportOperation,
    ThemeCompatibilityReport,
    ThemeDiagnosticsReport,
    ThemePackage,
    ThemePreviewResult,
} from '@/types/themes';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    Activity,
    ArrowLeft,
    Check,
    CheckCircle2,
    ChevronRight,
    Download,
    Eye,
    FileCode2,
    Folder,
    GitBranch,
    Image as ImagePlaceholder,
    Layers3,
    Lightbulb,
    LayoutGrid,
    Monitor,
    PanelTop,
    Palette,
    Pencil,
    Power,
    RefreshCw,
    ShieldCheck,
    Smartphone,
    Sparkles,
    Tablet,
    Trash2,
    Upload,
} from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';

const developerMode = useDeveloperMode();
const props = defineProps<{ themeId: string }>();

const {
    canViewThemes,
    canActivateThemes,
    canDevelopThemes,
    canUpdateThemes,
    canDeleteThemes,
    canCreateChildThemes,
    canManageThemeOverrides,
    canExportThemes,
    canImportStarterSites,
    canManageThemeAreas,
    canManageThemeParts,
} = useCmsPermissions();


const theme = ref<ThemePackage | null>(null);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const flashTitle = ref('');
const flashVariant = ref<'success' | 'info' | 'warning'>('success');
const acting = ref(false);
const updateReport = ref<Record<string, unknown> | null>(null);
const compatibility = ref<ThemeCompatibilityReport | null>(null);
const diagnostics = ref<ThemeDiagnosticsReport | null>(null);
const preview = ref<ThemePreviewResult | null>(null);
const previewViewport = ref<'desktop' | 'tablet' | 'mobile'>('desktop');
const sitePreviewOpen = ref(false);
const sitePreviewRoute = ref('/');
const sitePreviewKey = ref(0);
const sitePreviewViewport = ref<'desktop' | 'tablet' | 'mobile'>('desktop');
const demoImportActing = ref(false);
const demoImportResult = ref<StarterImportOperation | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const childName = ref('');
const compareResult = ref<Record<string, unknown> | null>(null);
const resourceFilter = ref<'all' | 'templates' | 'customized'>('all');

const isChildTheme = computed(() => theme.value?.theme_type === 'child');
const canCreateChild = computed(() => Boolean(canCreateChildThemes.value && theme.value && theme.value.theme_type !== 'child'));

const customizedCount = computed(
    () => theme.value?.resources?.filter((row) => row.is_customized).length ?? theme.value?.customized_count ?? 0,
);
const resourceCount = computed(() => theme.value?.resources?.length ?? 0);
const templateCount = computed(
    () => theme.value?.resources?.filter((row) => row.resource_type === 'template').length ?? theme.value?.template_count ?? 0,
);

const templateResources = computed(() => theme.value?.resources?.filter((row) => row.resource_type === 'template') ?? []);

const filteredResources = computed(() => {
    const rows = theme.value?.resources ?? [];
    if (resourceFilter.value === 'templates') {
        return rows.filter((row) => row.resource_type === 'template');
    }
    if (resourceFilter.value === 'customized') {
        return rows.filter((row) => row.is_customized || row.override_source === 'child_override');
    }
    return rows;
});

const themeTypeLabel = computed(() => {
    if (isChildTheme.value) return 'Child Theme';
    if (theme.value?.theme_type === 'parent') return 'Parent Theme';
    return 'Standalone Theme';
});

const previewSrcdoc = computed(() => {
    if (!preview.value) {
        return '';
    }
    const css = preview.value.css ?? '';
    const html = preview.value.html ?? '';
    return `<!DOCTYPE html><html><head><meta charset="utf-8">${fontLinks(css)}<style>${css}</style></head><body>${html}</body></html>`;
});

const previewFrameWidth = computed(() => {
    if (previewViewport.value === 'mobile') return '390px';
    if (previewViewport.value === 'tablet') return '768px';
    return '100%';
});

const sitePreviewSrc = computed(() => {
    const base = theme.value?.site_preview_path || (theme.value ? `/theme-preview/${theme.value.id}` : '');
    if (!base) {
        return '';
    }
    const normalized = base.endsWith('/') ? base : `${base}/`;
    return sitePreviewRoute.value === '/' ? normalized : `${normalized.replace(/\/$/, '')}${sitePreviewRoute.value}`;
});

const sitePreviewFrameWidth = computed(() => {
    if (sitePreviewViewport.value === 'mobile') return '390px';
    if (sitePreviewViewport.value === 'tablet') return '768px';
    return '100%';
});

async function load() {
    if (!canViewThemes.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        theme.value = await getTheme(props.themeId);
        compatibility.value = theme.value.compatibility ?? null;
        try {
            diagnostics.value = await getThemeDiagnostics(props.themeId);
        } catch {
            diagnostics.value = null;
        }
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load theme.';
        }
    } finally {
        loading.value = false;
    }
}

function showFlash(message: string, title = 'Success', variant: 'success' | 'info' | 'warning' = 'success') {
    flash.value = message;
    flashTitle.value = title;
    flashVariant.value = variant;
    error.value = null;
    toast[variant](message, { title });
}

async function activate() {
    if (!theme.value || !canActivateThemes.value) {
        return;
    }
    if (compatibility.value && !compatibility.value.compatible) {
        error.value = 'Resolve compatibility errors before activating this theme.';
        return;
    }
    if (compatibility.value?.warnings?.length && !confirm('This theme has compatibility warnings. Activate anyway?')) {
        return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
        theme.value = await activateTheme(theme.value.id);
        compatibility.value = theme.value.compatibility ?? compatibility.value;
        showFlash(`“${theme.value.name}” is now the active theme.`, 'Theme activated');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Activation failed.';
        notifyApiError(err, { fallback: 'Activation failed.', dedupeKey: 'theme-activate' });
    } finally {
        acting.value = false;
    }
}

async function deactivate() {
    if (!theme.value || !canActivateThemes.value || !theme.value.is_active) {
        return;
    }
    if (
        !confirm(
            `Deactivate “${theme.value.name}”? The public site will fall back to CMS defaults (templates and design tokens) until another theme is activated.`,
        )
    ) {
        return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
        theme.value = await deactivateTheme(theme.value.id);
        compatibility.value = theme.value.compatibility ?? compatibility.value;
        showFlash(`“${theme.value.name}” was deactivated.`, 'Theme deactivated');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Deactivation failed.';
        notifyApiError(err, { fallback: 'Deactivation failed.', dedupeKey: 'theme-deactivate' });
    } finally {
        acting.value = false;
    }
}

async function onUpdate(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !theme.value || !canUpdateThemes.value) {
        return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    updateReport.value = null;
    try {
        const result = await updateTheme(theme.value.id, file);
        theme.value = result.theme;
        updateReport.value = result.report;
        compatibility.value = result.compatibility ?? theme.value.compatibility ?? null;
        showFlash('Package updated. Customizations were preserved where marked.', 'Theme updated');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : (err as { error?: { message?: string } })?.error?.message || 'Update failed.';
        notifyApiError(err, { fallback: 'Update failed.', dedupeKey: 'theme-update' });
    } finally {
        acting.value = false;
        input.value = '';
    }
}

async function resetResource(resourceId: string, label: string) {
    if (!theme.value || !(canUpdateThemes.value || canManageThemeOverrides.value)) {
        return;
    }
    const toParent = isChildTheme.value;
    const message = toParent
        ? `Reset "${label}" to Parent? This removes the Child Theme Override and restores inheritance.`
        : `Reset "${label}" to the package version? Other customizations will be kept.`;
    if (!confirm(message)) {
        return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
        const result = await resetThemeResource(theme.value.id, resourceId);
        theme.value = result.theme;
        showFlash(
            toParent ? `“${label}” was reset to Parent.` : `“${label}” was restored to the package version.`,
            toParent ? 'Reset to Parent' : 'Resource reset',
        );
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Reset failed.';
        notifyApiError(err, { fallback: 'Reset failed.', dedupeKey: 'theme-reset' });
    } finally {
        acting.value = false;
    }
}

async function createChild() {
    if (!theme.value || !canCreateChild.value) {
        return;
    }
    const name = childName.value.trim() || `${theme.value.name} Child`;
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
        const result = await createChildTheme(theme.value.id, { name, activate: false });
        showFlash(`Child Theme “${result.theme.name}” created.`, 'Create Child Theme');
        router.visit(adminUrl(`/themes/${result.theme.id}`));
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to create Child Theme.';
        notifyApiError(err, { fallback: 'Unable to create Child Theme.', dedupeKey: 'theme-child' });
        acting.value = false;
    }
}

async function compareOverride(resourceId: string) {
    if (!theme.value) {
        return;
    }
    acting.value = true;
    error.value = null;
    try {
        compareResult.value = await compareThemeResource(theme.value.id, resourceId);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Compare failed.';
        compareResult.value = null;
    } finally {
        acting.value = false;
    }
}

function exportChild() {
    if (!theme.value || !canExportThemes.value) {
        return;
    }
    window.location.href = exportChildThemeUrl(theme.value.id);
}

async function runPreview(templateId: string) {
    if (!theme.value) {
        return;
    }
    acting.value = true;
    error.value = null;
    try {
        preview.value = await previewThemeTemplate(theme.value.id, templateId, previewViewport.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Preview failed.';
        preview.value = null;
    } finally {
        acting.value = false;
    }
}

function openSitePreview() {
    sitePreviewOpen.value = true;
    sitePreviewRoute.value = '/';
    sitePreviewKey.value += 1;
}

function refreshSitePreview() {
    sitePreviewKey.value += 1;
}

function setSitePreviewViewport(id: string) {
    if (id === 'desktop' || id === 'tablet' || id === 'mobile') {
        sitePreviewViewport.value = id;
    }
}

async function importDemoContent() {
    if (!theme.value || !canImportStarterSites.value || !theme.value.has_demo_package) {
        return;
    }
    const confirmed = confirm(
        'Import Demo Content will add demonstration articles, pages, categories, tags, navigation menus, and related resources to this CMS installation.\n\nExisting administrator content is preserved (conflicts are skipped by default). Installation and activation do not import demo content automatically.',
    );
    if (!confirmed) {
        return;
    }
    demoImportActing.value = true;
    error.value = null;
    flash.value = null;
    try {
        const inspected = await inspectThemeDemo(theme.value.id);
        const result = await executeStarterImport(inspected.id, 'skip');
        demoImportResult.value = result;
        const outcome = (result.result ?? {}) as Record<string, unknown>;
        const counts = (outcome.counts ?? {}) as Record<string, number>;
        const createdContents = counts.contents_created ?? 0;
        const createdTerms = counts.terms_created ?? 0;
        const createdMenus = counts.menus_created ?? 0;
        const menuItems = counts.menu_items_created ?? 0;
        const skipped = counts.skipped ?? 0;
        const failed = counts.failed ?? 0;
        const unresolved = counts.unresolved_references ?? 0;
        const partial = outcome.partial === true || failed > 0 || unresolved > 0;
        flashTitle.value = partial ? 'Demo import finished with warnings' : 'Demo content imported';
        flash.value = [
            `Created content: ${createdContents}, terms: ${createdTerms}, menus: ${createdMenus}, menu items: ${menuItems}.`,
            skipped > 0 ? `Skipped: ${skipped}.` : null,
            unresolved > 0 ? `Unresolved menu references: ${unresolved}.` : null,
            failed > 0 ? `Failed: ${failed}.` : null,
            'Open Content, Taxonomy, and Navigation to review. Installation/activation never imports demo content automatically.',
        ]
            .filter(Boolean)
            .join(' ');
        (partial ? toast.warning : toast.success)(flash.value, { title: flashTitle.value ?? undefined });
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Demo import failed.';
        notifyApiError(err, { fallback: 'Demo import failed.', dedupeKey: 'theme-demo-import' });
    } finally {
        demoImportActing.value = false;
    }
}

async function uninstall() {
    if (!theme.value || !canDeleteThemes.value) {
        return;
    }
    if (theme.value.is_active) {
        error.value = 'Deactivate this theme before uninstalling it.';
        return;
    }
    if (!confirm('Uninstall this theme? Package files, templates, content areas, settings, and related records will be permanently removed. Site pages, posts, and menus are not deleted.')) {
        return;
    }
    acting.value = true;
    error.value = null;
    flash.value = null;
    try {
        await uninstallTheme(theme.value.id);
        router.visit(adminUrl('/themes'));
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Uninstall failed.';
        acting.value = false;
    }
}

function resourceStatusLabel(row: { is_customized: boolean; override_source?: string | null }) {
    if (row.override_source === 'child_override') return 'Child Override';
    if (row.override_source === 'child_only') return 'Child-only';
    if (row.is_customized) return 'Customized';
    return isChildTheme.value ? 'Inherited' : 'Package';
}

function resourceStatusClass(row: { is_customized: boolean; override_source?: string | null }) {
    if (row.override_source === 'child_override' || row.is_customized) {
        return 'bg-[#fff3d6] text-[#9a6700]';
    }
    if (row.override_source === 'child_only') {
        return 'bg-[#e8f1ff] text-[#1d4ed8]';
    }
    return 'bg-[#f1eff7] text-[#66637a]';
}

function setResourceFilter(id: string) {
    if (id === 'all' || id === 'templates' || id === 'customized') {
        resourceFilter.value = id;
    }
}

function setPreviewViewport(id: string) {
    if (id === 'desktop' || id === 'tablet' || id === 'mobile') {
        previewViewport.value = id;
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head :title="theme?.name ?? 'Theme'" />

    <AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
                <div class="mb-5">
                    <Link
                        :href="adminUrl('/themes')"
                        class="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b5674] hover:text-violet-700"
                    >
                        <ArrowLeft class="size-4" />
                        Back to Themes
                    </Link>
                </div>

                <header class="mb-7 flex flex-wrap items-start justify-between gap-4">
                    <div class="flex min-w-0 items-start gap-4">
                        <div class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                            <Palette class="size-[22px]" />
                        </div>
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-2">
                                <h1 class="text-[22px] font-extrabold leading-tight tracking-[-.03em]">
                                    {{ theme?.name ?? 'Theme details' }}
                                </h1>
                                <span
                                    v-if="theme?.is_active"
                                    class="inline-flex items-center gap-1 rounded-full bg-[#d8fbe3] px-3 py-1 text-[11px] font-bold text-[#087536]"
                                >
                                    <Check class="size-3.5" />Active
                                </span>
                                <span
                                    v-if="theme"
                                    class="rounded-full bg-[#f1eff7] px-3 py-1 text-[11px] font-bold text-[#4b4663]"
                                >
                                    {{ themeTypeLabel }}
                                </span>
                            </div>
                            <p class="mt-1 text-[14px] font-medium text-[#4b4663]">
                                <template v-if="theme">
                                    {{ theme.package_id }} · v{{ theme.version }}
                                    <span v-if="theme.author?.name"> · {{ theme.author.name }}</span>
                                </template>
                                <template v-else>Inspect package details, resources, and activation status.</template>
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2.5">
                        <Button
                            v-if="canActivateThemes && theme && !theme.is_active"
                            class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                            :disabled="acting"
                            @click="activate"
                        >
                            <CheckCircle2 class="mr-2 size-[17px]" />Activate Theme
                        </Button>
                        <Button
                            v-if="canActivateThemes && theme?.is_active"
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            :disabled="acting"
                            @click="deactivate"
                        >
                            <Power class="mr-2 size-[17px]" />Deactivate
                        </Button>
                        <Button
                            v-if="theme"
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            @click="openSitePreview"
                        >
                            <Eye class="mr-2 size-[17px]" />Site Preview
                        </Button>
                        <Button
                            v-if="theme?.has_demo_package && canImportStarterSites"
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            :disabled="demoImportActing || acting"
                            @click="importDemoContent"
                        >
                            <Sparkles class="mr-2 size-[17px]" />Import Demo Content
                        </Button>
                        <Button
                            v-if="canUpdateThemes"
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            :disabled="acting"
                            @click="fileInput?.click()"
                        >
                            <Upload class="mr-2 size-[17px]" />
                            {{ isChildTheme ? 'Update Child Theme' : 'Update Package' }}
                        </Button>
                        <Button
                            v-if="canExportThemes && isChildTheme"
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            :disabled="acting"
                            @click="exportChild"
                        >
                            <Download class="mr-2 size-[17px]" />Export
                        </Button>
                        <Button
                            v-if="canDeleteThemes && theme"
                            variant="outline"
                            class="h-11 rounded-[10px] border-red-200 bg-white px-4 text-[13px] text-red-600 hover:bg-red-50"
                            :disabled="acting || theme.is_active"
                            :title="theme.is_active ? 'Deactivate this theme before uninstalling it.' : undefined"
                            @click="uninstall"
                        >
                            <Trash2 class="mr-2 size-[17px]" />Uninstall
                        </Button>
                        <input ref="fileInput" type="file" accept=".zip,application/zip" class="hidden" @change="onUpdate" />
                    </div>
                </header>

                <div v-if="forbidden || flash || error" class="mb-4 space-y-2">
                    <ThemeAlertBanner
                        v-if="forbidden"
                        variant="error"
                        title="Permission required"
                        message="You do not have permission to view this theme."
                        :dismissible="false"
                    />
                    <ThemeAlertBanner
                        v-else-if="error"
                        variant="error"
                        title="Something went wrong"
                        :message="error"
                        @dismiss="error = null"
                    />
                    <ThemeAlertBanner
                        v-if="flash"
                        :variant="flashVariant"
                        :title="flashTitle || undefined"
                        :message="flash"
                        @dismiss="flash = null"
                    />
                </div>

                <div v-if="loading" class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                    <Skeleton class="h-[420px] w-full rounded-[15px]" />
                    <div class="space-y-4">
                        <Skeleton class="h-48 w-full rounded-[15px]" />
                        <Skeleton class="h-40 w-full rounded-[15px]" />
                    </div>
                </div>

                <template v-else-if="theme && !forbidden">
                    <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                        <div class="min-w-0 space-y-4">
                            <section
                                class="overflow-hidden rounded-[15px] border border-[#e5e1ed] bg-white shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div
                                    class="relative grid min-h-[220px] place-items-center overflow-hidden bg-gradient-to-br from-[#f3ecff] via-[#e8e9ff] to-[#fbe8f0] p-6 md:min-h-[280px]"
                                >
                                    <div
                                        class="absolute inset-0 bg-[radial-gradient(circle_at_70%_35%,rgba(154,104,255,.2),transparent_40%),linear-gradient(135deg,transparent_55%,rgba(126,81,210,.14))]"
                                    />
                                    <div
                                        class="relative grid size-[88px] place-items-center rounded-[22px] border border-white/80 bg-white/75 text-violet-500 shadow-sm"
                                    >
                                        <ImagePlaceholder class="size-10" />
                                    </div>
                                    <div class="absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-2">
                                        <span
                                            class="rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#302d45] shadow-sm"
                                        >
                                            Format {{ theme.format_version }}
                                        </span>
                                        <span
                                            class="rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#302d45] shadow-sm"
                                        >
                                            Requires Branble {{ theme.required_bhekor_version || '—' }}
                                        </span>
                                    </div>
                                </div>
                                <div class="grid gap-4 border-t border-[#efedf3] p-5 sm:grid-cols-4">
                                    <div>
                                        <p class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Resources</p>
                                        <p class="mt-1 text-[22px] font-extrabold tracking-tight">{{ resourceCount }}</p>
                                    </div>
                                    <div>
                                        <p class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Templates</p>
                                        <p class="mt-1 text-[22px] font-extrabold tracking-tight">{{ templateCount }}</p>
                                    </div>
                                    <div>
                                        <p class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Customized</p>
                                        <p class="mt-1 text-[22px] font-extrabold tracking-tight">{{ customizedCount }}</p>
                                    </div>
                                    <div>
                                        <p class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Status</p>
                                        <p class="mt-1 text-[16px] font-extrabold tracking-tight">
                                            {{ theme.is_active ? 'Active' : 'Installed' }}
                                        </p>
                                    </div>
                                </div>
                            </section>

                            <section
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="text-[16px] font-extrabold">About this theme</h2>
                                <p class="mt-2 text-[14px] leading-6 text-[#302d45]">
                                    {{ theme.description || 'No description provided for this theme package.' }}
                                </p>
                                <dl class="mt-5 grid gap-3 sm:grid-cols-2">
                                    <div class="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-4 py-3">
                                        <dt class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Package ID</dt>
                                        <dd class="mt-1 truncate text-[13px] font-semibold">{{ theme.package_id }}</dd>
                                    </div>
                                    <div class="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-4 py-3">
                                        <dt class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Version</dt>
                                        <dd class="mt-1 text-[13px] font-semibold">v{{ theme.version }}</dd>
                                    </div>
                                    <div class="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-4 py-3">
                                        <dt class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Author</dt>
                                        <dd class="mt-1 text-[13px] font-semibold">{{ theme.author?.name || '—' }}</dd>
                                    </div>
                                    <div class="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-4 py-3">
                                        <dt class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Installed</dt>
                                        <dd class="mt-1 text-[13px] font-semibold">
                                            {{ theme.installed_at ? new Date(theme.installed_at).toLocaleString() : '—' }}
                                        </dd>
                                    </div>
                                </dl>
                                <p
                                    v-if="isChildTheme && theme.parent"
                                    class="mt-4 rounded-[12px] border border-[#e8e1f7] bg-[#fbf8ff] px-4 py-3 text-[13px]"
                                >
                                    <span class="font-semibold text-violet-800">Parent Theme:</span>
                                    <Link
                                        :href="adminUrl(`/themes/${theme.parent.id}`)"
                                        class="ml-1 font-semibold text-violet-700 hover:underline"
                                    >
                                        {{ theme.parent.name }} ({{ theme.parent.package_id }} · v{{ theme.parent.version }})
                                    </Link>
                                </p>
                                <p v-if="isChildTheme" class="mt-3 text-[13px] text-[#5b5674]">
                                    Inherited templates:
                                    <b>{{ theme.inherited_count ?? theme.inheritance?.inherited?.length ?? 0 }}</b>
                                    · Child Theme Overrides:
                                    <b>{{ theme.override_count ?? theme.inheritance?.overridden?.length ?? 0 }}</b>
                                </p>
                            </section>

                            <section
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2 class="flex items-center gap-2 text-[16px] font-extrabold">
                                            <Folder class="size-5 text-violet-700" />
                                            Resources
                                        </h2>
                                        <p class="mt-1 text-[13px] text-[#5b5674]">
                                            Templates, design tokens, and other package files registered for this theme.
                                        </p>
                                    </div>
                                    <div class="inline-flex rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                                        <button
                                            v-for="entry in [
                                                { id: 'all', label: 'All' },
                                                { id: 'templates', label: 'Templates' },
                                                { id: 'customized', label: 'Customized' },
                                            ]"
                                            :key="entry.id"
                                            class="rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition"
                                            :class="
                                                resourceFilter === entry.id
                                                    ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white shadow-sm'
                                                    : 'text-[#302d45] hover:bg-white'
                                            "
                                            @click="setResourceFilter(entry.id)"
                                        >
                                            {{ entry.label }}
                                        </button>
                                    </div>
                                </div>

                                <ul v-if="filteredResources.length" class="divide-y divide-[#efedf3] overflow-hidden rounded-[12px] border border-[#efedf3]">
                                    <li
                                        v-for="row in filteredResources"
                                        :key="row.id"
                                        class="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3.5"
                                    >
                                        <div class="min-w-0">
                                            <div class="flex flex-wrap items-center gap-2">
                                                <span
                                                    class="inline-flex items-center gap-1.5 rounded-full bg-[#efe6ff] px-2.5 py-1 text-[11px] font-bold text-violet-800"
                                                >
                                                    <FileCode2 class="size-3.5" />
                                                    {{ row.resource_type }}
                                                </span>
                                                <span
                                                    class="rounded-full px-2.5 py-1 text-[11px] font-bold"
                                                    :class="resourceStatusClass(row)"
                                                >
                                                    {{ resourceStatusLabel(row) }}
                                                </span>
                                            </div>
                                            <p class="mt-1.5 truncate text-[13px] font-semibold text-[#211c3a]">
                                                {{ row.package_path }}
                                            </p>
                                        </div>
                                        <div class="flex flex-wrap items-center gap-2">
                                            <Button
                                                v-if="row.resource_type === 'template' && row.local_document_id"
                                                variant="outline"
                                                size="sm"
                                                class="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                                :disabled="acting"
                                                @click="runPreview(row.local_document_id)"
                                            >
                                                <Eye class="mr-1.5 size-3.5" />Preview
                                            </Button>
                                            <Button
                                                v-if="developerMode && row.local_document_id"
                                                variant="outline"
                                                size="sm"
                                                class="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                                as-child
                                            >
                                                <Link :href="adminUrl(`/builder/${row.local_document_id}/edit`)">
                                                    <Pencil class="mr-1.5 size-3.5" />Edit
                                                </Link>
                                            </Button>
                                            <Button
                                                v-if="isChildTheme && row.override_source === 'child_override'"
                                                variant="outline"
                                                size="sm"
                                                class="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                                :disabled="acting"
                                                @click="compareOverride(row.id)"
                                            >
                                                Compare Parent
                                            </Button>
                                            <Button
                                                v-if="
                                                    (canUpdateThemes || canManageThemeOverrides) &&
                                                    (row.is_customized || row.override_source === 'child_override') &&
                                                    (row.resource_type === 'template' || row.resource_type === 'design_tokens')
                                                "
                                                variant="outline"
                                                size="sm"
                                                class="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                                :disabled="acting"
                                                @click="resetResource(row.id, row.package_path)"
                                            >
                                                {{
                                                    isChildTheme && row.override_source === 'child_override'
                                                        ? 'Reset to Parent'
                                                        : 'Reset'
                                                }}
                                            </Button>
                                        </div>
                                    </li>
                                </ul>
                                <p
                                    v-else
                                    class="rounded-[12px] border border-dashed border-[#dfdbea] bg-[#faf9fd] px-4 py-8 text-center text-[13px] text-[#66637a]"
                                >
                                    {{
                                        theme.resources?.length
                                            ? 'No resources match this filter.'
                                            : 'No resources registered for this theme.'
                                    }}
                                </p>
                                <p v-if="!templateResources.length" class="mt-3 text-[12px] text-[#8a859f]">
                                    Installed-theme preview is available for template resources. Previewing uninstalled ZIP
                                    packages is not supported.
                                </p>
                            </section>

                            <section
                                v-if="sitePreviewOpen && theme"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 class="text-[16px] font-extrabold">Site preview</h2>
                                        <p class="mt-1 text-[12px] text-[#8a859f]">
                                            Full-site preview of this theme
                                            <template v-if="theme.has_demo_package">
                                                using isolated demonstration content
                                            </template>
                                            <template v-else>
                                                using your current CMS content
                                            </template>
                                            . Does not activate the theme or write demo content.
                                        </p>
                                    </div>
                                    <div class="flex flex-wrap items-center gap-2">
                                        <div class="inline-flex rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                                            <button
                                                v-for="entry in [
                                                    { id: 'desktop', icon: Monitor, label: 'Desktop' },
                                                    { id: 'tablet', icon: Tablet, label: 'Tablet' },
                                                    { id: 'mobile', icon: Smartphone, label: 'Mobile' },
                                                ]"
                                                :key="entry.id"
                                                class="inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition"
                                                :class="
                                                    sitePreviewViewport === entry.id
                                                        ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white shadow-sm'
                                                        : 'text-[#302d45] hover:bg-white'
                                                "
                                                :aria-label="entry.label"
                                                @click="setSitePreviewViewport(entry.id)"
                                            >
                                                <component :is="entry.icon" class="size-3.5" />
                                                <span class="hidden sm:inline">{{ entry.label }}</span>
                                            </button>
                                        </div>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            class="h-9 rounded-[8px] border-[#ded9eb]"
                                            @click="refreshSitePreview"
                                        >
                                            <RefreshCw class="mr-1.5 size-3.5" />Refresh
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            class="h-9 rounded-[8px] border-[#ded9eb]"
                                            @click="sitePreviewOpen = false"
                                        >
                                            Close
                                        </Button>
                                    </div>
                                </div>
                                <div class="overflow-auto rounded-[12px] border border-[#efedf3] bg-[#f3f1f8] p-3">
                                    <iframe
                                        :key="sitePreviewKey"
                                        title="Theme site preview"
                                        class="mx-auto min-h-[520px] overflow-hidden rounded-[10px] border border-[#e5e1ed] bg-white transition-[width]"
                                        :style="{ width: sitePreviewFrameWidth, height: '70vh' }"
                                        :src="sitePreviewSrc"
                                    />
                                </div>
                            </section>

                            <section
                                v-if="preview"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 class="text-[16px] font-extrabold">Template preview</h2>
                                        <p class="mt-1 text-[12px] text-[#8a859f]">
                                            Preview does not activate the theme or change published content.
                                        </p>
                                    </div>
                                    <div class="inline-flex rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                                        <button
                                            v-for="entry in [
                                                { id: 'desktop', icon: Monitor, label: 'Desktop' },
                                                { id: 'tablet', icon: Tablet, label: 'Tablet' },
                                                { id: 'mobile', icon: Smartphone, label: 'Mobile' },
                                            ]"
                                            :key="entry.id"
                                            class="inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition"
                                            :class="
                                                previewViewport === entry.id
                                                    ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white shadow-sm'
                                                    : 'text-[#302d45] hover:bg-white'
                                            "
                                            :aria-label="entry.label"
                                            @click="setPreviewViewport(entry.id)"
                                        >
                                            <component :is="entry.icon" class="size-3.5" />
                                            <span class="hidden sm:inline">{{ entry.label }}</span>
                                        </button>
                                    </div>
                                </div>
                                <div class="overflow-auto rounded-[12px] border border-[#efedf3] bg-[#f3f1f8] p-3">
                                    <iframe
                                        title="Theme template preview"
                                        class="mx-auto min-h-[360px] overflow-hidden rounded-[10px] border border-[#e5e1ed] bg-white transition-[width]"
                                        sandbox=""
                                        :style="{ width: previewFrameWidth }"
                                        :srcdoc="previewSrcdoc"
                                    />
                                </div>
                            </section>

                            <section
                                v-if="compareResult"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="mb-3 flex items-center justify-between gap-2">
                                    <h2 class="text-[16px] font-extrabold">Compare Parent and Child</h2>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        class="h-9 rounded-[8px] border-[#ded9eb]"
                                        @click="compareResult = null"
                                    >
                                        Clear
                                    </Button>
                                </div>
                                <pre class="overflow-x-auto rounded-[12px] bg-[#f8f7fc] p-4 text-xs text-[#302d45]">{{
                                    JSON.stringify(compareResult, null, 2)
                                }}</pre>
                            </section>

                            <section
                                v-if="updateReport"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="mb-3 flex items-center justify-between gap-2">
                                    <h2 class="text-[16px] font-extrabold">Last update report</h2>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        class="h-9 rounded-[8px] border-[#ded9eb]"
                                        @click="updateReport = null"
                                    >
                                        Clear
                                    </Button>
                                </div>
                                <pre class="overflow-x-auto rounded-[12px] bg-[#f8f7fc] p-4 text-xs text-[#302d45]">{{
                                    JSON.stringify(updateReport, null, 2)
                                }}</pre>
                            </section>
                        </div>

                        <aside class="space-y-4 xl:sticky xl:top-[78px]">
                            <section
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="flex gap-4">
                                    <div
                                        class="grid h-[112px] w-[96px] shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#f3ecff] to-[#e6e7ff] text-violet-500"
                                    >
                                        <ImagePlaceholder class="size-8" />
                                    </div>
                                    <div class="min-w-0">
                                        <h2 class="text-[17px] font-extrabold leading-tight">{{ theme.name }}</h2>
                                        <span
                                            v-if="theme.is_active"
                                            class="mt-2 inline-block rounded-full bg-[#d8fbe3] px-3 py-1 text-[11px] font-bold text-green-800"
                                        >
                                            Active Theme
                                        </span>
                                        <p class="mt-2 text-[12px]">
                                            Version: <b>v{{ theme.version }}</b>
                                        </p>
                                        <p class="mt-1 text-[12px]">
                                            Type: <b>{{ themeTypeLabel }}</b>
                                        </p>
                                        <p class="mt-1 text-[12px]">
                                            By:
                                            <b class="text-violet-800">{{ theme.author?.name || 'Unknown' }}</b>
                                        </p>
                                    </div>
                                </div>

                                <div class="mt-4 divide-y divide-[#efedf3]">
                                    <button
                                        v-if="canActivateThemes && !theme.is_active"
                                        class="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                                        :disabled="acting"
                                        @click="activate"
                                    >
                                        <CheckCircle2 class="size-[18px]" />Activate Theme
                                        <ChevronRight class="ml-auto size-4" />
                                    </button>
                                    <button
                                        v-if="canActivateThemes && theme.is_active"
                                        class="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                                        :disabled="acting"
                                        @click="deactivate"
                                    >
                                        <Power class="size-[18px]" />Deactivate
                                        <ChevronRight class="ml-auto size-4" />
                                    </button>
                                    <button
                                        v-if="canUpdateThemes"
                                        class="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                                        :disabled="acting"
                                        @click="fileInput?.click()"
                                    >
                                        <RefreshCw class="size-[18px]" />Update Package
                                        <ChevronRight class="ml-auto size-4" />
                                    </button>
                                    <Link
                                        v-if="developerMode && canDevelopThemes"
                                        :href="adminUrl('/themes/develop')"
                                        class="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                                    >
                                        <Layers3 class="size-[18px]" />Theme Development
                                        <ChevronRight class="ml-auto size-4" />
                                    </Link>
                                    <Link
                                        v-if="canManageThemeAreas"
                                        :href="adminUrl(`/themes/${theme.id}/content-areas`)"
                                        class="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                                    >
                                        <LayoutGrid class="size-[18px]" />Content Areas
                                        <ChevronRight class="ml-auto size-4" />
                                    </Link>
                                    <Link
                                        v-if="canManageThemeParts"
                                        :href="adminUrl(`/themes/${theme.id}/template-parts`)"
                                        class="flex h-10 w-full items-center gap-3 text-left text-[13px] font-semibold hover:text-violet-700"
                                    >
                                        <PanelTop class="size-[18px]" />Template Parts
                                        <ChevronRight class="ml-auto size-4" />
                                    </Link>
                                </div>
                            </section>

                            <section
                                v-if="diagnostics"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                                    <Activity class="size-5 text-violet-700" />
                                    Runtime diagnostics
                                </h2>
                                <div
                                    class="rounded-[12px] px-3 py-2.5 text-[13px] font-semibold"
                                    :class="
                                        diagnostics.healthy
                                            ? 'bg-[#d8fbe3] text-[#087536]'
                                            : 'bg-[#ffe8e8] text-[#b42318]'
                                    "
                                >
                                    {{ diagnostics.runtime.message }}
                                </div>
                                <dl class="mt-3 grid gap-2 text-[12px] text-[#4b4663]">
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Framework</dt>
                                        <dd class="font-semibold">{{ diagnostics.frontend.framework || '—' }}</dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Entry</dt>
                                        <dd class="max-w-[60%] truncate font-mono text-[11px]" :title="diagnostics.frontend.entry || ''">
                                            {{ diagnostics.frontend.entry || '—' }}
                                            <span v-if="diagnostics.frontend.entry">
                                                ({{ diagnostics.frontend.entry_exists ? 'found' : 'missing' }})
                                            </span>
                                        </dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Executable frontend</dt>
                                        <dd class="font-semibold">
                                            {{ diagnostics.executable_frontend.approved ? 'approved' : 'not approved' }}
                                        </dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Site frontend</dt>
                                        <dd class="font-semibold">{{ diagnostics.site_frontend }}</dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Status</dt>
                                        <dd class="font-mono text-[11px]">{{ diagnostics.runtime.status }}</dd>
                                    </div>
                                </dl>
                                <ul
                                    v-if="diagnostics.corrective_actions?.length"
                                    class="mt-3 list-decimal space-y-1.5 pl-4 text-[12px] text-[#5b5674]"
                                >
                                    <li v-for="(action, index) in diagnostics.corrective_actions" :key="`d-${index}`">
                                        {{ action }}
                                    </li>
                                </ul>
                            </section>

                            <section
                                v-if="compatibility"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                                    <ShieldCheck class="size-5 text-violet-700" />
                                    Compatibility
                                </h2>
                                <div
                                    class="rounded-[12px] px-3 py-2.5 text-[13px] font-semibold"
                                    :class="
                                        compatibility.compatible
                                            ? 'bg-[#d8fbe3] text-[#087536]'
                                            : 'bg-[#ffe8e8] text-[#b42318]'
                                    "
                                >
                                    {{
                                        compatibility.compatible
                                            ? 'Compatible with this Branble runtime.'
                                            : 'Compatibility errors block activation.'
                                    }}
                                </div>
                                <p class="mt-2 text-[11px] leading-4 text-[#8a859f]">
                                    Package signatures are not verified. Cryptographic trust is not claimed.
                                </p>
                                <ul
                                    v-if="compatibility.errors.length"
                                    class="mt-3 space-y-1.5 text-[12px] text-[#b42318]"
                                >
                                    <li v-for="(issue, index) in compatibility.errors" :key="`e-${index}`">
                                        {{ issue.message }}
                                    </li>
                                </ul>
                                <ul
                                    v-if="compatibility.warnings.length"
                                    class="mt-3 space-y-1.5 text-[12px] text-[#9a6700]"
                                >
                                    <li v-for="(issue, index) in compatibility.warnings" :key="`w-${index}`">
                                        {{ issue.message }}
                                    </li>
                                </ul>
                            </section>

                            <section
                                v-if="canCreateChild"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="mb-2 flex items-center gap-2 text-[16px] font-extrabold">
                                    <GitBranch class="size-5 text-violet-700" />
                                    Create Child Theme
                                </h2>
                                <p class="text-[12px] leading-[18px] text-[#5b5674]">
                                    Inherit this parent and keep customizations in a child package so the parent stays
                                    updateable.
                                </p>
                                <label class="mt-3 block text-[12px] font-semibold text-[#4b4663]" for="child-theme-name">
                                    Child Theme name
                                </label>
                                <Input
                                    id="child-theme-name"
                                    v-model="childName"
                                    class="mt-1.5 h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                    :placeholder="`${theme.name} Child`"
                                />
                                <Button
                                    class="mt-3 h-10 w-full rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[13px]"
                                    :disabled="acting"
                                    @click="createChild"
                                >
                                    Create Child Theme
                                </Button>
                            </section>

                            <section
                                v-if="theme.child_themes?.length"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="mb-3 text-[16px] font-extrabold">Child Themes</h2>
                                <ul class="divide-y divide-[#efedf3] overflow-hidden rounded-[12px] border border-[#efedf3]">
                                    <li
                                        v-for="child in theme.child_themes"
                                        :key="child.id"
                                        class="flex items-center justify-between gap-2 px-3 py-2.5 text-[13px]"
                                    >
                                        <Link
                                            :href="adminUrl(`/themes/${child.id}`)"
                                            class="min-w-0 truncate font-semibold hover:text-violet-700"
                                        >
                                            {{ child.name }}
                                            <span class="block text-[11px] font-medium text-[#8a859f]">
                                                {{ child.package_id }} · v{{ child.version }}
                                            </span>
                                        </Link>
                                        <span
                                            v-if="child.is_active"
                                            class="shrink-0 rounded-full bg-[#d8fbe3] px-2 py-0.5 text-[10px] font-bold text-green-800"
                                        >
                                            Active
                                        </span>
                                    </li>
                                </ul>
                            </section>

                            <section
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                                    <Lightbulb class="size-5 text-violet-700" />Theme Tips
                                </h2>
                                <ul class="space-y-2.5 text-[12px] leading-[18px]">
                                    <li class="flex gap-2.5">
                                        <Check
                                            class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                        />
                                        Theme updates won’t overwrite your content or marked customizations.
                                    </li>
                                    <li class="flex gap-2.5">
                                        <Check
                                            class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                        />
                                        Preview your theme here without activating it.
                                    </li>
                                    <li class="flex gap-2.5">
                                        <Check
                                            class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                        />
                                        Use a Child Theme when you need lasting customizations on an updatable parent.
                                    </li>
                                </ul>
                            </section>
                        </aside>
                    </div>
                </template>
            </main>
        </div>
    </AppLayout>
</template>
