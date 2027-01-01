<script setup lang="ts">
/**
 * Page Builder documents list — matches Pages admin layout (top bar, hero, tabs, filters, table).
 */
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { Select, type SelectOption } from '@/components/ui/select';
import { ContentListSkeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { deleteBuilderDocument, listBuilderDocuments, publishBuilderDocument } from '@/lib/builder-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BuilderDocument, BuilderDocumentStatus, BuilderDocumentType, PaginationMeta } from '@/types/builder';
import { Head, Link } from '@inertiajs/vue3';
import {
    Boxes,
    ChevronLeft,
    ChevronRight,
    ChevronsUpDown,
    ExternalLink,
    FileText,
    Filter,
    Grid2X2,
    LayoutGrid,
    LayoutTemplate,
    List,
    Pencil,
    Search,
    Trash2,
} from 'lucide-vue-next';
import { computed, onMounted, ref, type Component } from 'vue';

type StatusTab = 'all' | 'published' | 'draft';
type SortField = 'title' | 'updated_at';
type ConfirmAction = {
    kind: 'publish' | 'delete' | 'bulk-publish' | 'bulk-delete';
    title: string;
    description: string;
    variant: 'default' | 'destructive';
    confirmLabel: string;
    rows: BuilderDocument[];
};

const { canViewBuilder, canCreateBuilder, canDeleteBuilder, canPublishBuilder, canUpdateBuilder } = useCmsPermissions();

const items = ref<BuilderDocument[]>([]);
const meta = ref<PaginationMeta>({ page: 1, per_page: 10, total: 0, total_pages: 1 });
const q = ref('');
const status = ref<StatusTab>('all');
const type = ref<BuilderDocumentType | ''>('');
const sort = ref('-updated_at');
const perPage = ref(10);
const pageNumber = ref(1);
const view = ref<'list' | 'grid'>('list');
const selected = ref<string[]>([]);
const bulkAction = ref('');
const loading = ref(true);
const error = ref('');
const filterOpen = ref(false);
const acting = ref(false);
const confirmOpen = ref(false);
const confirmAction = ref<ConfirmAction | null>(null);

const typeSelectOptions: SelectOption[] = [
    { value: '', label: 'All Types' },
    { value: 'page', label: 'Page' },
    { value: 'template', label: 'Template' },
    { value: 'reusable_component', label: 'Component' },
];

const statusFilterOptions: SelectOption[] = [
    { value: 'all', label: 'All Statuses' },
    { value: 'published', label: 'Published' },
    { value: 'draft', label: 'Draft' },
];

const bulkSelectOptions = computed<SelectOption[]>(() => {
    const options: SelectOption[] = [{ value: '', label: 'Bulk Actions' }];
    if (canPublishBuilder.value) {
        options.push({ value: 'publish', label: 'Publish' });
    }
    if (canDeleteBuilder.value) {
        options.push({ value: 'delete', label: 'Delete' });
    }
    return options;
});

const perPageSelectOptions: SelectOption[] = [
    { value: 10, label: '10 per page' },
    { value: 20, label: '20 per page' },
    { value: 50, label: '50 per page' },
];

const shownCount = computed(() => meta.value.total);
const from = computed(() => (shownCount.value === 0 ? 0 : (pageNumber.value - 1) * perPage.value + 1));
const to = computed(() => Math.min(pageNumber.value * perPage.value, shownCount.value));
const totalPages = computed(() => Math.max(1, meta.value.total_pages || 1));
const pageWindow = computed(() => {
    const total = totalPages.value;
    const size = 5;
    if (total <= size) {
        return Array.from({ length: total }, (_, index) => index + 1);
    }
    const half = Math.floor(size / 2);
    let start = Math.max(1, pageNumber.value - half);
    let end = start + size - 1;
    if (end > total) {
        end = total;
        start = Math.max(1, end - size + 1);
    }
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
});
const showPageEllipsis = computed(() => totalPages.value > 5 && (pageWindow.value.at(-1) ?? 0) < totalPages.value);

const headerChecked = computed(() => {
    if (items.value.length === 0 || selected.value.length === 0) return false;
    if (selected.value.length === items.value.length) return true;
    return 'indeterminate' as const;
});

const emptyTitle = computed(() => {
    if (q.value || type.value || status.value !== 'all') return 'No matching documents';
    return 'No builder documents yet';
});

const emptyDescription = computed(() => {
    if (q.value || type.value || status.value !== 'all') {
        return 'Try adjusting your search or filters to find what you are looking for.';
    }
    return 'Create visual page layouts, templates, and reusable components with the Page Builder.';
});

function typeLabel(value: BuilderDocumentType | string) {
    if (value === 'reusable_component') return 'Component';
    if (value === 'template') return 'Template';
    return 'Page';
}

function typeIcon(value: BuilderDocumentType | string): Component {
    if (value === 'reusable_component') return Boxes;
    if (value === 'template') return LayoutTemplate;
    return FileText;
}

function rowAuthor(item: BuilderDocument) {
    return item.updated_by?.name || item.created_by?.name || '—';
}

function rowDate(item: BuilderDocument) {
    if (!item.updated_at) return '—';
    return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(item.updated_at));
}

