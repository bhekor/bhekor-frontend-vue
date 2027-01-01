<script setup lang="ts">
import ThemeAlertBanner from '@/components/themes/ThemeAlertBanner.vue';
import { starterStatusBadgeClass, starterStatusMeta } from '@/components/themes/starter-status';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { formatBytes } from '@/lib/format';
import { inspectStarterPackage, listStarterImports } from '@/lib/themes-api';
import type { StarterImportOperation } from '@/types/themes';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft, ArrowRight, Check, ChevronRight, FileArchive, History, Layers3, Lightbulb, Loader2, Upload } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';

const { canViewStarterSites, canImportStarterSites } = useCmsPermissions();

const items = ref<StarterImportOperation[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const inspecting = ref(false);
const uploadPercent = ref(0);
const selectedFile = ref<File | null>(null);
const dragging = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

const flowHint = computed(() => {
    if (inspecting.value) {
        return `Inspecting package… ${uploadPercent.value}%`;
    }
    if (selectedFile.value) {
        return `${selectedFile.value.name} · ${formatBytes(selectedFile.value.size)}`;
    }
    return 'ZIP packages are validated before anything is written to your site.';
});

const readyCount = computed(
    () => items.value.filter((row) => row.status === 'previewed' || row.status === 'inspected').length,
);
const completedCount = computed(() => items.value.filter((row) => row.status === 'completed').length);

async function load() {
    if (!canViewStarterSites.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const result = await listStarterImports();
        items.value = result.items;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load import history.';
        }
    } finally {
        loading.value = false;
    }
}

function isZip(candidate: File): boolean {
    const name = candidate.name.toLowerCase();
    return name.endsWith('.zip') || candidate.type === 'application/zip' || candidate.type === 'application/x-zip-compressed';
}

function acceptFile(candidate: File | null | undefined) {
    if (!candidate || inspecting.value) {
        return;
    }
    if (!isZip(candidate)) {
        error.value = 'Choose a .zip starter website package.';
        return;
    }
    selectedFile.value = candidate;
    error.value = null;
    void runInspect(candidate);
}

async function runInspect(file: File) {
    if (!canImportStarterSites.value) {
        return;
    }
    inspecting.value = true;
    uploadPercent.value = 0;
    error.value = null;
    try {
        const operation = await inspectStarterPackage(file, {
            onProgress: (percent) => {
                uploadPercent.value = percent;
            },
        });
        router.visit(adminUrl(`/themes/starters/${operation.id}`));
    } catch (err) {
        error.value =
            err instanceof ApiClientError
                ? err.message
                : err instanceof Error
                  ? err.message
                  : (err as { error?: { message?: string } })?.error?.message || 'Inspection failed.';
        inspecting.value = false;
        selectedFile.value = null;
        if (fileInput.value) {
            fileInput.value.value = '';
        }
    }
}

function onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    acceptFile(input.files?.[0]);
}

function onDrop(event: DragEvent) {
    event.preventDefault();
    dragging.value = false;
    acceptFile(event.dataTransfer?.files?.[0]);
}

function clearSelectedFile() {
    if (inspecting.value) {
        return;
    }
    selectedFile.value = null;
    dragging.value = false;
    if (fileInput.value) {
        fileInput.value.value = '';
    }
}

