<script setup lang="ts">
import SettingsSkeleton from '@/components/website-settings/SettingsSkeleton.vue';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { describeSiteReset, resetSite, type SiteResetDescription, type SiteResetResult } from '@/lib/settings-api';
import { notifyApiError, toast } from '@/shared/notifications';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    AlertTriangle,
    Check,
    ChevronRight,
    FileText,
    Image as ImageIcon,
    Layers3,
    Menu,
    Package,
    Palette,
    Puzzle,
    RotateCcw,
    Settings,
    ShieldCheck,
    Tags,
    Trash2,
    Users,
    X,
} from 'lucide-vue-next';
import { computed, onMounted, ref, type Component } from 'vue';

type ImpactItem = { key: string; label: string; icon: Component };

const { canResetSite } = useCmsPermissions();

const loading = ref(true);
const resetting = ref(false);
const dialogOpen = ref(false);
const confirmation = ref('');
const error = ref('');
const fieldError = ref('');
const description = ref<SiteResetDescription | null>(null);
const result = ref<SiteResetResult | null>(null);

const phrase = computed(() => description.value?.confirmation_required ?? 'RESET SITE');
const canConfirm = computed(() => confirmation.value.trim() === phrase.value && !resetting.value);

const clearedMeta: Record<string, { label: string; icon: Component }> = {
    contents: { label: 'Posts, pages & content', icon: FileText },
    custom_content_types: { label: 'Custom content types', icon: Layers3 },
    menus: { label: 'Menus & navigation', icon: Menu },
    media: { label: 'Media library files', icon: ImageIcon },
    builder_documents: { label: 'Builder pages & templates', icon: Palette },
    builder_components: { label: 'Builder components', icon: Puzzle },
    custom_terms: { label: 'Categories, tags & terms', icon: Tags },
    custom_taxonomies: { label: 'Custom taxonomies', icon: Tags },
    website_settings: { label: 'Website settings → defaults', icon: Settings },
    themes: { label: 'Installed themes', icon: Package },
    extensions: { label: 'Plugins & extensions', icon: Puzzle },
    widget_packages: { label: 'Widget packages', icon: Package },
    starter_imports: { label: 'Demo import history', icon: RotateCcw },
    design_system_customizations: { label: 'Design system customizations', icon: Palette },
};

const preservedMeta: Record<string, { label: string; icon: Component }> = {
    users: { label: 'Users & accounts', icon: Users },
    roles: { label: 'Roles', icon: ShieldCheck },
    permissions: { label: 'Permissions', icon: ShieldCheck },
    builtin_content_types: { label: 'Post & Page types', icon: FileText },
    builtin_taxonomies: { label: 'Categories & Tags', icon: Tags },
};

const clearedItems = computed<ImpactItem[]>(() =>
    (description.value?.cleared ?? []).map((key) => ({
        key,
        label: clearedMeta[key]?.label ?? key,
        icon: clearedMeta[key]?.icon ?? Trash2,
    })),
);

const preservedItems = computed<ImpactItem[]>(() =>
    (description.value?.preserved ?? []).map((key) => ({
        key,
        label: preservedMeta[key]?.label ?? key,
        icon: preservedMeta[key]?.icon ?? Check,
    })),
);

async function load() {
    loading.value = true;
    error.value = '';
    try {
        description.value = await describeSiteReset();
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            error.value = 'You do not have permission to reset the site.';
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load reset details.';
        }
    } finally {
        loading.value = false;
    }
}

function openDialog() {
    if (!canResetSite.value || resetting.value) return;
    confirmation.value = '';
    fieldError.value = '';
    error.value = '';
    dialogOpen.value = true;
}

async function runReset() {
    if (!canConfirm.value) return;
    resetting.value = true;
    fieldError.value = '';
    error.value = '';
    try {
        const response = await resetSite(confirmation.value.trim());
        result.value = response.result;
        dialogOpen.value = false;
        confirmation.value = '';
        toast.success('Site reset completed.');
        void router.reload();
    } catch (err) {
        if (err instanceof ApiClientError) {
            const map = apiFieldErrorsToMap(err);
            fieldError.value = map.confirmation || map.reset || '';
            error.value = fieldError.value ? '' : err.message;
        } else {
            error.value = 'Unable to reset the site.';
        }
        notifyApiError(err, { fallback: 'Unable to reset the site.', dedupeKey: 'site-reset' });
    } finally {
        resetting.value = false;
    }
}

onMounted(load);
</script>

