<script setup lang="ts">
import { useDeveloperMode } from '@/composables/useDeveloperMode';

import ThemeAlertBanner from '@/components/themes/ThemeAlertBanner.vue';
import ThemeFieldControl from '@/components/themes/ThemeFieldControl.vue';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { listThemeContentAreas, resetThemeContentArea, updateThemeContentArea } from '@/lib/themes-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItemType } from '@/types';
import type { ThemeContentArea } from '@/types/themes';
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft, ExternalLink, Eye, RotateCcw, Save } from 'lucide-vue-next';
import { computed, onMounted, reactive, ref } from 'vue';

const developerMode = useDeveloperMode();
const props = defineProps<{ themeId: string }>();

const { canManageThemeAreas } = useCmsPermissions();

const themeName = ref('');
const isActive = ref(false);
const areas = ref<ThemeContentArea[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const busyKey = ref<string | null>(null);

/** Draft state per area key. */
const drafts = reactive<Record<string, { values: Record<string, unknown>; enabled: boolean }>>({});
const fieldErrors = reactive<Record<string, Record<string, string>>>({});
const bindInputs = reactive<Record<string, string>>({});

const breadcrumbs = computed<BreadcrumbItemType[]>(() => [
    { title: 'Themes', href: adminUrl('/themes') },
    { title: themeName.value || 'Theme', href: adminUrl(`/themes/${props.themeId}`) },
    { title: 'Content Areas', href: adminUrl(`/themes/${props.themeId}/content-areas`) },
]);

function initDraft(area: ThemeContentArea) {
    const values: Record<string, unknown> = {};
    for (const field of area.field_schema ?? []) {
        values[field.key] = area.field_values?.[field.key] ?? field.default ?? (field.type === 'boolean' ? false : '');
    }
    drafts[area.key] = { values, enabled: area.is_enabled };
    fieldErrors[area.key] = {};
    bindInputs[area.key] = bindInputs[area.key] ?? '';
}

function applyArea(next: ThemeContentArea) {
    areas.value = areas.value.map((area) => (area.key === next.key ? next : area));
    initDraft(next);
}

function messageFrom(err: unknown, fallback: string): string {
    return err instanceof ApiClientError ? err.message : fallback;
}

async function load() {
    loading.value = true;
    error.value = null;
    try {
        const payload = await listThemeContentAreas(props.themeId);
        themeName.value = payload.theme_name;
        isActive.value = payload.is_active;
        areas.value = payload.content_areas;
        areas.value.forEach(initDraft);
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = messageFrom(err, 'Unable to load content areas.');
        }
    } finally {
        loading.value = false;
    }
}

function isDirty(area: ThemeContentArea): boolean {
    const draft = drafts[area.key];
    if (!draft) return false;
    if (draft.enabled !== area.is_enabled) return true;
    if (area.mode !== 'fields') return false;
    return (area.field_schema ?? []).some((field) => {
        const saved = area.field_values?.[field.key] ?? field.default ?? (field.type === 'boolean' ? false : '');
        return draft.values[field.key] !== saved;
    });
}

async function saveArea(area: ThemeContentArea) {
    const draft = drafts[area.key];
    if (!draft || busyKey.value) return;
    busyKey.value = area.key;
    error.value = null;
    flash.value = null;
    fieldErrors[area.key] = {};
    try {
        if (area.mode === 'fields') {
            applyArea(
                await updateThemeContentArea(props.themeId, area.key, {
                    fields: { ...draft.values },
                    is_enabled: draft.enabled,
                }),
            );
        } else {
            applyArea(
                await updateThemeContentArea(props.themeId, area.key, {
                    is_enabled: draft.enabled,
                }),
            );
        }
        flash.value = `${area.name} saved.`;
        toast.success(flash.value);
    } catch (err) {
        fieldErrors[area.key] = apiFieldErrorsToMap(err);
        error.value = messageFrom(err, 'Unable to save content area.');
        notifyApiError(err, { fallback: 'Unable to save content area.', dedupeKey: `content-area-save:${area.key}` });
    } finally {
        busyKey.value = null;
    }
}

async function resetArea(area: ThemeContentArea) {
    if (busyKey.value || !window.confirm(`Reset "${area.name}" to the theme defaults?`)) return;
    busyKey.value = area.key;
    error.value = null;
    flash.value = null;
    try {
        applyArea(await resetThemeContentArea(props.themeId, area.key));
        flash.value = `${area.name} reset to defaults.`;
        toast.success(flash.value);
    } catch (err) {
        error.value = messageFrom(err, 'Unable to reset content area.');
        notifyApiError(err, { fallback: 'Unable to reset content area.', dedupeKey: `content-area-reset:${area.key}` });
    } finally {
        busyKey.value = null;
    }
}