function statusLabel(value: string) {
    return value === 'published' ? 'Published' : 'Draft';
}

async function load() {
    if (!canViewBuilder.value) {
        loading.value = false;
        return;
    }

    loading.value = true;
    error.value = '';
    try {
        const result = await listBuilderDocuments({
            page: pageNumber.value,
            per_page: perPage.value,
            q: q.value.trim() || undefined,
            status: status.value === 'all' ? undefined : (status.value as BuilderDocumentStatus),
            type: type.value || undefined,
            sort: sort.value || undefined,
        });
        items.value = result.items;
        meta.value = result.meta;
    } catch (err) {
        items.value = [];
        if (err instanceof ApiClientError && err.status === 403) {
            error.value = 'You do not have permission to view Builder documents.';
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load Builder documents.';
        }
    } finally {
        loading.value = false;
    }
}

function selectTab(value: StatusTab) {
    status.value = value;
    pageNumber.value = 1;
    selected.value = [];
    bulkAction.value = '';
    void load();
}

function applyFilters() {
    pageNumber.value = 1;
    selected.value = [];
    void load();
}

function onStatusFilterChange(value: string) {
    status.value = (value as StatusTab) || 'all';
    applyFilters();
}

function onTypeFilterChange(value: string) {
    type.value = (value as BuilderDocumentType | '') || '';
    applyFilters();
}

function toggleSort(field: SortField) {
    sort.value = sort.value === field ? `-${field}` : sort.value === `-${field}` ? field : `-${field}`;
    pageNumber.value = 1;
    void load();
}

function isSelected(id: string) {
    return selected.value.includes(id);
}

function setSelected(id: string, checked: boolean | 'indeterminate') {
    const next = checked === true;
    selected.value = next
        ? selected.value.includes(id)
            ? selected.value
            : [...selected.value, id]
        : selected.value.filter((value) => value !== id);
}

function setAllSelected(checked: boolean | 'indeterminate') {
    selected.value = checked === true ? items.value.map((row) => row.id) : [];
}

function openConfirm(action: ConfirmAction) {
    confirmAction.value = action;
    confirmOpen.value = true;
}

function requestPublish(row: BuilderDocument) {
    if (!canPublishBuilder.value) return;
    openConfirm({
        kind: 'publish',
        title: 'Publish document?',
        description: `Publish “${row.title}” now?`,
        variant: 'default',
        confirmLabel: 'Publish',
        rows: [row],
    });
}

function requestDelete(row: BuilderDocument) {
    if (!canDeleteBuilder.value) return;
    openConfirm({
        kind: 'delete',
        title: 'Delete document?',
        description: `Delete “${row.title}”? This soft-deletes the Builder document.`,
        variant: 'destructive',
        confirmLabel: 'Delete',
        rows: [row],
    });
}

function requestBulk() {
    if (!bulkAction.value || !selected.value.length) return;
    const chosen = items.value.filter((row) => selected.value.includes(row.id));
    if (!chosen.length) return;

    if (bulkAction.value === 'publish') {
        if (!canPublishBuilder.value) return;
        openConfirm({
            kind: 'bulk-publish',
            title: 'Publish selected documents?',
            description: `Publish ${chosen.length} selected document${chosen.length === 1 ? '' : 's'}?`,
            variant: 'default',
            confirmLabel: 'Publish',
            rows: chosen,
        });
        return;
    }

    if (bulkAction.value === 'delete') {
        if (!canDeleteBuilder.value) return;
        openConfirm({
            kind: 'bulk-delete',
            title: 'Delete selected documents?',
            description: `Delete ${chosen.length} selected document${chosen.length === 1 ? '' : 's'}?`,
            variant: 'destructive',
            confirmLabel: 'Delete',
            rows: chosen,
        });
    }
}

