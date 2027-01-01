<script setup lang="ts">
import { loadFonts } from '@/lib/google-fonts';
import FontFamilyPicker from '@/components/FontFamilyPicker.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { useDesignSystem } from '@/composables/useDesignSystem';
import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { getDesignSystem, resetThemeDesignTokens, updateDesignSystem } from '@/lib/design-system-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import {
    DESIGN_SYSTEM_CATEGORIES,
    type DesignSystemCategory,
    type DesignSystemThemeTokensMeta,
    type DesignSystemTokens,
    type DesignToken,
    type DesignTokenMap,
} from '@/types/design-system';
import { Head, Link } from '@inertiajs/vue3';
import {
    Blend,
    BoxSelect,
    ChevronLeft,
    Layers,
    LayoutTemplate,
    MoveHorizontal,
    Palette,
    Radius,
    RectangleHorizontal,
    Type,
} from 'lucide-vue-next';
import { computed, onMounted, ref, watch, type Component } from 'vue';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Builder', href: adminUrl('/builder') },
    { title: 'Design System', href: adminUrl('/builder/design-system') },
];

const { canViewDesignSystem, canUpdateDesignSystem } = useCmsPermissions();
const { setCache } = useDesignSystem();

const loading = ref(true);
const saving = ref(false);
const forbidden = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const version = ref('');
const activeCategory = ref<DesignSystemCategory>('colors');
const tokens = ref<DesignSystemTokens | null>(null);
const snapshot = ref('');
const customKey = ref('');
const customLabel = ref('');
const themeTokens = ref<DesignSystemThemeTokensMeta | null>(null);
const resetting = ref(false);

const isDirty = computed(() => snapshot.value !== '' && JSON.stringify(tokens.value) !== snapshot.value);
useUnsavedChanges(isDirty);

const canEdit = computed(() => canUpdateDesignSystem.value);

const categoryTokens = computed<DesignTokenMap>(() => {
    if (!tokens.value) {
        return {};
    }
    return tokens.value[activeCategory.value] ?? {};
});

const categoryMeta: Record<DesignSystemCategory, { icon: Component; hint: string }> = {
    colors: { icon: Palette, hint: 'Brand, text, and surface colors' },
    typography: { icon: Type, hint: 'Font families, sizes, and rhythm' },
    spacing: { icon: MoveHorizontal, hint: 'Gap and padding scale' },
    layout: { icon: LayoutTemplate, hint: 'Content widths and section rhythm' },
    buttons: { icon: RectangleHorizontal, hint: 'Button fills, type, and padding' },
    radii: { icon: Radius, hint: 'Corner rounding scale' },
    borders: { icon: BoxSelect, hint: 'Stroke widths' },
    shadows: { icon: Layers, hint: 'Elevation and depth' },
};

const fieldClass =
    'h-10 w-full rounded-[10px] border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0';
const primaryButtonClass =
    'h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]';
const outlineButtonClass = 'h-[42px] rounded-[10px] border-[#d9d5e7]/75 bg-white px-4';

const previewPrimary = computed(() => colorValue('primary', '#1d4ed8'));
const previewText = computed(() => colorValue('text', '#0f172a'));
const previewMuted = computed(() => colorValue('mutedText', '#64748b'));
const previewSurface = computed(() => colorValue('surface', '#f8fafc'));
const previewBackground = computed(() => colorValue('background', '#ffffff'));
const previewBorder = computed(() => colorValue('border', '#e2e8f0'));
const previewBody = computed(() => typographyValue('body'));
const previewHeading = computed(() => typographyValue('h2'));
const previewButton = computed(() => buttonStyle(tokens.value?.buttons?.primary));
const previewSecondaryButton = computed(() => buttonStyle(tokens.value?.buttons?.secondary));
const previewSmall = computed(() => typographyValue('small'));
watch([previewBody, previewHeading, previewSmall], (styles) => {
    for (const style of styles) loadFonts(style.fontFamily || '');
}, { immediate: true });
const isScaleCategory = computed(() => ['spacing', 'layout', 'radii', 'borders', 'shadows'].includes(activeCategory.value));

function applyPayload(payload: Awaited<ReturnType<typeof getDesignSystem>>) {
    tokens.value = structuredClone(payload.tokens);
    version.value = payload.version;
    snapshot.value = JSON.stringify(payload.tokens);
    themeTokens.value = payload.theme_tokens ?? null;
    setCache(payload);
}