function formatWhen(value: string | null) {
    if (!value) {
        return '—';
    }
    try {
        return new Date(value).toLocaleString();
    } catch {
        return value;
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head title="Demo / starter import" />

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
                            <Layers3 class="size-[22px]" />
                        </div>
                        <div class="min-w-0">
                            <h1 class="text-[22px] font-extrabold leading-tight tracking-[-.03em]">
                                Demo / starter import
                            </h1>
                            <p class="mt-1 text-[14px] font-medium text-[#4b4663]">
                                Upload a starter ZIP, review what it will create, then import demo content safely.
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2.5">
                        <Button
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            as-child
                        >
                            <Link :href="adminUrl('/themes')">Themes</Link>
                        </Button>
                        <Button
                            v-if="canImportStarterSites"
                            class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                            :disabled="inspecting"
                            @click="fileInput?.click()"
                        >
                            <Loader2 v-if="inspecting" class="mr-2 size-[17px] animate-spin" />
                            <Upload v-else class="mr-2 size-[17px]" />
                            {{ inspecting ? 'Inspecting…' : 'Upload demo package' }}
                        </Button>
                        <input
                            ref="fileInput"
                            type="file"
                            accept=".zip,application/zip,application/x-zip-compressed"
                            class="hidden"
                            @change="onFileChange"
                        />
                    </div>
                </header>

                <div v-if="forbidden || error" class="mb-4 space-y-2">
                    <ThemeAlertBanner
                        v-if="forbidden"
                        variant="error"
                        title="Permission required"
                        message="You do not have permission to view starter imports."
                        :dismissible="false"
                    />
                    <ThemeAlertBanner
                        v-else-if="error"
                        variant="error"
                        title="Something went wrong"
                        :message="error"
                        @dismiss="error = null"
                    />
                </div>

                <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                    <div class="min-w-0 space-y-4">
                        <section
                            v-if="canImportStarterSites"
                            class="overflow-hidden rounded-[15px] border border-[#e5e1ed] bg-white shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                        >
                            <div
                                class="border-b border-[#efedf3] bg-gradient-to-r from-white to-[#f4edff] px-5 py-4 md:px-6"
                            >
                                <p class="text-[11px] font-bold uppercase tracking-wide text-violet-700">Step 1 of 4</p>
                                <h2 class="mt-1 text-[18px] font-extrabold tracking-tight">Upload starter package</h2>
                                <p class="mt-1 text-[13px] text-[#5b5674]">
                                    Nothing is written until you review the preview and execute the import.
                                </p>
                            </div>

                            <div class="p-5 md:p-6">
                                <div
                                    v-if="!selectedFile"
                                    class="rounded-[14px] border-2 border-dashed px-5 py-10 text-center transition"
                                    :class="
                                        dragging
                                            ? 'border-violet-500 bg-[#f7f2ff]'
                                            : 'border-[#d9d3e7] bg-[#faf9fd] hover:border-violet-300 hover:bg-[#fbf8ff]'
                                    "
                                    @dragenter.prevent="dragging = true"
                                    @dragover.prevent="dragging = true"
                                    @dragleave.prevent="dragging = false"
                                    @drop="onDrop"
                                >
                                    <span
                                        class="mx-auto grid size-14 place-items-center rounded-[16px] bg-[#efe6ff] text-violet-700"
                                    >
                                        <FileArchive class="size-7" />
                                    </span>
                                    <p class="mt-4 text-[16px] font-extrabold text-[#171626]">
                                        Drop a demo / starter ZIP here
                                    </p>
                                    <p class="mx-auto mt-1.5 max-w-md text-[13px] leading-5 text-[#5b5674]">
                                        {{ flowHint }}
                                    </p>
                                    <Button
                                        type="button"
                                        class="mt-5 h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                                        :disabled="inspecting"
                                        @click="fileInput?.click()"
                                    >
                                        <Upload class="mr-2 size-[17px]" />
                                        Choose ZIP file
                                    </Button>
                                </div>

                                <div
                                    v-else
                                    class="rounded-[14px] border border-[#e5e1ed] bg-[#faf9fd] px-4 py-4 md:px-5"
                                >
                                    <div class="flex flex-wrap items-center gap-3">
                                        <span
                                            class="grid size-12 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700"
                                        >
                                            <Loader2 v-if="inspecting" class="size-5 animate-spin" />
                                            <FileArchive v-else class="size-5" />
                                        </span>
                                        <div class="min-w-0 flex-1">
                                            <p class="truncate text-[14px] font-extrabold text-[#171626]">
                                                {{ selectedFile.name }}
                                            </p>
                                            <p class="mt-0.5 text-[12px] text-[#5b5674]">{{ flowHint }}</p>
                                            <div v-if="inspecting" class="mt-3 max-w-lg">
                                                <div class="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#5b5674]">
                                                    <span>Uploading & inspecting</span>
                                                    <span>{{ uploadPercent }}%</span>
                                                </div>
                                                <div class="h-2 overflow-hidden rounded-full bg-[#ebe6f5]">
                                                    <div
                                                        class="h-full rounded-full bg-gradient-to-r from-[#8b35f2] to-[#641ddb] transition-[width]"
                                                        :style="{ width: `${uploadPercent}%` }"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        <Button
                                            v-if="!inspecting"
                                            type="button"
                                            variant="outline"
                                            class="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                            @click="clearSelectedFile"
                                        >
                                            Change file
                                        </Button>
                                    </div>
                                </div>

                                <ol class="mt-5 grid gap-2 sm:grid-cols-4">
                                    <li
                                        v-for="(step, index) in [
                                            { label: 'Upload', detail: 'Select ZIP' },
                                            { label: 'Inspect', detail: 'Validate package' },
                                            { label: 'Review', detail: 'Counts & conflicts' },
                                            { label: 'Import', detail: 'Write content' },
                                        ]"
                                        :key="step.label"
                                        class="rounded-[12px] border px-3 py-3"
                                        :class="
                                            index === 0 || (index === 1 && inspecting)
                                                ? 'border-violet-200 bg-[#f8f4ff]'
                                                : 'border-[#efedf3] bg-white'
                                        "
                                    >
                                        <p class="text-[12px] font-extrabold text-[#171626]">
                                            {{ index + 1 }}. {{ step.label }}
                                        </p>
                                        <p class="mt-0.5 text-[11px] text-[#8a859f]">{{ step.detail }}</p>
                                    </li>
                                </ol>
                            </div>
                        </section>

                        <section
                            v-else-if="!forbidden"
                            class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                        >
                            <h2 class="text-[16px] font-extrabold">Import permission required</h2>
                            <p class="mt-2 text-[13px] leading-5 text-[#5b5674]">
                                You can view import history, but uploading a demo package needs the
                                <code class="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[12px]">starter_sites.import</code>
                                permission.
                            </p>
                        </section>

                        <section
                            class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                        >
                            <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
                                <div>
                                    <h2 class="flex items-center gap-2 text-[16px] font-extrabold">
                                        <History class="size-5 text-violet-700" />
                                        Import history
                                    </h2>
                                    <p class="mt-1 text-[13px] text-[#5b5674]">
                                        Continue unfinished imports or reopen completed ones.
                                    </p>
                                </div>
                                <div v-if="!loading && !forbidden" class="flex flex-wrap gap-2 text-[11px] font-bold">
                                    <span class="rounded-full bg-[#f1eff7] px-2.5 py-1 text-[#4b4663]">
                                        {{ items.length }} total
                                    </span>
                                    <span v-if="readyCount" class="rounded-full bg-[#efe6ff] px-2.5 py-1 text-violet-800">
                                        {{ readyCount }} ready
                                    </span>
                                    <span
                                        v-if="completedCount"
                                        class="rounded-full bg-[#d8fbe3] px-2.5 py-1 text-[#087536]"
                                    >
                                        {{ completedCount }} completed
                                    </span>
                                </div>
                            </div>

                            <div v-if="loading" class="space-y-3">
                                <Skeleton class="h-[72px] w-full rounded-[12px]" />
                                <Skeleton class="h-[72px] w-full rounded-[12px]" />
                                <Skeleton class="h-[72px] w-full rounded-[12px]" />
                            </div>

                            <div
                                v-else-if="!forbidden && items.length === 0"
                                class="rounded-[12px] border border-dashed border-[#dfdbea] bg-[#faf9fd] px-4 py-10 text-center"
                            >
                                <span
                                    class="mx-auto grid size-12 place-items-center rounded-[14px] bg-[#efe6ff] text-violet-700"
                                >
                                    <FileArchive class="size-6" />
                                </span>
                                <p class="mt-3 text-[14px] font-extrabold text-[#171626]">No starter imports yet</p>
                                <p class="mx-auto mt-1 max-w-sm text-[13px] text-[#5b5674]">
                                    Upload a package to inspect pages, posts, menus, and settings before importing.
                                </p>
                                <Button
                                    v-if="canImportStarterSites"
                                    class="mt-4 h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                    @click="fileInput?.click()"
                                >
                                    <Upload class="mr-2 size-4" />
                                    Upload your first package
                                </Button>
                            </div>

                            <ul v-else-if="!forbidden" class="divide-y divide-[#efedf3] overflow-hidden rounded-[12px] border border-[#efedf3]">
                                <li
                                    v-for="row in items"
                                    :key="row.id"
                                    class="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3.5 transition hover:bg-[#fbf8ff]"
                                >
                                    <div class="min-w-0">
                                        <Link
                                            :href="adminUrl(`/themes/starters/${row.id}`)"
                                            class="truncate text-[14px] font-extrabold text-[#171626] hover:text-violet-700"
                                        >
                                            {{ row.package_name || row.package_id || 'Starter package' }}
                                        </Link>
                                        <p class="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[#5b5674]">
                                            <span
                                                class="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                                :class="starterStatusBadgeClass(starterStatusMeta(row.status).tone)"
                                            >
                                                {{ starterStatusMeta(row.status).label }}
                                            </span>
                                            <span v-if="row.package_version">v{{ row.package_version }}</span>
                                            <span>· {{ formatWhen(row.updated_at || row.created_at) }}</span>
                                        </p>
                                    </div>
                                    <Button
                                        as-child
                                        variant="outline"
                                        class="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px] font-semibold"
                                    >
                                        <Link :href="adminUrl(`/themes/starters/${row.id}`)">
                                            {{
                                                row.status === 'previewed' || row.status === 'inspected'
                                                    ? 'Continue'
                                                    : 'Open'
                                            }}
                                            <ArrowRight class="ml-1.5 size-3.5" />
                                        </Link>
                                    </Button>
                                </li>
                            </ul>
                        </section>
                    </div>

                    <aside class="space-y-4 xl:sticky xl:top-[78px]">
                        <section
                            class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                        >
                            <h2 class="mb-3 text-[16px] font-extrabold">How import works</h2>
                            <ol class="space-y-3">
                                <li
                                    v-for="(step, index) in [
                                        'Upload a validated starter ZIP package.',
                                        'Inspect the manifest without changing the site.',
                                        'Review counts and any conflicts.',
                                        'Choose Keep, Merge, or pick conflicts to replace.',
                                    ]"
                                    :key="step"
                                    class="flex gap-3"
                                >
                                    <span
                                        class="grid size-7 shrink-0 place-items-center rounded-full bg-[#efe6ff] text-[12px] font-extrabold text-violet-800"
                                    >
                                        {{ index + 1 }}
                                    </span>
                                    <p class="text-[13px] leading-5 text-[#302d45]">{{ step }}</p>
                                </li>
                            </ol>
                            <Link
                                :href="adminUrl('/themes')"
                                class="mt-4 flex h-10 items-center gap-2 text-[13px] font-semibold text-violet-700 hover:underline"
                            >
                                Browse installed themes
                                <ChevronRight class="size-4" />
                            </Link>
                        </section>

                        <section
                            class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                        >
                            <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                                <Lightbulb class="size-5 text-violet-700" />
                                Import tips
                            </h2>
                            <ul class="space-y-2.5 text-[12px] leading-[18px]">
                                <li class="flex gap-2.5">
                                    <Check
                                        class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                    />
                                    Inspection never mutates pages, menus, or settings.
                                </li>
                                <li class="flex gap-2.5">
                                    <Check
                                        class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                    />
                                    Skip conflicts keeps existing slugs and keys unchanged.
                                </li>
                                <li class="flex gap-2.5">
                                    <Check
                                        class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                    />
                                    Rollback removes only records created by that import.
                                </li>
                            </ul>
                        </section>
                    </aside>
                </div>
            </main>
        </div>
    </AppLayout>
</template>