async function runConfirmedAction() {
    const action = confirmAction.value;
    if (!action) return;

    acting.value = true;
    error.value = '';
    try {
        for (const row of action.rows) {
            if (action.kind === 'publish' || action.kind === 'bulk-publish') {
                await publishBuilderDocument(row.id);
            } else if (action.kind === 'delete' || action.kind === 'bulk-delete') {
                await deleteBuilderDocument(row.id);
            }
        }
        selected.value = [];
        bulkAction.value = '';
        confirmOpen.value = false;
        confirmAction.value = null;
        const count = action.rows.length;
        const label = count === 1 ? `“${action.rows[0].title}”` : `${count} documents`;
        if (action.kind === 'publish' || action.kind === 'bulk-publish') {
            toast.success(`${label} published.`);
        } else if (action.kind === 'delete' || action.kind === 'bulk-delete') {
            toast.success(`${label} deleted.`);
        }
        await load();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Action failed.';
        notifyApiError(err, { fallback: 'Action failed.', dedupeKey: 'builder-document-action' });
        confirmOpen.value = false;
    } finally {
        acting.value = false;
    }
}

function pageTo(value: number) {
    pageNumber.value = value;
    selected.value = [];
    void load();
}

function onPerPageChange(value: string) {
    perPage.value = Number(value) || 10;
    pageTo(1);
}

onMounted(load);
</script>

