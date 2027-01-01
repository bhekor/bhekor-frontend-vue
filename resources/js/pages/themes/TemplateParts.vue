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
import { listThemeTemplateParts, resetThemeTemplatePart, updateThemeTemplatePartSettings } from '@/lib/themes-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItemType } from '@/types';
import type { ThemeTemplatePart } from '@/types/themes';
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft, ExternalLink, RotateCcw, Save } from 'lucide-vue-next';
import { computed, onMounted, reactive, ref } from 'vue';

const developerMode = useDeveloperMode();
const props = defineProps<{ themeId: string }>();

const { canManageThemeParts } = useCmsPermissions();

const themeName = ref('');
const isActive = ref(false);
const parts = ref<ThemeTemplatePart[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const busyKey = ref<string | null>(null);

const drafts = reactive<Record<string, Record<string, unknown>>>({});
const fieldErrors = reactive<Record<string, Record<string, string>>>({});

const breadcrumbs = computed<BreadcrumbItemType[]>(() => [
    { title: 'Themes', href: adminUrl('/themes') },
    { title: themeName.value || 'Theme', href: adminUrl(`/themes/${props.themeId}`) },
    { title: 'Template Parts', href: adminUrl(`/themes/${props.themeId}/template-parts`) },
]);

function settingFields(part: ThemeTemplatePart) {
    return part.settings_schema ?? [];
}

function savedValue(part: ThemeTemplatePart, key: string): unknown {
    const field = settingFields(part).find((item) => item.key === key);
    return part.settings_values[key] ?? field?.default ?? (field?.type === 'boolean' ? false : '');
}

function initDraft(part: ThemeTemplatePart) {
    const values: Record<string, unknown> = {};
    for (const field of settingFields(part)) {
        values[field.key] = savedValue(part, field.key);
    }
    drafts[part.key] = values;
    fieldErrors[part.key] = {};
}

function applyPart(next: ThemeTemplatePart) {
    parts.value = parts.value.map((part) => (part.key === next.key ? next : part));
    initDraft(next);
}

function messageFrom(err: unknown, fallback: string): string {
    return err instanceof ApiClientError ? err.message : fallback;
}

function isDirty(part: ThemeTemplatePart): boolean {
    const draft = drafts[part.key];
    if (!draft) return false;
    return settingFields(part).some((field) => draft[field.key] !== savedValue(part, field.key));
}

function statusLabel(part: ThemeTemplatePart): string {
    if (part.type === 'builder') return part.is_overridden ? 'Override active' : 'Using packaged default';
    return part.is_overridden ? 'Settings customized' : 'Default settings';
}

async function load() {
    loading.value = true;
    error.value = null;
    try {
        const payload = await listThemeTemplateParts(props.themeId);
        themeName.value = payload.theme_name;
        isActive.value = payload.is_active;
        parts.value = payload.template_parts;
        parts.value.forEach(initDraft);
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = messageFrom(err, 'Unable to load template parts.');
        }
    } finally {
        loading.value = false;
    }
}

async function savePart(part: ThemeTemplatePart) {
    const draft = drafts[part.key];
    if (!draft || busyKey.value) return;
    busyKey.value = part.key;
    error.value = null;
    flash.value = null;
    fieldErrors[part.key] = {};
    try {
        applyPart(await updateThemeTemplatePartSettings(props.themeId, part.key, { ...draft }));
        flash.value = `${part.name} saved.`;
        toast.success(flash.value);
    } catch (err) {
        fieldErrors[part.key] = apiFieldErrorsToMap(err);
        error.value = messageFrom(err, 'Unable to save template part.');
        notifyApiError(err, { fallback: 'Unable to save template part.', dedupeKey: `template-part-save:${part.key}` });
    } finally {
        busyKey.value = null;
    }
}