async function resetThemeTokens() {
    if (!canEdit.value || !themeTokens.value?.is_customized) {
        return;
    }
    if (!confirm('Reset design tokens to the active theme package defaults? Unrelated theme template customizations stay intact.')) {
        return;
    }
    resetting.value = true;
    error.value = null;
    flash.value = null;
    try {
        applyPayload(await resetThemeDesignTokens());
        flash.value = 'Design tokens restored from the active theme package.';
        toast.success(flash.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to reset theme tokens.';
        notifyApiError(err, { fallback: 'Unable to reset theme tokens.', dedupeKey: 'design-system-reset' });
    } finally {
        resetting.value = false;
    }
}

async function load() {
    if (!canViewDesignSystem.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;

    try {
        applyPayload(await getDesignSystem());
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load design system.';
        }
    } finally {
        loading.value = false;
    }
}

function updateScalarToken(key: string, value: string) {
    if (!tokens.value || !canEdit.value) {
        return;
    }
    const current = tokens.value[activeCategory.value][key];
    tokens.value = {
        ...tokens.value,
        [activeCategory.value]: {
            ...tokens.value[activeCategory.value],
            [key]: { ...current, value },
        },
    };
}

function updateObjectProp(key: string, prop: string, value: string) {
    if (!tokens.value || !canEdit.value) {
        return;
    }
    const current = tokens.value[activeCategory.value][key];
    const map = typeof current.value === 'object' && current.value !== null ? { ...current.value } : {};
    map[prop] = value;
    tokens.value = {
        ...tokens.value,
        [activeCategory.value]: {
            ...tokens.value[activeCategory.value],
            [key]: { ...current, value: map },
        },
    };
}

function updateResponsiveTypography(key: string, breakpoint: 'tablet' | 'mobile', prop: string, value: string) {
    if (!tokens.value || !canEdit.value) {
        return;
    }
    const current = tokens.value[activeCategory.value][key];
    const responsive = { ...(current.responsive ?? {}) };
    const bp = { ...((responsive[breakpoint] as Record<string, string> | undefined) ?? {}) };
    if (value.trim() === '') {
        delete bp[prop];
    } else {
        bp[prop] = value;
    }
    if (Object.keys(bp).length === 0) {
        delete responsive[breakpoint];
    } else {
        responsive[breakpoint] = bp;
    }
    tokens.value = {
        ...tokens.value,
        [activeCategory.value]: {
            ...tokens.value[activeCategory.value],
            [key]: {
                ...current,
                responsive: Object.keys(responsive).length ? responsive : undefined,
            },
        },
    };
}

function addCustomToken() {
    if (!tokens.value || !canEdit.value) {
        return;
    }
    const key = customKey.value.trim();
    if (!/^[a-z][a-zA-Z0-9_]*$/.test(key)) {
        error.value = 'Custom token keys must be camelCase identifiers.';
        return;
    }
    if (tokens.value[activeCategory.value][key]) {
        error.value = 'A token with that key already exists.';
        return;
    }

    const label = customLabel.value.trim() || key;
    let token: DesignToken;
    if (activeCategory.value === 'typography' || activeCategory.value === 'buttons') {
        token = {
            label,
            system: false,
            value:
                activeCategory.value === 'typography'
                    ? {
                          fontFamily: 'Manrope, ui-sans-serif, system-ui, sans-serif',
                          fontSize: '16px',
                          fontWeight: '400',
                          lineHeight: '1.5',
                          letterSpacing: '0',
                          textTransform: 'none',
                          textDecoration: 'none',
                      }
                    : {
                          background: '#1d4ed8',
                          color: '#ffffff',
                          borderColor: '#1d4ed8',
                          borderWidth: '1px',
                          borderRadius: '8px',
                          padding: '10px 16px',
                          fontFamily: 'Manrope, ui-sans-serif, system-ui, sans-serif',
                          fontSize: '16px',
                          fontWeight: '600',
                      },
        };
    } else {
        token = {
            label,
            system: false,
            value: activeCategory.value === 'colors' ? '#64748b' : '16px',
        };
    }

    tokens.value = {
        ...tokens.value,
        [activeCategory.value]: {
            ...tokens.value[activeCategory.value],
            [key]: token,
        },
    };
    customKey.value = '';
    customLabel.value = '';
    error.value = null;
}

function removeCustomToken(key: string) {
    if (!tokens.value || !canEdit.value) {
        return;
    }
    const token = tokens.value[activeCategory.value][key];
    if (!token || token.system) {
        return;
    }
    const next = { ...tokens.value[activeCategory.value] };
    delete next[key];
    tokens.value = {
        ...tokens.value,
        [activeCategory.value]: next,
    };
}

async function save() {
    if (!canEdit.value || !tokens.value) {
        return;
    }

    saving.value = true;
    error.value = null;
    flash.value = null;
    fieldErrors.value = {};

    try {
        const updated = await updateDesignSystem(tokens.value);
        applyPayload(updated);
        flash.value = 'Design system saved.';
        toast.success(flash.value);
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to save design system.';
        }
        notifyApiError(err, { fallback: 'Unable to save design system.', dedupeKey: 'design-system-save' });
    } finally {
        saving.value = false;
    }
}