<template>
    <Head title="Page Builder" />

    <AppLayout>
        <div class="builder-page min-h-full text-[#171626]">
            <main v-if="canViewBuilder" class="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                            <LayoutGrid class="size-[22px]" />
                        </span>
                        <div>
                            <h1 class="text-[22px] font-bold leading-tight tracking-[-0.03em]">Page Builder</h1>
                            <p class="mt-1 text-[15px] text-[#55536a]">
                                Manage visual layouts, templates, and reusable components for your website.
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                        <Button
                            v-if="canCreateBuilder"
                            as-child
                            class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                        >
                            <Link :href="adminUrl('/builder/create')">
                                <span class="text-lg leading-none">＋</span>
                                New Document
                            </Link>
                        </Button>
                    </div>
                </section>

                <nav class="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[12px] border border-[#e3dfec]/75 bg-white p-0.5">
                    <button
                        v-for="entry in [
                            { key: 'all', label: 'All Documents' },
                            { key: 'published', label: 'Published' },
                            { key: 'draft', label: 'Drafts' },
                        ]"
                        :key="entry.key"
                        class="flex h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-4 text-sm font-medium"
                        :class="
                            status === entry.key
                                ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white'
                                : 'text-slate-800 hover:bg-violet-50'
                        "
                        @click="selectTab(entry.key as StatusTab)"
                    >
                        {{ entry.label }}
                        <span
                            v-if="status === entry.key"
                            class="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white"
                        >
                            {{ shownCount }}
                        </span>
                    </button>
                </nav>

                <section class="flex flex-wrap items-center gap-3">
                    <label
                        class="flex h-[42px] min-w-[230px] max-w-[342px] flex-1 items-center gap-2.5 rounded-[10px] border border-[#d9d5e7]/75 bg-white px-3.5 text-slate-500"
                    >
                        <Search class="size-[18px]" />
                        <input
                            v-model="q"
                            placeholder="Search documents..."
                            aria-label="Search documents"
                            class="w-full border-0 bg-transparent p-0 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:ring-0"
                            @keydown.enter.prevent="applyFilters"
                        />
                    </label>
                    <Select
                        :model-value="type"
                        :options="typeSelectOptions"
                        placeholder="All Types"
                        aria-label="Filter by type"
                        class="min-w-[190px]"
                        @change="onTypeFilterChange"
                    />
                    <Select
                        :model-value="status"
                        :options="statusFilterOptions"
                        placeholder="All Statuses"
                        aria-label="Filter by status"
                        class="min-w-[190px]"
                        @change="onStatusFilterChange"
                    />
                    <div class="ml-auto flex items-center gap-2">
                        <div class="flex h-[42px] items-center gap-1 rounded-[10px] border border-[#d9d5e7]/75 bg-white p-0.5">
                            <button
                                class="flex size-[36px] items-center justify-center rounded-[8px]"
                                :class="view === 'list' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-700 hover:bg-violet-50'"
                                aria-label="List view"
                                @click="view = 'list'"
                            >
                                <List class="size-[18px]" />
                            </button>
                            <button
                                class="flex size-[36px] items-center justify-center rounded-[8px]"
                                :class="view === 'grid' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-700 hover:bg-violet-50'"
                                aria-label="Grid view"
                                @click="view = 'grid'"
                            >
                                <Grid2X2 class="size-[17px]" />
                            </button>
                        </div>
                        <Button
                            variant="outline"
                            class="h-[42px] rounded-[10px] border-[#d9d5e7]/75 bg-white px-4"
                            @click="filterOpen = !filterOpen"
                        >
                            <Filter class="size-4" />
                            Filters
                        </Button>
                    </div>
                    <div v-if="filterOpen" class="basis-full rounded-xl border border-[#e5e1ed]/70 bg-white p-3 text-xs text-slate-600">
                        Filter by document type or status. Search applies when you press Enter.
                    </div>
                </section>

                <p v-if="error" class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
                    {{ error }}
                    <button class="ml-2 underline" @click="error = ''">Dismiss</button>
                </p>

                <ContentListSkeleton v-if="loading" variant="pages" :view="view" :rows="perPage > 10 ? 8 : 6" />

                <EmptyState v-else-if="items.length === 0" :title="emptyTitle" :description="emptyDescription">
                    <template #icon>
                        <span class="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700">
                            <LayoutGrid class="size-7" />
                        </span>
                    </template>
                    <template v-if="canCreateBuilder" #action>
                        <Button
                            as-child
                            class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                        >
                            <Link :href="adminUrl('/builder/create')">
                                <span class="text-lg leading-none">＋</span>
                                New Document
                            </Link>
                        </Button>
                    </template>
                </EmptyState>

                <section v-else-if="view === 'list'" class="rounded-[13px] border border-[#e2dfeb]/70 bg-white">
                    <div class="overflow-x-auto rounded-[13px]">
                        <table class="w-full min-w-[1050px] table-fixed text-left text-[13px]">
                            <colgroup>
                                <col class="w-12" />
                                <col class="w-[36%]" />
                                <col class="w-[14%]" />
                                <col class="w-[12%]" />
                                <col class="w-[10%]" />
                                <col class="w-[16%]" />
                                <col class="w-[12%]" />
                            </colgroup>
                            <thead class="h-[44px] border-b border-[#e8e5ef]/70 bg-[#fcfbfe] text-slate-800">
                                <tr>
                                    <th class="px-4">
                                        <Checkbox
                                            :checked="headerChecked"
                                            aria-label="Select all documents"
                                            @update:checked="setAllSelected"
                                        />
                                    </th>
                                    <th class="px-3 font-semibold">
                                        <button type="button" class="inline-flex items-center" @click="toggleSort('title')">
                                            Title
                                            <ChevronsUpDown class="ml-1 inline size-3.5" />
                                        </button>
                                    </th>
                                    <th class="px-3 font-semibold">Type</th>
                                    <th class="px-3 font-semibold">Status</th>
                                    <th class="px-3 font-semibold">Revision</th>
                                    <th class="px-3 font-semibold">
                                        <button type="button" class="inline-flex items-center" @click="toggleSort('updated_at')">
                                            Last Modified
                                            <ChevronsUpDown class="ml-1 inline size-3.5" />
                                        </button>
                                    </th>
                                    <th class="px-3 text-center font-semibold">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr
                                    v-for="row in items"
                                    :key="row.id"
                                    class="h-[62px] border-b border-[#ebe9f1]/75 last:border-0 hover:bg-[#fcfbfe]"
                                >
                                    <td class="px-4">
                                        <Checkbox
                                            :checked="isSelected(row.id)"
                                            :aria-label="`Select ${row.title}`"
                                            @update:checked="(value) => setSelected(row.id, value)"
                                        />
                                    </td>
                                    <td class="px-3">
                                        <div class="flex min-w-0 items-center gap-3">
                                            <div
                                                class="doc-thumb flex h-[48px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[8px]"
                                            >
                                                <component :is="typeIcon(row.type)" class="size-7 text-violet-700" />
                                            </div>
                                            <div class="min-w-0">
                                                <Link
                                                    v-if="canUpdateBuilder"
                                                    :href="adminUrl(`/builder/${row.id}/edit`)"
                                                    class="block truncate text-[15px] font-bold text-[#171626] hover:text-violet-700"
                                                >
                                                    {{ row.title }}
                                                </Link>
                                                <span v-else class="block truncate text-[15px] font-bold text-[#171626]">
                                                    {{ row.title }}
                                                </span>
                                                <p class="mt-0.5 truncate text-[13px] text-[#6b6780]">
                                                    {{ row.description || 'No description' }}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="px-3">
                                        <span
                                            class="inline-flex items-center gap-2 whitespace-nowrap rounded-[8px] bg-[#f2effa] px-2.5 py-1.5 text-[12px] font-medium text-[#302752]"
                                        >
                                            <component :is="typeIcon(row.type)" class="size-4" />
                                            {{ typeLabel(row.type) }}
                                        </span>
                                    </td>
                                    <td class="px-3">
                                        <span
                                            class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold"
                                            :class="
                                                row.status === 'published'
                                                    ? 'bg-[#e2f7e9] text-[#12652d]'
                                                    : 'bg-[#efedf5] text-[#555267]'
                                            "
                                        >
                                            <span
                                                class="size-2 rounded-full"
                                                :class="row.status === 'published' ? 'bg-[#20a64a]' : 'bg-[#89879c]'"
                                            />
                                            {{ statusLabel(row.status) }}
                                        </span>
                                    </td>
                                    <td class="px-3 text-slate-700">#{{ row.revision_number }}</td>
                                    <td class="px-3">
                                        <div class="flex items-center gap-2.5">
                                            <span
                                                class="flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[11px] font-bold text-violet-800"
                                            >
                                                {{ rowAuthor(row).slice(0, 1) }}
                                            </span>
                                            <span class="min-w-0">
                                                <span class="block truncate text-[12px] font-medium">{{ rowDate(row) }}</span>
                                                <span class="block truncate text-[12px] text-slate-700">{{ rowAuthor(row) }}</span>
                                            </span>
                                        </div>
                                    </td>
                                    <td class="px-2">
                                        <div class="flex items-center justify-center gap-1">
                                            <Link
                                                :href="adminUrl(`/builder/${row.id}/edit`)"
                                                class="flex size-8 items-center justify-center rounded-md text-slate-800 hover:bg-violet-50"
                                                aria-label="Edit document"
                                            >
                                                <Pencil class="size-[17px]" />
                                            </Link>
                                            <Link
                                                :href="adminUrl(`/builder/${row.id}`)"
                                                class="flex size-8 items-center justify-center rounded-md text-slate-800 hover:bg-violet-50"
                                                aria-label="View document"
                                            >
                                                <ExternalLink class="size-[17px]" />
                                            </Link>
                                            <DropdownMenu :modal="false">
                                                <DropdownMenuTrigger as-child>
                                                    <button
                                                        type="button"
                                                        class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50"
                                                        aria-label="Document actions"
                                                    >
                                                        <span class="text-lg leading-none">⋮</span>
                                                    </button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent
                                                    align="end"
                                                    :side-offset="8"
                                                    :collision-padding="16"
                                                    class="z-50 min-w-40 rounded-[12px] border border-[#e5e1ed] bg-white p-1.5 shadow-[0_12px_32px_rgba(23,22,38,0.12)]"
                                                >
                                                    <DropdownMenuItem as-child class="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50">
                                                        <Link :href="adminUrl(`/builder/${row.id}`)">Open details</Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        v-if="row.status !== 'published' && canPublishBuilder"
                                                        class="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                                        @select="requestPublish(row)"
                                                    >
                                                        Publish
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        v-if="canDeleteBuilder"
                                                        class="cursor-pointer rounded-[8px] px-3 py-2 text-xs text-red-600 focus:bg-red-50 focus:text-red-600"
                                                        @select="requestDelete(row)"
                                                    >
                                                        <Trash2 class="mr-1.5 size-3.5" />
                                                        Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <section v-else class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <article
                        v-for="row in items"
                        :key="row.id"
                        class="overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white"
                    >
                        <div class="doc-thumb flex h-36 items-center justify-center">
                            <component :is="typeIcon(row.type)" class="size-10 text-violet-700" />
                        </div>
                        <div class="p-4">
                            <div class="flex items-start justify-between gap-3">
                                <div class="min-w-0">
                                    <Link
                                        v-if="canUpdateBuilder"
                                        :href="adminUrl(`/builder/${row.id}/edit`)"
                                        class="font-semibold hover:text-violet-700"
                                    >
                                        {{ row.title }}
                                    </Link>
                                    <h2 v-else class="font-semibold">{{ row.title }}</h2>
                                    <p class="mt-1 truncate text-xs text-slate-500">{{ row.description || typeLabel(row.type) }}</p>
                                </div>
                                <Checkbox
                                    size="sm"
                                    :checked="isSelected(row.id)"
                                    :aria-label="`Select ${row.title}`"
                                    @update:checked="(value) => setSelected(row.id, value)"
                                />
                            </div>
                            <div class="mt-3 flex justify-between">
                                <span class="rounded bg-violet-50 px-2 py-1 text-xs text-violet-700">{{ typeLabel(row.type) }}</span>
                                <span class="text-xs text-slate-500">{{ statusLabel(row.status) }}</span>
                            </div>
                        </div>
                    </article>
                </section>

                <footer v-if="items.length || selected.length" class="flex flex-wrap items-center gap-3 pt-1">
                    <div class="flex items-center gap-3">
                        <Select
                            v-model="bulkAction"
                            :options="bulkSelectOptions"
                            placeholder="Bulk Actions"
                            aria-label="Bulk actions"
                            size="sm"
                            class="min-w-[145px]"
                        />
                        <Button
                            variant="outline"
                            class="h-[40px] border-violet-300 px-4 text-violet-700"
                            :disabled="!selected.length || !bulkAction || acting"
                            @click="requestBulk"
                        >
                            Apply
                        </Button>
                    </div>
                    <div class="ml-auto flex flex-wrap items-center justify-end gap-4 text-sm text-slate-700">
                        <span>Showing {{ from }}–{{ to }} of {{ shownCount }} documents</span>
                        <Select
                            :model-value="perPage"
                            :options="perPageSelectOptions"
                            aria-label="Documents per page"
                            size="sm"
                            class="min-w-[130px]"
                            @change="onPerPageChange"
                        />
                        <div class="flex h-[40px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1">
                            <button
                                class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                                :disabled="pageNumber <= 1"
                                aria-label="Previous page"
                                @click="pageTo(pageNumber - 1)"
                            >
                                <ChevronLeft class="size-4" />
                            </button>
                            <button
                                v-for="number in pageWindow"
                                :key="number"
                                class="size-8 rounded-md text-sm"
                                :class="
                                    pageNumber === number
                                        ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white'
                                        : 'hover:bg-violet-50'
                                "
                                @click="pageTo(number)"
                            >
                                {{ number }}
                            </button>
                            <span v-if="showPageEllipsis" class="px-1">…</span>
                            <button
                                v-if="showPageEllipsis"
                                type="button"
                                class="px-1 hover:bg-violet-50"
                                @click="pageTo(totalPages)"
                            >
                                {{ totalPages }}
                            </button>
                            <button
                                class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
                                :disabled="pageNumber >= totalPages"
                                aria-label="Next page"
                                @click="pageTo(pageNumber + 1)"
                            >
                                <ChevronRight class="size-4" />
                            </button>
                        </div>
                    </div>
                </footer>
            </main>

            <div v-else class="m-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                You do not have permission to view Builder documents.
            </div>
        </div>

        <ConfirmDialog
            v-model:open="confirmOpen"
            :title="confirmAction?.title"
            :description="confirmAction?.description"
            :confirm-label="confirmAction?.confirmLabel"
            :variant="confirmAction?.variant ?? 'default'"
            :loading="acting"
            @confirm="runConfirmedAction"
        />
    </AppLayout>
</template>

<style scoped>
.builder-page {
    background: #f8f7fb;
}
.doc-thumb {
    background: linear-gradient(145deg, #f0e7ff, #e8e3f6);
}
</style>