async function resetPart(part: ThemeTemplatePart) {
    if (busyKey.value || !window.confirm(`Reset "${part.name}" to the theme original?`)) return;
    busyKey.value = part.key;
    error.value = null;
    flash.value = null;
    try {
        applyPart(await resetThemeTemplatePart(props.themeId, part.key));
        flash.value = `${part.name} reset.`;
        toast.success(flash.value);
    } catch (err) {
        error.value = messageFrom(err, 'Unable to reset template part.');
        notifyApiError(err, { fallback: 'Unable to reset template part.', dedupeKey: `template-part-reset:${part.key}` });
    } finally {
        busyKey.value = null;
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head :title="`Template Parts${themeName ? ` · ${themeName}` : ''}`" />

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
                    <h1 class="text-[22px] font-extrabold tracking-[-.03em]">Template Parts</h1>
                    <p class="mt-1 text-[13.5px] text-[#4b4663]">
                        Reusable header, footer, and layout parts declared by <b>{{ themeName || 'this theme' }}</b>.
                        <span v-if="themeName && !isActive" class="text-[#9a6700]">This theme is not active.</span>
                    </p>
                </header>

                <div v-if="forbidden || flash || error" class="mb-4 space-y-2">
                    <ThemeAlertBanner
                        v-if="forbidden"
                        variant="error"
                        title="Permission required"
                        message="You do not have permission to manage template parts."
                        :dismissible="false"
                    />
                    <ThemeAlertBanner v-else-if="error" variant="error" :message="error" @dismiss="error = null" />
                    <ThemeAlertBanner v-if="flash" variant="success" :message="flash" @dismiss="flash = null" />
                </div>

                <div v-if="loading" class="space-y-4">
                    <Skeleton class="h-32 w-full rounded-[14px]" />
                    <Skeleton class="h-32 w-full rounded-[14px]" />
                </div>

                <p
                    v-else-if="!forbidden && !parts.length"
                    class="rounded-[14px] border border-dashed border-[#d9d5e7] bg-white p-8 text-center text-[13.5px] text-[#5c5872]"
                >
                    This theme does not declare any template parts.
                </p>

                <div v-else class="space-y-4">
                    <section
                        v-for="part in parts"
                        :key="part.key"
                        class="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]"
                    >
                        <div class="flex flex-wrap items-start justify-between gap-3">
                            <div class="min-w-0">
                                <div class="flex flex-wrap items-center gap-2">
                                    <h2 class="text-[16px] font-bold">{{ part.name }}</h2>
                                    <span class="rounded-full bg-[#f1eff7] px-2.5 py-0.5 text-[11px] font-semibold text-[#4b4663]">
                                        {{ part.type === 'framework' ? 'Framework' : 'Builder' }}
                                    </span>
                                    <span
                                        class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                        :class="part.is_overridden ? 'bg-[#fff3d6] text-[#9a6700]' : 'bg-[#f1eff7] text-[#66637a]'"
                                    >
                                        {{ statusLabel(part) }}
                                    </span>
                                    <span v-if="part.area" class="text-[11.5px] text-[#8a859f]">Area: {{ part.area }}</span>
                                </div>
                                <p class="mt-0.5 font-mono text-[11.5px] text-[#8a859f]">
                                    {{ part.key }}<template v-if="part.component"> · {{ part.component }}</template>
                                </p>
                                <p v-if="part.description" class="mt-1 text-[13px] text-[#4b4663]">{{ part.description }}</p>
                            </div>
                            <Button
                                v-if="canManageThemeParts && part.is_overridden"
                                type="button"
                                variant="outline"
                                class="h-9 rounded-lg border-[#dcd8e8] bg-white px-3 text-[12.5px]"
                                :disabled="busyKey !== null"
                                @click="resetPart(part)"
                            >
                                <RotateCcw class="mr-1.5 size-3.5" />Reset
                            </Button>
                        </div>

                        <!-- Framework part settings -->
                        <template v-if="part.type === 'framework'">
                            <form
                                v-if="settingFields(part).length && drafts[part.key]"
                                class="mt-4 space-y-4 border-t border-[#efedf3] pt-4"
                                @submit.prevent="savePart(part)"
                            >
                                <div class="grid gap-4 md:grid-cols-2">
                                    <ThemeFieldControl
                                        v-for="field in settingFields(part)"
                                        :key="field.key"
                                        v-model="drafts[part.key][field.key]"
                                        :field="field"
                                        :disabled="!canManageThemeParts"
                                        :error="fieldErrors[part.key]?.[field.key]"
                                        :class="field.type === 'textarea' || field.type === 'richtext' ? 'md:col-span-2' : ''"
                                    />
                                </div>
                                <div v-if="canManageThemeParts" class="flex justify-end">
                                    <Button
                                        type="submit"
                                        class="h-9 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                        :disabled="busyKey !== null || !isDirty(part)"
                                    >
                                        <Save class="mr-1.5 size-4" />{{ busyKey === part.key ? 'Saving…' : 'Save settings' }}
                                    </Button>
                                </div>
                            </form>
                            <p v-else class="mt-4 border-t border-[#efedf3] pt-4 text-[13px] text-[#5c5872]">
                                This part is rendered by the theme and exposes no settings.
                            </p>
                        </template>

                        <!-- Builder part -->
                        <div v-else class="mt-4 flex flex-wrap items-center gap-3 border-t border-[#efedf3] pt-4">
                            <Link
                                v-if="developerMode && part.document_id"
                                :href="adminUrl(`/builder/${part.document_id}/edit`)"
                                class="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white"
                            >
                                <ExternalLink class="size-4" />Edit in Theme Builder
                            </Link>
                            <span v-else-if="!part.document_id" class="text-[13px] text-[#5c5872]">No Builder document is available for this part yet.</span>
                            <span v-if="part.source_path" class="font-mono text-[11.5px] text-[#8a859f]">{{ part.source_path }}</span>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    </AppLayout>
</template>