<template>
    <Head title="Danger Zone" />

    <AppLayout>
        <div class="danger-settings-page min-h-full text-[#171626]">
            <main class="mx-auto max-w-[1100px] px-5 pb-12 pt-5 md:px-7">
                <div class="mb-6 flex items-center gap-4">
                    <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#fde8e8] text-[#c4233a]">
                        <AlertTriangle class="size-[22px]" />
                    </span>
                    <div>
                        <h1
                            class="flex flex-wrap items-center gap-2 text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]"
                        >
                            <Link :href="adminUrl('/website-settings')" class="hover:text-violet-700">Settings</Link>
                            <ChevronRight class="size-4 text-[#16152b]" />
                            Danger Zone
                        </h1>
                        <p class="mt-1 text-[15px] text-[#25243e]">Irreversible maintenance actions for this installation.</p>
                    </div>
                </div>

                <div
                    v-if="error"
                    class="mb-4 flex items-start gap-3 rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                    <X class="mt-0.5 size-4 shrink-0" />
                    <p>{{ error }}</p>
                </div>

                <div
                    v-if="result"
                    class="mb-4 flex items-start gap-3 rounded-[12px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                >
                    <Check class="mt-0.5 size-4 shrink-0" />
                    <div>
                        <p class="font-semibold">Site reset completed</p>
                        <p class="mt-0.5 text-emerald-800/90">
                            Content, packages, and settings were cleared. Your admin account is unchanged.
                        </p>
                    </div>
                </div>

                <SettingsSkeleton v-if="loading" layout="form" />

                <template v-else-if="canResetSite && description">
                    <div
                        class="overflow-hidden rounded-[16px] border border-[#f0c9cf] bg-white shadow-[0_2px_10px_rgba(120,24,48,.04)]"
                    >
                        <div class="border-b border-[#f0c9cf] bg-gradient-to-br from-[#fff7f8] via-white to-[#fff1f3] px-5 py-5 md:px-6">
                            <div class="flex flex-wrap items-start justify-between gap-4">
                                <div class="flex min-w-0 items-start gap-3.5">
                                    <span
                                        class="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-[#fde8e8] text-[#c4233a]"
                                    >
                                        <Trash2 class="size-6" />
                                    </span>
                                    <div class="min-w-0">
                                        <div class="flex flex-wrap items-center gap-2">
                                            <h2 class="text-[20px] font-extrabold tracking-tight text-[#141427]">
                                                Reset entire site
                                            </h2>
                                            <span
                                                class="rounded-full bg-[#fde8e8] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#c4233a]"
                                            >
                                                Permanent
                                            </span>
                                        </div>
                                        <p class="mt-1.5 max-w-2xl text-[14px] leading-[21px] text-[#3a374f]">
                                            Permanently remove all user-generated content and installed packages. Use this
                                            when a demo import left content behind, or when you want a clean slate.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="grid gap-0 lg:grid-cols-2">
                            <section class="border-b border-[#efeaf5] p-5 md:p-6 lg:border-b-0 lg:border-r">
                                <header class="mb-3.5 flex items-center gap-2">
                                    <span class="flex size-8 items-center justify-center rounded-[8px] bg-[#fde8e8] text-[#c4233a]">
                                        <X class="size-4" />
                                    </span>
                                    <div>
                                        <h3 class="text-[15px] font-extrabold text-[#141427]">Will be removed</h3>
                                        <p class="text-[12px] text-[#5c586f]">{{ clearedItems.length }} categories</p>
                                    </div>
                                </header>
                                <ul class="grid gap-1.5 sm:grid-cols-1">
                                    <li
                                        v-for="item in clearedItems"
                                        :key="item.key"
                                        class="flex items-center gap-2.5 rounded-[10px] border border-[#f3e6ea] bg-[#fff8f9] px-3 py-2"
                                    >
                                        <span
                                            class="flex size-7 shrink-0 items-center justify-center rounded-[7px] bg-white text-[#c4233a] shadow-[0_1px_2px_rgba(120,24,48,.06)]"
                                        >
                                            <component :is="item.icon" class="size-3.5" />
                                        </span>
                                        <span class="text-[13px] font-semibold leading-4 text-[#2b283c]">{{ item.label }}</span>
                                    </li>
                                </ul>
                            </section>

                            <section class="p-5 md:p-6">
                                <header class="mb-3.5 flex items-center gap-2">
                                    <span class="flex size-8 items-center justify-center rounded-[8px] bg-[#eaf8ef] text-[#1c7a42]">
                                        <Check class="size-4" />
                                    </span>
                                    <div>
                                        <h3 class="text-[15px] font-extrabold text-[#141427]">Will be kept</h3>
                                        <p class="text-[12px] text-[#5c586f]">{{ preservedItems.length }} categories</p>
                                    </div>
                                </header>
                                <ul class="grid gap-1.5">
                                    <li
                                        v-for="item in preservedItems"
                                        :key="item.key"
                                        class="flex items-center gap-2.5 rounded-[10px] border border-[#e2ebe6] bg-[#f7fbf8] px-3 py-2"
                                    >
                                        <span
                                            class="flex size-7 shrink-0 items-center justify-center rounded-[7px] bg-white text-[#1c7a42] shadow-[0_1px_2px_rgba(24,80,48,.06)]"
                                        >
                                            <component :is="item.icon" class="size-3.5" />
                                        </span>
                                        <span class="text-[13px] font-semibold leading-4 text-[#2b283c]">{{ item.label }}</span>
                                    </li>
                                </ul>
                            </section>
                        </div>

                        <div
                            class="flex flex-col gap-4 border-t border-[#f0c9cf] bg-[#fff8f9] px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6"
                        >
                            <div class="flex items-start gap-2.5 text-[13px] leading-[18px] text-[#5a4050]">
                                <AlertTriangle class="mt-0.5 size-4 shrink-0 text-[#c4233a]" />
                                <p>
                                    This cannot be undone.
                                    <span class="font-semibold text-[#3a2832]">Export a backup first</span>
                                    if you need anything from this site.
                                </p>
                            </div>
                            <Button
                                type="button"
                                class="h-10 shrink-0 rounded-[10px] bg-[#c4233a] px-5 text-[14px] font-semibold text-white shadow-none hover:bg-[#a81d31]"
                                :disabled="resetting"
                                @click="openDialog"
                            >
                                <Trash2 class="mr-2 size-4" />
                                Reset entire site
                            </Button>
                        </div>
                    </div>

                    <p class="mt-4 text-center text-[12px] text-[#6b6780]">
                        Confirmation requires typing
                        <code class="rounded bg-[#f3f0f8] px-1.5 py-0.5 font-semibold text-[#c4233a]">{{ phrase }}</code>
                        exactly.
                    </p>
                </template>

                <div
                    v-else-if="!canResetSite"
                    class="rounded-[14px] border border-[#e2dfed]/80 bg-white p-6 text-sm text-[#3a374f] shadow-[0_2px_7px_rgba(36,24,68,.025)]"
                >
                    <div class="flex items-start gap-3">
                        <span class="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700">
                            <ShieldCheck class="size-5" />
                        </span>
                        <div>
                            <h2 class="text-[16px] font-extrabold text-[#141427]">Permission required</h2>
                            <p class="mt-1 text-[14px] leading-5 text-[#4c4961]">
                                Only administrators with the site reset permission can use this action.
                            </p>
                            <Link
                                :href="adminUrl('/website-settings')"
                                class="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-violet-700 hover:text-violet-800"
                            >
                                Back to Settings
                                <ChevronRight class="size-3.5" />
                            </Link>
                        </div>
                    </div>
                </div>
            </main>
        </div>

        <Dialog v-model:open="dialogOpen">
            <DialogContent class="overflow-hidden rounded-[14px] border-[#f0c9cf] p-0 sm:max-w-[440px]">
                <div class="border-b border-[#f0c9cf] bg-gradient-to-br from-[#fff7f8] to-white px-5 pb-4 pt-5">
                    <DialogHeader class="space-y-2 text-left">
                        <div class="flex items-center gap-3">
                            <span class="flex size-10 items-center justify-center rounded-[10px] bg-[#fde8e8] text-[#c4233a]">
                                <AlertTriangle class="size-5" />
                            </span>
                            <DialogTitle class="text-[18px] font-extrabold text-[#141427]">Confirm site reset</DialogTitle>
                        </div>
                        <DialogDescription class="text-[13px] leading-5 text-[#4c4961]">
                            This permanently deletes content, media, menus, themes, plugins, and widgets. Your users and
                            roles stay intact.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div class="space-y-3 px-5 py-4">
                    <label class="block text-[13px] font-semibold text-[#17172b]" for="site-reset-confirmation">
                        Type
                        <span
                            class="mx-1 inline-flex rounded-[6px] bg-[#fde8e8] px-1.5 py-0.5 font-mono text-[12px] font-bold tracking-wide text-[#c4233a]"
                        >
                            {{ phrase }}
                        </span>
                        to continue
                    </label>
                    <Input
                        id="site-reset-confirmation"
                        v-model="confirmation"
                        class="h-10 rounded-[10px] border-[#e2b8c0] bg-white px-3 text-[14px] shadow-none focus-visible:ring-[#f0a8b2]"
                        :placeholder="phrase"
                        autocomplete="off"
                        :disabled="resetting"
                        @keydown.enter.prevent="runReset"
                    />
                    <p v-if="fieldError" class="text-[13px] text-[#c4233a]">{{ fieldError }}</p>
                </div>

                <DialogFooter class="gap-2 border-t border-[#efeaf5] bg-[#faf9fd] px-5 py-3.5 sm:justify-end">
                    <Button
                        type="button"
                        variant="outline"
                        class="rounded-[10px] border-[#d9d5e7]"
                        :disabled="resetting"
                        @click="dialogOpen = false"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        class="rounded-[10px] bg-[#c4233a] text-white shadow-none hover:bg-[#a81d31]"
                        :disabled="!canConfirm"
                        @click="runReset"
                    >
                        {{ resetting ? 'Resetting…' : 'Reset site now' }}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </AppLayout>
</template>