function discard() {
    void load();
}

function categoryCount(category: DesignSystemCategory): number {
    return Object.keys(tokens.value?.[category] ?? {}).length;
}

function colorValue(key: string, fallback: string): string {
    const value = tokens.value?.colors?.[key]?.value;
    return typeof value === 'string' && value !== '' ? resolveTokenValue(value) : fallback;
}

function typographyValue(key: string): Record<string, string> {
    const value = tokens.value?.typography?.[key]?.value;
    if (value && typeof value === 'object') {
        return value;
    }
    return {
        fontFamily: 'Manrope, ui-sans-serif, system-ui, sans-serif',
        fontSize: key === 'h2' ? '32px' : '16px',
        fontWeight: key === 'h2' ? '700' : '400',
        lineHeight: '1.4',
    };
}

function resolveTokenValue(value: string): string {
    if (!tokens.value || !value.startsWith('$token:')) {
        return value;
    }
    const [category, key, prop] = value.slice(7).split('.');
    const token = tokens.value[category as DesignSystemCategory]?.[key];
    if (!token) {
        return value;
    }
    if (typeof token.value === 'string') {
        return token.value;
    }
    if (prop && typeof token.value[prop] === 'string') {
        return token.value[prop];
    }
    return value;
}

function asObject(token: DesignToken): Record<string, string> {
    return typeof token.value === 'object' && token.value !== null ? token.value : {};
}

function hexForPicker(value: string): string | null {
    const resolved = resolveTokenValue(value).trim();
    if (/^#[0-9a-fA-F]{6}$/.test(resolved)) {
        return resolved;
    }
    if (/^#[0-9a-fA-F]{3}$/.test(resolved)) {
        return `#${resolved[1]}${resolved[1]}${resolved[2]}${resolved[2]}${resolved[3]}${resolved[3]}`;
    }
    return null;
}

function isLightColor(value: string): boolean {
    const hex = hexForPicker(value);
    if (!hex) {
        return false;
    }
    const red = Number.parseInt(hex.slice(1, 3), 16);
    const green = Number.parseInt(hex.slice(3, 5), 16);
    const blue = Number.parseInt(hex.slice(5, 7), 16);
    return (red * 299 + green * 587 + blue * 114) / 1000 > 220;
}

function scalePixels(category: DesignSystemCategory, key: string, value: string): number | null {
    if (category === 'radii' || category === 'borders' || category === 'shadows') {
        return null;
    }
    const pixels = Number.parseFloat(resolveTokenValue(value));
    if (!Number.isFinite(pixels)) {
        return null;
    }
    if (category === 'layout' && !/width/i.test(key)) {
        return pixels;
    }
    return pixels;
}

function scaleMaxPx(category: DesignSystemCategory, key: string): number {
    const widthScale = category === 'layout' && /width/i.test(key);
    const values = Object.entries(categoryTokens.value)
        .filter(([tokenKey, token]) => typeof token.value === 'string' && (!widthScale || /width/i.test(tokenKey)) && (widthScale || !/width/i.test(tokenKey)))
        .map(([tokenKey, token]) => scalePixels(category, tokenKey, String(token.value)))
        .filter((value): value is number => value !== null);
    return Math.max(widthScale ? 1200 : 64, ...values);
}