async function bindDocument(area: ThemeContentArea) {
    const documentId = (bindInputs[area.key] ?? '').trim();
    if (!documentId || busyKey.value) return;
    busyKey.value = area.key;
    error.value = null;
    flash.value = null;
    try {
        applyArea(await updateThemeContentArea(props.themeId, area.key, { document_id: documentId }));
        bindInputs[area.key] = '';
        flash.value = `Document bound to ${area.name}.`;
        toast.success(flash.value);
    } catch (err) {
        error.value = messageFrom(err, 'Unable to bind document.');
        notifyApiError(err, { fallback: 'Unable to bind document.', dedupeKey: `content-area-bind:${area.key}` });
    } finally {
        busyKey.value = null;
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head :title="`Content Areas${themeName ? ` · ${themeName}` : ''}`" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="min-h-full bg-[#f8f7fb] p-4 text-[#17152b] md:p-6">
            <div class="mx-auto max-w-[980px]">
                <Link
                    :href="adminUrl(`/themes/${themeId}`)"
                    class="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b5674] hover:text-violet-700"
                >
                    <ArrowLeft class="size-4" />Back to theme
                </Link>

                <header class="mb-5 mt-3">
                    <h1 class="text-[22px] font-extrabold tracking-[-.03em]">Content Areas</h1>
                    <p class="mt-1 text-[13.5px] text-[#4b4663]">
                        Editable regions declared by <b>{{ themeName || 'this theme' }}</b>.
                        Fields areas use simple controls; Builder areas open in the visual editor.
                        <span v-if="themeName && !isActive" class="text-[#9a6700]">This theme is not active.</span>
                    </p>
                </header>

                <div v-if="forbidden || flash || error" class="mb-4 space-y-2">
                    <ThemeAlertBanner
                        v-if="forbidden"
                        variant="error"
                        title="Permission required"
                        message="You do not have permission to manage content areas."
                        :dismissible="false"
                    />
                    <ThemeAlertBanner v-else-if="error" variant="error" :message="error" @dismiss="error = null" />
                    <ThemeAlertBanner v-if="flash" variant="success" :message="flash" @dismiss="flash = null" />
                </div>

                <div v-if="loading" class="space-y-4">
                    <Skeleton class="h-40 w-full rounded-[14px]" />
                    <Skeleton class="h-40 w-full rounded-[14px]" />
                </div>

                <p
                    v-else-if="!forbidden && !areas.length"
                    class="rounded-[14px] border border-dashed border-[#d9d5e7] bg-white p-8 text-center text-[13.5px] text-[#5c5872]"
                >
                    This theme does not declare any content areas.
                </p>

                <div v-else class="space-y-4">
                    <section
                        v-for="area in areas"
                        :key="area.key"
                        class="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]"
                    >
                        <div class="flex flex-wrap items-start justify-between gap-3">
                            <div class="min-w-0">
                                <div class="flex flex-wrap items-center gap-2">
                                    <h2 class="text-[16px] font-bold">{{ area.name }}</h2>
                                    <span class="rounded-full bg-[#f1eff7] px-2.5 py-0.5 text-[11px] font-semibold text-[#4b4663]">
                                        {{ area.mode === 'fields' ? 'Configurable Fields' : 'Builder Composition' }}
                                    </span>
                                    <span
                                        class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                        :class="area.is_customized ? 'bg-[#fff3d6] text-[#9a6700]' : 'bg-[#f1eff7] text-[#66637a]'"
                                    >
                                        {{ area.is_customized ? 'Customized' : 'Default' }}
                                    </span>
                                    <span
                                        v-if="!area.is_enabled"
                                        class="rounded-full bg-[#ffe8e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#b42318]"
                                    >
                                        Disabled
                                    </span>
                                </div>
                                <p class="mt-0.5 font-mono text-[11.5px] text-[#8a859f]">{{ area.key }}</p>
                                <p v-if="area.description" class="mt-1 text-[13px] text-[#4b4663]">{{ area.description }}</p>
                            </div>
                            <Button
                                v-if="canManageThemeAreas && !area.meta?.declaration_removed"
                                type="button"
                                variant="outline"
                                class="h-9 rounded-lg border-[#dcd8e8] bg-white px-3 text-[12.5px]"
                                :disabled="busyKey !== null"
                                @click="resetArea(area)"
                            >
                                <RotateCcw class="mr-1.5 size-3.5" />Restore defaults
                            </Button>
                        </div>

                        <!-- Fields mode -->
                        <form
                            v-if="area.mode === 'fields' && drafts[area.key]"
                            class="mt-4 space-y-4 border-t border-[#efedf3] pt-4"
                            @submit.prevent="saveArea(area)"
                        >
                            <label class="flex items-center gap-2.5 text-[13px] font-semibold">
                                <input
                                    v-model="drafts[area.key].enabled"
                                    type="checkbox"
                                    class="size-4 rounded border-[#cfc9e0] text-violet-600 focus:ring-violet-500"
                                    :disabled="!canManageThemeAreas || busyKey !== null"
                                />
                                Area enabled
                            </label>

                            <div class="grid gap-4 md:grid-cols-2">
                                <ThemeFieldControl
                                    v-for="field in area.field_schema"
                                    :key="field.key"
                                    v-model="drafts[area.key].values[field.key]"
                                    :field="field"
                                    :disabled="!canManageThemeAreas || busyKey !== null"
                                    :error="fieldErrors[area.key]?.[field.key]"
                                    :class="field.type === 'textarea' || field.type === 'richtext' ? 'md:col-span-2' : ''"
                                />
                            </div>
                            <p v-if="!(area.field_schema ?? []).length" class="text-[13px] text-[#5c5872]">No fields declared.</p>

                            <div v-if="canManageThemeAreas" class="flex justify-end">
                                <Button
                                    type="submit"
                                    class="h-9 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                    :disabled="busyKey !== null || !isDirty(area)"
                                >
                                    <Save class="mr-1.5 size-4" />{{ busyKey === area.key ? 'Saving…' : 'Save changes' }}
                                </Button>
                            </div>
                        </form>

                        <!-- Builder Composition mode -->
                        <div v-else-if="area.mode === 'builder' && drafts[area.key]" class="mt-4 space-y-4 border-t border-[#efedf3] pt-4">
                            <p class="text-[13px] text-[#4b4663]">
                                This area uses a Universal Builder Document. Open the visual editor to change the composition.
                                Enable or disable the slot without editing the document.
                            </p>

                            <label class="flex items-center gap-2.5 text-[13px] font-semibold">
                                <input
                                    v-model="drafts[area.key].enabled"
                                    type="checkbox"
                                    class="size-4 rounded border-[#cfc9e0] text-violet-600 focus:ring-violet-500"
                                    :disabled="!canManageThemeAreas"
                                />
                                Area enabled
                            </label>

                            <div class="flex flex-wrap items-center gap-3">
                                <Link
                                    v-if="developerMode && area.document_id && canManageThemeAreas"
                                    :href="adminUrl(`/builder/${area.document_id}/edit`)"
                                    class="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white"
                                >
                                    <ExternalLink class="size-4" />Open in Builder
                                </Link>
                                <span v-else-if="!area.document_id" class="text-[13px] text-[#5c5872]">No Builder document is bound yet.</span>
                                <a
                                    v-if="isActive && area.is_enabled && area.document_id"
                                    href="/"
                                    target="_blank"
                                    rel="noopener"
                                    class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#dcd8e8] bg-white px-3 text-[12.5px] font-semibold text-[#4b4663] hover:border-[#bdb6d4]"
                                >
                                    <Eye class="size-3.5" />Preview site
                                </a>
                                <span v-if="area.document_id" class="font-mono text-[11.5px] text-[#8a859f]">{{ area.document_id }}</span>
                            </div>

                            <form v-if="canManageThemeAreas" class="flex flex-wrap items-center gap-2" @submit.prevent="bindDocument(area)">
                                <input
                                    v-model="bindInputs[area.key]"
                                    type="text"
                                    placeholder="Builder document ID (UUID)"
                                    class="h-9 min-w-[260px] flex-1 rounded-lg border border-[#dcd8e8] bg-white px-3 text-[13px] outline-none focus:border-[#8b5cf6]"
                                />
                                <Button
                                    type="submit"
                                    variant="outline"
                                    class="h-9 rounded-lg border-[#dcd8e8] bg-white px-3 text-[12.5px]"
                                    :disabled="busyKey !== null || !(bindInputs[area.key] ?? '').trim()"
                                >
                                    {{ area.document_id ? 'Replace document' : 'Bind document' }}
                                </Button>
                            </form>

                            <div v-if="canManageThemeAreas" class="flex justify-end">
                                <Button
                                    type="button"
                                    class="h-9 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                    :disabled="busyKey !== null || !isDirty(area)"
                                    @click="saveArea(area)"
                                >
                                    <Save class="mr-1.5 size-4" />{{ busyKey === area.key ? 'Saving…' : 'Save enabled state' }}
                                </Button>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    </AppLayout>
</template>
