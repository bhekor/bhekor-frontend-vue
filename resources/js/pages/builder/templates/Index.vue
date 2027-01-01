<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { collectPages } from '@/lib/collect-pages';
import { deleteThemeTemplate, listThemeTemplates } from '@/lib/theme-builder-api';
import { notifyApiError, toast } from '@/shared/notifications';
import { TEMPLATE_KINDS, type ThemeTemplate } from '@/types/theme-builder';
import { Head, Link } from '@inertiajs/vue3';
import {
    Archive,
    BarChart3,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Download,
    Grid2X2,
    Image as ImagePlaceholder,
    Layers3,
    LayoutTemplate,
    List,
    Monitor,
    Plus,
    Search,
    Sparkles,
    Upload,
} from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';

const { canViewTemplates, canCreateTemplates, canDeleteTemplates, canUpdateTemplates } = useCmsPermissions();
const items = ref<ThemeTemplate[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref('');
const actingId = ref<string | null>(null);
const q = ref('');
const kind = ref('');
const status = ref('');
const tab = ref('all');
const layout = ref<'grid' | 'list'>('grid');
const pageNo = ref(1);
const selected = ref<string[]>([]);
const bulkAction = ref('');
const pageKinds = ['homepage', 'single', 'archive', 'category', 'author', 'search', '404'];
function group(value: string | null) {
    if (pageKinds.includes(value ?? '')) return 'pages';
    if (value === 'header' || value === 'footer') return 'layouts';
    if (value === 'section') return 'sections';
    if (value === 'block') return 'blocks';
    return 'other';
}
const counts = computed(() => {
    const totals = { all: items.value.length, pages: 0, layouts: 0, sections: 0, blocks: 0, other: 0 };
    for (const item of items.value) totals[group(item.template_kind)]++;
    return totals;
});
const shownItems = computed(() =>
    items.value.filter(
        (item) =>
            (tab.value === 'all' || tab.value === group(item.template_kind)) &&
            (!kind.value || item.template_kind === kind.value) &&
            (!status.value || item.status === status.value) &&
            [item.title, item.description].some((text) => (text ?? '').toLowerCase().includes(q.value.trim().toLowerCase())),
    ),
);
const pageCount = computed(() => Math.max(1, Math.ceil(shownItems.value.length / 8)));
const pageNumbers = computed(() => {
    const start = Math.max(1, Math.min(pageNo.value - 2, pageCount.value - 4));
    return Array.from({ length: Math.min(pageCount.value, 5) }, (_, index) => start + index);
});
const pagedItems = computed(() => shownItems.value.slice((pageNo.value - 1) * 8, pageNo.value * 8));
async function load() {
    if (!canViewTemplates.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = '';
    try {
        items.value = await collectPages((page) => listThemeTemplates({ page, per_page: 100 }));
        pageNo.value = Math.min(pageNo.value, pageCount.value);
        selected.value = [];
    } catch (err) {
        items.value = [];
        if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
        else error.value = err instanceof ApiClientError ? err.message : 'Unable to load templates.';
    } finally {
        loading.value = false;
    }
}
async function removeMany(ids: string[]) {
    if (!canDeleteTemplates.value || actingId.value || !ids.length || !confirm('Delete ' + ids.length + ' template(s) and their assignments?'))
        return;
    actingId.value = ids[0];
    try {
        for (const id of ids) await deleteThemeTemplate(id);
        toast.success(ids.length === 1 ? 'Template deleted.' : 'Templates deleted.');
    } catch (err) {
        notifyApiError(err, { fallback: 'Deletion stopped. Check the remaining templates.' });
    } finally {
        await load();
        actingId.value = null;
        bulkAction.value = '';
    }
}
watch([q, kind, status, tab], () => (pageNo.value = 1));
watch([pageNo, q, kind, status, tab, layout], () => {
    selected.value = [];
    bulkAction.value = '';
});
onMounted(load);
function kindLabel(value: string | null | undefined) {
    return value === 'section'
        ? 'Section'
        : value === 'block'
          ? 'Block'
          : value === 'layout'
            ? 'Saved Layout'
            : (TEMPLATE_KINDS.find((item) => item.value === value)?.label ?? value ?? 'Template');
}
function chooseTab(value: string) {
    tab.value = value;
    pageNo.value = 1;
}
function exportTemplates() {
    const blob = new Blob([JSON.stringify(shownItems.value, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'branble-template-summaries.json';
    a.click();
    URL.revokeObjectURL(url);
}
</script>

<template>
    <Head title="Templates" /><AppLayout
        ><div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-5 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <span class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                            ><Layers3 class="size-[22px]"
                        /></span>
                        <div>
                            <h1 class="text-[22px] font-extrabold leading-tight tracking-[-.03em]">Templates</h1>
                            <p class="mt-1 text-[14px]">Create, manage and reuse page templates, sections, and layout blocks across your website.</p>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-3">
                        <Button v-if="canCreateTemplates" as-child variant="outline" class="h-11 rounded-[10px] border-[#d9d5e7] bg-white px-5"
                            ><Link :href="adminUrl('/builder/template-library')"><Download />Import from library</Link></Button
                        ><Button
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#d9d5e7] bg-white px-5"
                            :disabled="!shownItems.length || loading"
                            @click="exportTemplates"
                            ><Upload class="mr-2 size-4" />Export summaries</Button
                        ><Button v-if="canCreateTemplates" as-child class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5"
                            ><Link :href="adminUrl('/builder/templates/create')"><Plus class="mr-2 size-5" />Create Template</Link></Button
                        >
                    </div>
                </section>
                <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>
                <div v-if="forbidden" class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    You do not have permission to view Theme templates.
                </div>
                <div v-else class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
                    <section class="min-w-0">
                        <nav class="mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec] bg-white p-1">
                            <button
                                v-for="t in [
                                    { id: 'all', label: 'All Templates', count: counts.all },
                                    { id: 'pages', label: 'Page Templates', count: counts.pages },
                                    { id: 'sections', label: 'Sections', count: counts.sections },
                                    { id: 'blocks', label: 'Blocks', count: counts.blocks },
                                    { id: 'layouts', label: 'Saved Layouts', count: counts.layouts },
                                ]"
                                :key="t.id"
                                class="flex h-10 shrink-0 items-center gap-2 rounded-[10px] px-4 text-[13px] font-semibold"
                                :class="tab === t.id ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'hover:bg-violet-50'"
                                @click="chooseTab(t.id)"
                            >
                                {{ t.label
                                }}<span class="rounded-full px-2 py-0.5 text-[11px]" :class="tab === t.id ? 'bg-white/20' : 'bg-[#f0eef6]'">{{
                                    t.count
                                }}</span>
                            </button>
                        </nav>
                        <div class="mb-5 flex flex-wrap items-center gap-3">
                            <label class="relative w-full max-w-[290px]"
                                ><Search class="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#242039]" /><input
                                    v-model="q"
                                    class="h-11 w-full rounded-[10px] border border-[#dfdbea] bg-white pl-11 pr-3 text-[13px] shadow-sm outline-none"
                                    placeholder="Search templates..." /></label
                            ><label class="relative"
                                ><select
                                    v-model="kind"
                                    class="h-11 min-w-[150px] appearance-none rounded-[10px] border border-[#dfdbea] bg-white pl-3.5 pr-9 text-[13px] shadow-sm"
                                >
                                    <option value="">All Types</option>
                                    <option v-for="k in TEMPLATE_KINDS" :key="k.value" :value="k.value">{{ k.label }}</option></select
                                ><ChevronDown class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2" /></label
                            ><label class="relative"
                                ><select
                                    v-model="status"
                                    class="h-11 min-w-[145px] appearance-none rounded-[10px] border border-[#dfdbea] bg-white pl-3.5 pr-9 text-[13px] shadow-sm"
                                >
                                    <option value="">All Statuses</option>
                                    <option value="draft">Draft</option>
                                    <option value="published">Published</option></select
                                ><ChevronDown class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2"
                            /></label>
                            <div class="ml-auto inline-flex h-11 rounded-[10px] border border-[#dfdbea] bg-white p-1 shadow-sm">
                                <button
                                    class="grid w-12 place-items-center rounded-[8px]"
                                    :class="layout === 'grid' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : ''"
                                    aria-label="Grid view"
                                    @click="layout = 'grid'"
                                >
                                    <Grid2X2 class="size-[18px]" /></button
                                ><button
                                    class="grid w-12 place-items-center rounded-[8px]"
                                    :class="layout === 'list' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : ''"
                                    aria-label="List view"
                                    @click="layout = 'list'"
                                >
                                    <List class="size-[18px]" />
                                </button>
                            </div>
                        </div>
                        <div v-if="loading" class="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                            <div v-for="n in 8" :key="n" class="h-[230px] animate-pulse rounded-[13px] bg-white" />
                        </div>
                        <div v-else-if="!pagedItems.length && !error" class="rounded-xl border bg-white p-6">
                            {{ items.length ? 'No templates match your filters.' : 'No templates yet.' }}
                            <Link v-if="canCreateTemplates && !items.length" class="text-violet-700" :href="adminUrl('/builder/templates/create')"
                                >Create a template</Link
                            >
                        </div>
                        <div v-else-if="layout === 'grid'" class="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                            <article
                                v-for="item in pagedItems"
                                :key="item.id"
                                class="group overflow-hidden rounded-[13px] border bg-white p-1.5 shadow-[0_2px_7px_rgba(42,33,72,.05)]"
                                :class="selected.includes(item.id) ? 'border-violet-500 ring-1 ring-violet-400' : 'border-[#e5e2ed]'"
                            >
                                <div
                                    class="relative grid h-[124px] place-items-center overflow-hidden rounded-[9px] bg-gradient-to-br from-[#f3ecff] via-[#e8e9ff] to-[#fbe8f0]"
                                >
                                    <div
                                        class="absolute inset-0 bg-[radial-gradient(circle_at_70%_35%,rgba(154,104,255,.2),transparent_40%),linear-gradient(135deg,transparent_55%,rgba(126,81,210,.14))]"
                                    />
                                    <ImagePlaceholder class="relative size-8 text-violet-400" /><input
                                        v-if="canDeleteTemplates"
                                        type="checkbox"
                                        class="absolute left-2.5 top-2.5 size-5 accent-violet-600"
                                        :checked="selected.includes(item.id)"
                                        :aria-label="`Select ${item.title}`"
                                        @change="
                                            selected.includes(item.id)
                                                ? (selected = selected.filter((id) => id !== item.id))
                                                : (selected = [...selected, item.id])
                                        "
                                    />
                                </div>
                                <div class="px-2 pb-2 pt-2.5">
                                    <div class="flex items-center justify-between">
                                        <span
                                            class="inline-flex items-center gap-1 rounded-full bg-[#f0e7ff] px-2.5 py-1 text-[10px] font-bold text-violet-800"
                                            ><Layers3 class="size-3" />{{ kindLabel(item.template_kind) }}</span
                                        >
                                        <details class="relative">
                                            <summary class="cursor-pointer list-none px-1 text-lg leading-none">⋮</summary>
                                            <div class="absolute right-0 z-10 mt-1 w-32 rounded-lg border bg-white p-1 text-xs shadow-lg">
                                                <Link class="block rounded p-2 hover:bg-violet-50" :href="adminUrl(`/builder/templates/${item.id}`)"
                                                    >Manage</Link
                                                ><button
                                                    v-if="canDeleteTemplates"
                                                    class="w-full rounded p-2 text-left hover:bg-violet-50"
                                                    @click="removeMany([item.id])"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </details>
                                    </div>
                                    <Link
                                        :href="adminUrl(`/builder/templates/${item.id}`)"
                                        class="mt-2 block truncate text-[14px] font-extrabold hover:text-violet-700"
                                        >{{ item.title }}</Link
                                    >
                                    <p class="mt-0.5 truncate text-[11px] text-[#343248]">{{ item.description || 'Reusable design template.' }}</p>
                                    <div class="mt-2 flex gap-1.5">
                                        <Button v-if="canUpdateTemplates" as-child variant="outline" class="h-7 rounded-md px-2 text-[10px]"
                                            ><Link :href="adminUrl(`/builder/${item.id}/edit`)">Edit</Link></Button
                                        ><span class="ml-auto text-[10px] text-slate-500">{{ item.status }}</span>
                                    </div>
                                </div>
                            </article>
                        </div>
                        <div v-else class="space-y-2">
                            <article
                                v-for="item in pagedItems"
                                :key="item.id"
                                class="flex items-center gap-4 rounded-xl border border-[#e5e1ed] bg-white p-3"
                            >
                                <div class="grid size-16 place-items-center rounded-lg bg-[#f1eaff]">
                                    <ImagePlaceholder class="size-6 text-violet-400" />
                                </div>
                                <div class="min-w-0 flex-1">
                                    <b>{{ item.title }}</b>
                                    <p class="truncate text-sm text-muted-foreground">{{ item.description }}</p>
                                </div>
                                <span>{{ kindLabel(item.template_kind) }}</span><Button variant="outline" as-child
                                    ><Link :href="adminUrl(`/builder/templates/${item.id}`)">Manage</Link></Button
                                >
                            </article>
                        </div>
                        <footer class="mt-5 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                            <div v-if="canDeleteTemplates && layout === 'grid'" class="flex items-center gap-2">
                                <select v-model="bulkAction" class="h-10 rounded-[9px] border border-[#ded9eb] bg-white px-3">
                                    <option value="">Bulk Actions</option>
                                    <option value="delete">Delete selected</option></select
                                ><Button
                                    variant="outline"
                                    class="h-10 rounded-[9px] border-violet-400 text-violet-800"
                                    :disabled="!selected.length || !bulkAction || !!actingId"
                                    @click="removeMany(selected)"
                                    >Apply</Button
                                >
                            </div>
                            <span
                                >Showing {{ shownItems.length ? (pageNo - 1) * 8 + 1 : 0 }}–{{
                                    Math.min((pageNo - 1) * 8 + pagedItems.length, shownItems.length)
                                }}
                                of {{ shownItems.length }} templates</span
                            >
                            <div class="flex items-center gap-1">
                                <Button
                                    variant="outline"
                                    size="icon"
                                    class="size-9"
                                    aria-label="Previous page"
                                    :disabled="pageNo <= 1"
                                    @click="pageNo = Math.max(1, pageNo - 1)"
                                    ><ChevronLeft class="size-4" /></Button
                                ><Button
                                    v-for="n in pageNumbers"
                                    :key="n"
                                    size="icon"
                                    class="size-9"
                                    :class="pageNo === n ? 'bg-violet-700 text-white' : ''"
                                    variant="outline"
                                    @click="pageNo = n"
                                    >{{ n }}</Button
                                ><Button
                                    variant="outline"
                                    size="icon"
                                    class="size-9"
                                    aria-label="Next page"
                                    :disabled="pageNo >= pageCount"
                                    @click="pageNo = Math.min(pageCount, pageNo + 1)"
                                    ><ChevronRight class="size-4"
                                /></Button>
                            </div>
                        </footer>
                    </section>
                    <aside class="space-y-3">
                        <section class="rounded-[14px] border border-[#e5e2ed] bg-white p-4 shadow-sm">
                            <h2 class="flex items-center gap-3 text-[17px] font-extrabold">
                                <span class="grid size-9 place-items-center rounded-lg bg-[#f0e7ff] text-violet-700"><Layers3 class="size-5" /></span
                                >Template Library
                            </h2>
                            <p class="mt-3 text-[14px] leading-[22px]">
                                Templates help you save time by reusing layouts, sections, and design blocks across your website.
                            </p>
                        </section>
                        <section class="rounded-[14px] border border-[#e5e2ed] bg-white p-3 shadow-sm">
                            <h2 class="mb-2 flex items-center gap-3 text-[16px] font-extrabold">
                                <span class="grid size-8 place-items-center rounded-lg bg-[#f0e7ff] text-violet-700"><Sparkles class="size-5" /></span
                                >Quick Actions
                            </h2>
                            <div class="divide-y divide-[#eeeaf4]">
                                <Link v-if="canCreateTemplates" :href="adminUrl('/builder/templates/create')">Create template</Link
                                ><Link :href="adminUrl('/builder/template-library')">Browse template library</Link>
                            </div>
                        </section>
                        <section class="rounded-[14px] border border-[#e5e2ed] bg-white p-4 shadow-sm">
                            <h2 class="mb-2 flex items-center gap-3 text-[16px] font-extrabold">
                                <BarChart3 class="size-5 text-violet-700" />Template Types
                            </h2>
                            <div
                                v-for="row in [
                                    { label: 'Page Templates', count: counts.pages, icon: LayoutTemplate },
                                    { label: 'Sections', count: counts.sections, icon: Archive },
                                    { label: 'Blocks', count: counts.blocks, icon: Monitor },
                                    { label: 'Saved Layouts', count: counts.layouts, icon: Grid2X2 },
                                ]"
                                :key="row.label"
                                class="flex h-9 items-center gap-3 text-[13px] font-semibold"
                            >
                                <component :is="row.icon" class="size-[18px] text-[#39354e]" /><span class="flex-1">{{ row.label }}</span
                                ><span class="rounded-full bg-[#f0eef6] px-2.5 py-0.5 text-[11px]">{{ row.count }}</span>
                            </div>
                        </section>
                    </aside>
                </div>
            </main>
        </div></AppLayout
    >
</template>