function scaleBarStyle(category: DesignSystemCategory, key: string, value: string): Record<string, string> {
    const pixels = scalePixels(category, key, value) ?? 16;
    const max = Math.max(scaleMaxPx(category, key), 1);
    const width = Math.max(8, Math.min(100, (pixels / max) * 100));
    const isWidth = category === 'layout' && /width/i.test(key);
    return {
        width: `${width}%`,
        height: isWidth ? '100%' : '10px',
        borderRadius: isWidth ? '8px' : '999px',
        background: '#7c3aed',
    };
}

function specimenCopy(key: string, token: DesignToken): string {
    const label = token.label || key;
    if (key === 'body' || key === 'small') {
        return 'Considered writing about design, culture, and craft.';
    }
    return `${label} stays consistent`;
}

function propLabel(prop: string): string {
    return prop.replace(/([A-Z])/g, ' $1').replace(/^./, (char) => char.toUpperCase());
}

function scalarPreview(category: DesignSystemCategory, value: string): Record<string, string> {
    const resolved = resolveTokenValue(value);
    if (category === 'radii') {
        return {
            width: '48px',
            height: '48px',
            borderRadius: resolved === '0' ? '0' : resolved,
            background: '#efe7ff',
            border: '1px solid #d8c8ff',
        };
    }
    if (category === 'borders') {
        return {
            width: '88px',
            height: '0',
            borderTop: `${resolved} solid #4c1d95`,
        };
    }
    if (category === 'shadows') {
        return {
            width: '72px',
            height: '44px',
            borderRadius: '12px',
            background: '#fff',
            boxShadow: resolved === 'none' ? 'none' : resolved,
            border: resolved === 'none' ? '1px dashed #b7aecb' : '1px solid #d8d0ea',
        };
    }
    return {};
}

function buttonStyle(token: DesignToken | undefined): Record<string, string> {
    const value = token && typeof token.value === 'object' ? token.value : {};
    return {
        background: resolveTokenValue(value.background || previewPrimary.value),
        color: resolveTokenValue(value.color || '#ffffff'),
        borderColor: resolveTokenValue(value.borderColor || previewPrimary.value),
        borderWidth: resolveTokenValue(value.borderWidth || '1px'),
        borderStyle: 'solid',
        borderRadius: resolveTokenValue(value.borderRadius || '8px'),
        padding: value.padding || '10px 16px',
        fontFamily: value.fontFamily || previewBody.value.fontFamily,
        fontSize: value.fontSize || '16px',
        fontWeight: value.fontWeight || '600',
    };
}

function typeStyle(token: DesignToken): Record<string, string> {
    const value = asObject(token);
    return {
        fontFamily: value.fontFamily,
        fontSize: value.fontSize,
        fontWeight: value.fontWeight,
        lineHeight: value.lineHeight,
        letterSpacing: value.letterSpacing,
        textTransform: value.textTransform,
        textDecoration: value.textDecoration,
        color: previewText.value,
    };
}

watch(activeCategory, () => {
    customKey.value = '';
    customLabel.value = '';
});

onMounted(() => {
    void load();
});
</script>

<template>
    <Head title="Design System" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="design-system-page min-h-full text-[#171626]">
            <main class="mx-auto max-w-[1500px] space-y-5 px-5 pb-10 pt-6 md:px-7">
                <section class="flex flex-wrap items-start justify-between gap-4">
                    <div class="flex min-w-0 items-start gap-4">
                        <Link
                            :href="adminUrl('/builder')"
                            class="mt-1 flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#ded9ec] bg-white text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                            aria-label="Back to Page Builder"
                        >
                            <ChevronLeft class="size-5" />
                        </Link>
                        <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                            <Blend class="size-[22px]" />
                        </span>
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-2">
                                <h1 class="text-[22px] font-bold leading-tight tracking-[-0.03em]">Design System</h1>
                                <span
                                    v-if="isDirty"
                                    class="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800"
                                >
                                    Unsaved changes
                                </span>
                            </div>
                            <p class="mt-1 text-[15px] text-[#55536a]">
                                Website-wide tokens for Page Builder, Theme Builder, and public rendering.
                            </p>
                        </div>
                    </div>
                    <div v-if="canEdit" class="flex flex-wrap items-center gap-2">
                        <Button
                            v-if="themeTokens?.is_customized"
                            variant="outline"
                            :class="outlineButtonClass"
                            :disabled="resetting || saving"
                            @click="resetThemeTokens"
                        >
                            {{ resetting ? 'Resetting…' : 'Reset to theme defaults' }}
                        </Button>
                        <Button variant="outline" :class="outlineButtonClass" :disabled="!isDirty || saving" @click="discard">Discard</Button>
                        <Button :class="primaryButtonClass" :disabled="!isDirty || saving" @click="save">
                            {{ saving ? 'Saving…' : 'Save changes' }}
                        </Button>
                    </div>
                </section>

                <p v-if="flash" class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{{ flash }}</p>
                <p v-if="error" class="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{{ error }}</p>
                <div v-if="Object.keys(fieldErrors).length" class="space-y-1 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                    <InputError v-for="(msg, field) in fieldErrors" :key="field" :message="`${field}: ${msg}`" />
                </div>

                <div v-if="forbidden" class="rounded-[14px] border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                    You need <code>builder.view_design_system</code> to view the Global Design System.
                </div>

                <template v-else-if="loading">
                    <div class="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)_300px]">
                        <Skeleton class="h-80 rounded-[14px]" />
                        <Skeleton class="h-80 rounded-[14px]" />
                        <Skeleton class="h-80 rounded-[14px]" />
                    </div>
                </template>

                <template v-else-if="tokens">
                    <section
                        v-if="themeTokens?.theme_id"
                        class="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#e2dfed]/75 bg-white px-4 py-3 shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                    >
                        <div class="flex items-center gap-3">
                            <span class="flex size-9 items-center justify-center rounded-[10px] bg-[#f0e7ff] text-violet-700">
                                <Palette class="size-4" />
                            </span>
                            <div>
                                <p class="text-sm font-semibold text-[#171626]">{{ themeTokens.theme_name }}</p>
                                <p class="text-[12px] text-[#6b6780]">
                                    {{
                                        themeTokens.is_customized
                                            ? 'Tokens customized for this website'
                                            : 'Tokens inherited from the active theme package'
                                    }}
                                </p>
                            </div>
                        </div>
                        <span
                            class="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                            :class="themeTokens.is_customized ? 'bg-amber-50 text-amber-800' : 'bg-[#f2effa] text-[#3f3860]'"
                        >
                            {{ themeTokens.is_customized ? 'Customized' : 'Inherited' }}
                        </span>
                    </section>

                    <div class="grid items-start gap-5 xl:grid-cols-[240px_minmax(0,1fr)_320px]">
                        <aside class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-2 shadow-[0_2px_8px_rgba(32,24,64,.025)] xl:sticky xl:top-4">
                            <p class="px-3 pb-2 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7a7690]">Token groups</p>
                            <div class="flex gap-1 overflow-x-auto pb-1 xl:block xl:overflow-visible xl:pb-0">
                                <button
                                    v-for="cat in DESIGN_SYSTEM_CATEGORIES"
                                    :key="cat.key"
                                    type="button"
                                    class="mb-0 flex min-w-[168px] shrink-0 items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors xl:mb-1 xl:min-w-0 xl:w-full"
                                    :class="
                                        activeCategory === cat.key
                                            ? 'bg-[#f3edff] text-violet-800'
                                            : 'text-[#3f3b52] hover:bg-[#f8f6fc]'
                                    "
                                    @click="activeCategory = cat.key"
                                >
                                    <component :is="categoryMeta[cat.key].icon" class="size-4 shrink-0" />
                                    <span class="min-w-0 flex-1">
                                        <span class="block text-[13px] font-semibold">{{ cat.label }}</span>
                                        <span class="hidden truncate text-[11px] text-[#7a7690] xl:block">{{ categoryMeta[cat.key].hint }}</span>
                                    </span>
                                    <span class="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#5c5870]">
                                        {{ categoryCount(cat.key) }}
                                    </span>
                                </button>
                            </div>
                        </aside>

                        <section class="space-y-4">
                            <div class="flex items-end justify-between gap-3">
                                <div>
                                    <h2 class="text-[17px] font-extrabold tracking-tight text-[#151527]">
                                        {{ DESIGN_SYSTEM_CATEGORIES.find((cat) => cat.key === activeCategory)?.label }}
                                    </h2>
                                    <p class="mt-1 text-[13px] text-[#55536a]">{{ categoryMeta[activeCategory].hint }}</p>
                                </div>
                            </div>

                            <div
                                v-if="activeCategory === 'colors'"
                                class="flex flex-wrap gap-2 rounded-[14px] border border-[#e2dfed]/75 bg-white p-3 shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                            >
                                <div
                                    v-for="(token, key) in categoryTokens"
                                    :key="`palette-${key}`"
                                    class="min-w-[92px] overflow-hidden rounded-[12px] border border-[#e6e1f0] bg-[#f7f5fb]"
                                >
                                    <div
                                        class="h-12"
                                        :class="isLightColor(String(token.value)) ? 'border-b border-[#ddd6ea]' : ''"
                                        :style="{ background: resolveTokenValue(String(token.value)) }"
                                    />
                                    <p class="truncate px-2 py-1.5 text-[11px] font-semibold text-[#3f3b52]">{{ token.label || key }}</p>
                                </div>
                            </div>

                            <div
                                v-if="isScaleCategory"
                                class="overflow-hidden rounded-[14px] border border-[#e2dfed]/75 bg-white shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                            >
                                <div
                                    v-for="(token, key) in categoryTokens"
                                    :key="key"
                                    class="grid gap-3 border-b border-[#efeaf8] px-4 py-3 last:border-b-0 md:grid-cols-[minmax(140px,0.9fr)_minmax(0,1.2fr)_minmax(180px,0.8fr)] md:items-center"
                                >
                                    <div class="min-w-0">
                                        <div class="flex flex-wrap items-center gap-2">
                                            <h3 class="font-semibold text-[#171626]">{{ token.label || key }}</h3>
                                            <span
                                                class="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                                                :class="token.system ? 'bg-[#f2effa] text-[#5c5870]' : 'bg-violet-50 text-violet-700'"
                                            >
                                                {{ token.system ? 'System' : 'Custom' }}
                                            </span>
                                            <Button
                                                v-if="!token.system && canEdit"
                                                size="sm"
                                                variant="outline"
                                                class="h-7 rounded-[8px] border-[#d9d5e7]/75"
                                                @click="removeCustomToken(String(key))"
                                            >
                                                Remove
                                            </Button>
                                        </div>
                                        <p class="mt-0.5 font-mono text-[11px] text-[#7a7690]">{{ activeCategory }}.{{ key }}</p>
                                    </div>
                                    <div
                                        class="flex h-12 items-center rounded-[12px] border border-[#efeaf8] px-3"
                                        :class="activeCategory === 'shadows' ? 'bg-[#d9d1ea]' : 'bg-[#fbfaff]'"
                                    >
                                        <div
                                            v-if="(activeCategory === 'spacing' || activeCategory === 'layout') && typeof token.value === 'string'"
                                            class="flex h-full w-full items-center"
                                        >
                                            <div
                                                class="flex h-8 w-full items-center rounded-[8px] bg-[#f1ebff] px-1"
                                                :class="activeCategory === 'layout' && /width/i.test(String(key)) ? '' : 'h-3 bg-transparent px-0'"
                                            >
                                                <span :style="scaleBarStyle(activeCategory, String(key), token.value)" />
                                            </div>
                                        </div>
                                        <template v-else-if="typeof token.value === 'string'">
                                            <span :style="scalarPreview(activeCategory, token.value)" />
                                            <span class="ml-3 text-[12px] text-[#6b6780]">{{ token.value }}</span>
                                        </template>
                                    </div>
                                    <div v-if="typeof token.value === 'string'" class="space-y-1">
                                        <Label class="text-xs font-semibold text-slate-700 md:sr-only">Value</Label>
                                        <Input
                                            :class="fieldClass"
                                            :model-value="token.value"
                                            :disabled="!canEdit"
                                            @update:model-value="updateScalarToken(String(key), String($event))"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div v-else :class="activeCategory === 'colors' ? 'grid gap-3 md:grid-cols-2' : 'space-y-3'">
                                <article
                                    v-for="(token, key) in categoryTokens"
                                    :key="key"
                                    class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                                >
                                    <div class="mb-3 flex flex-wrap items-start justify-between gap-2">
                                        <div class="min-w-0">
                                            <div class="flex flex-wrap items-center gap-2">
                                                <h3 class="font-semibold text-[#171626]">{{ token.label || key }}</h3>
                                                <span
                                                    class="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                                                    :class="token.system ? 'bg-[#f2effa] text-[#5c5870]' : 'bg-violet-50 text-violet-700'"
                                                >
                                                    {{ token.system ? 'System' : 'Custom' }}
                                                </span>
                                            </div>
                                            <p class="mt-0.5 font-mono text-[11px] text-[#7a7690]">{{ activeCategory }}.{{ key }}</p>
                                        </div>
                                        <Button
                                            v-if="!token.system && canEdit"
                                            size="sm"
                                            variant="outline"
                                            class="h-8 rounded-[8px] border-[#d9d5e7]/75"
                                            @click="removeCustomToken(String(key))"
                                        >
                                            Remove
                                        </Button>
                                    </div>

                                    <div
                                        v-if="activeCategory === 'typography' && typeof token.value === 'object'"
                                        class="mb-3 rounded-[12px] border border-[#efeaf8] bg-[#fbfaff] px-4 py-3"
                                    >
                                        <p :style="typeStyle(token)">{{ specimenCopy(String(key), token) }}</p>
                                    </div>
                                    <div
                                        v-else-if="activeCategory === 'buttons' && typeof token.value === 'object'"
                                        class="mb-3 flex rounded-[12px] border border-[#efeaf8] bg-[#fbfaff] px-4 py-4"
                                    >
                                        <button type="button" :style="buttonStyle(token)">{{ token.label || key }}</button>
                                    </div>

                                    <template v-if="typeof token.value === 'string'">
                                        <div class="space-y-3">
                                            <label
                                                v-if="activeCategory === 'colors'"
                                                class="relative block h-16 overflow-hidden rounded-[12px] border bg-[#f4f1fb]"
                                                :class="isLightColor(token.value) ? 'border-[#cfc8df]' : 'border-[#e0dce9]'"
                                                :style="{ background: resolveTokenValue(token.value) }"
                                            >
                                                <input
                                                    v-if="hexForPicker(token.value)"
                                                    type="color"
                                                    class="absolute inset-0 cursor-pointer opacity-0"
                                                    :value="hexForPicker(token.value) ?? '#000000'"
                                                    :disabled="!canEdit"
                                                    :aria-label="`Pick ${token.label || key}`"
                                                    @input="updateScalarToken(String(key), ($event.target as HTMLInputElement).value)"
                                                />
                                            </label>
                                            <div class="min-w-0 space-y-1">
                                                <Label class="text-xs font-semibold text-slate-700">Value</Label>
                                                <Input
                                                    :class="[fieldClass, activeCategory === 'colors' ? 'font-mono' : '']"
                                                    :model-value="token.value"
                                                    :disabled="!canEdit"
                                                    @update:model-value="updateScalarToken(String(key), String($event))"
                                                />
                                            </div>
                                        </div>
                                    </template>

                                    <template v-else>
                                        <div class="grid gap-3 sm:grid-cols-2">
                                            <div v-for="(propValue, prop) in token.value" :key="prop" class="space-y-1">
                                                <Label class="text-xs font-semibold text-slate-700">{{ propLabel(String(prop)) }}</Label>
                                                <FontFamilyPicker
                                                    v-if="prop === 'fontFamily'"
                                                    :class="fieldClass"
                                                    :model-value="String(propValue ?? '')"
                                                    :disabled="!canEdit"
                                                    @update:model-value="updateObjectProp(String(key), String(prop), $event)"
                                                />
                                                <Input v-else
                                                    :class="fieldClass"
                                                    :model-value="propValue"
                                                    :disabled="!canEdit"
                                                    @update:model-value="updateObjectProp(String(key), String(prop), String($event))"
                                                />
                                            </div>
                                        </div>
                                        <div
                                            v-if="activeCategory === 'typography'"
                                            class="mt-3 grid gap-3 border-t border-[#efeaf8] pt-3 sm:grid-cols-2"
                                        >
                                            <div class="space-y-1">
                                                <Label class="text-xs font-semibold text-slate-700">Tablet font size</Label>
                                                <Input
                                                    :class="fieldClass"
                                                    :model-value="
                                                        typeof token.responsive?.tablet === 'object' ? (token.responsive.tablet.fontSize ?? '') : ''
                                                    "
                                                    :disabled="!canEdit"
                                                    placeholder="Optional"
                                                    @update:model-value="updateResponsiveTypography(String(key), 'tablet', 'fontSize', String($event))"
                                                />
                                            </div>
                                            <div class="space-y-1">
                                                <Label class="text-xs font-semibold text-slate-700">Mobile font size</Label>
                                                <Input
                                                    :class="fieldClass"
                                                    :model-value="
                                                        typeof token.responsive?.mobile === 'object' ? (token.responsive.mobile.fontSize ?? '') : ''
                                                    "
                                                    :disabled="!canEdit"
                                                    placeholder="Optional"
                                                    @update:model-value="updateResponsiveTypography(String(key), 'mobile', 'fontSize', String($event))"
                                                />
                                            </div>
                                        </div>
                                    </template>
                                </article>
                            </div>

                            <div v-if="canEdit" class="rounded-[14px] border border-dashed border-[#d9d3ea] bg-white p-4">
                                <h3 class="text-sm font-semibold text-[#171626]">Add custom token</h3>
                                <p class="mt-1 text-[12px] text-[#6b6780]">Create a camelCase key for this group. System tokens stay protected.</p>
                                <div class="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                                    <div class="space-y-1">
                                        <Label class="text-xs font-semibold text-slate-700">Key</Label>
                                        <Input v-model="customKey" :class="fieldClass" placeholder="brandHighlight" />
                                    </div>
                                    <div class="space-y-1">
                                        <Label class="text-xs font-semibold text-slate-700">Label</Label>
                                        <Input v-model="customLabel" :class="fieldClass" placeholder="Brand highlight" />
                                    </div>
                                    <Button :class="[primaryButtonClass, 'h-10 w-full sm:w-auto']" @click="addCustomToken">Add token</Button>
                                </div>
                            </div>
                        </section>

                        <aside
                            class="space-y-4 rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)] xl:sticky xl:top-4"
                        >
                            <div>
                                <h2 class="text-[15px] font-extrabold tracking-tight text-[#151527]">Live preview</h2>
                                <p class="mt-1 text-[12px] text-[#6b6780]">Uses the current token values, including unsaved edits.</p>
                            </div>
                            <div
                                class="overflow-hidden rounded-[12px] border"
                                :style="{ background: previewBackground, borderColor: previewBorder, color: previewText }"
                            >
                                <div class="border-b px-4 py-3" :style="{ background: previewSurface, borderColor: previewBorder }">
                                    <p class="text-[11px] font-semibold uppercase tracking-[0.08em]" :style="{ color: previewMuted }">Sample card</p>
                                    <p class="mt-2" :style="previewHeading">Design that stays consistent</p>
                                </div>
                                <div class="space-y-3 px-4 py-4">
                                    <p :style="previewBody">Body text uses typography.body, colors.text, and the active surface tokens.</p>
                                    <p :style="{ ...previewSmall, color: previewMuted }">Small text uses typography.small and muted text.</p>
                                    <div class="flex flex-wrap gap-2">
                                        <button type="button" :style="previewButton">Primary button</button>
                                        <button type="button" :style="previewSecondaryButton">Secondary</button>
                                    </div>
                                    <div class="flex gap-2">
                                        <span
                                            v-for="swatch in ['primary', 'secondary', 'accent', 'success', 'warning', 'danger']"
                                            :key="swatch"
                                            class="size-6 rounded-full border"
                                            :class="isLightColor(colorValue(swatch, '#e2e8f0')) ? 'border-[#d5d0e4]' : 'border-black/5'"
                                            :style="{ background: colorValue(swatch, '#e2e8f0') }"
                                            :title="swatch"
                                        />
                                    </div>
                                </div>
                            </div>
                            <p class="text-xs leading-5 text-[#6b6780]">
                                Documents can still use literal values. Widgets may reference tokens as
                                <code class="rounded bg-[#f4f1fb] px-1 py-0.5 font-mono text-[11px] text-violet-800">$token:colors.primary</code>.
                            </p>
                            <p v-if="version" class="font-mono text-[11px] text-[#8a86a0]">Version {{ version }}</p>
                        </aside>
                    </div>
                </template>
            </main>
        </div>
    </AppLayout>
</template>
