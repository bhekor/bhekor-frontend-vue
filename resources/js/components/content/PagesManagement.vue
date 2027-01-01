<script setup lang="ts">
/**
 * Pages admin list screen.
 * Visual design is locked — wire behaviour without changing layout or styling.
 * Reuses shared UI primitives introduced for Posts.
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
import { deleteContent, listContents, publishContent, restoreContent } from '@/lib/content-api';
import { mediaFileUrl } from '@/lib/media-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { ContentItem, ContentListParams, ContentStatus, ContentStatusCounts, PaginationMeta } from '@/types/content';
import { Head, Link, usePage } from '@inertiajs/vue3';
import {
    ArrowDownToLine,
    ArrowUpFromLine,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronsUpDown,
    ExternalLink,
    FileText,
    Filter,
    Grid2X2,
    Home,
    Image as ImageIcon,
    List,
    Mail,
    Search,
    Table2,
} from 'lucide-vue-next';
import { computed, onMounted, ref, type Component } from 'vue';

type PageTab = 'all' | 'published' | 'draft' | 'scheduled' | 'trash';
type SortField = 'title' | 'updated_at';
type ConfirmAction = {
    kind: 'publish' | 'trash' | 'restore' | 'bulk-publish' | 'bulk-trash' | 'bulk-restore';
    title: string;
    description: string;
    variant: 'default' | 'destructive';
    confirmLabel: string;
    rows: ContentItem[];
};

type PageRow = ContentItem & {
    template: string;
    image: string;
    icon: Component;
    tone: string;
};

const pageProps = usePage();
const siteUrl = computed(() => (pageProps.props as { cms?: { site_url?: string } }).cms?.site_url ?? '/');
const {
    canViewBuilder,
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canPublishContent,
    canRestoreContent,
} = useCmsPermissions();

const items = ref<ContentItem[]>([]);
const meta = ref<PaginationMeta>({ page: 1, per_page: 10, total: 0, total_pages: 1 });
const statusCounts = ref<ContentStatusCounts>({});
const templateOptions = ref<string[]>([]);
const q = ref('');
const status = ref<PageTab>('all');
const template = ref('');
const sort = ref<string>('-updated_at');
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
const brokenThumbnails = ref<Record<string, boolean>>({});

function featuredThumbnail(item: ContentItem): string {
    const media = (item.media ?? []).filter((entry) => !entry.mime_type || entry.mime_type.startsWith('image/'));
    const featured = media.find((entry) => entry.role === 'featured') ?? media[0];
    return featured?.id ? mediaFileUrl(featured.id) : '';
}

function markThumbnailBroken(id: string) {
    brokenThumbnails.value = { ...brokenThumbnails.value, [id]: true };
}

function visibleThumbnail(row: PageRow): string {
    return row.image && !brokenThumbnails.value[row.id] ? row.image : '';
}

function templateFor(item: ContentItem): string {
    if (typeof item.fields?.template === 'string' && item.fields.template.trim()) {
        return item.fields.template;
    }
    return item.builder_document_id ? 'Custom' : 'Default';
}

function iconForTemplate(name: string): Component {
    if (name === 'Homepage') return Home;
    if (name === 'Contact') return Mail;
    if (name === 'Services') return Table2;
    if (name === 'Blog Archive') return ImageIcon;
    return FileText;
}

const rows = computed<PageRow[]>(() =>
    items.value
        .map((item) => {
            const name = templateFor(item);
            return {
                ...item,
                template: name,
                image: featuredThumbnail(item),
                icon: iconForTemplate(name),
                tone: 'default',
            };
        })
        .filter((row) => !template.value || row.template === template.value),
);

const shownCount = computed(() => meta.value.total);
const from = computed(() => (shownCount.value === 0 ? 0 : (pageNumber.value - 1) * perPage.value + 1));
const to = computed(() => Math.min(pageNumber.value * perPage.value, shownCount.value));
const totalPages = computed(() => Math.max(1, meta.value.total_pages || Math.ceil(shownCount.value / perPage.value) || 1));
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

const templateSelectOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'All Templates' },
    ...templateOptions.value.map((value) => ({ value, label: value })),
]);

const statusFilterOptions = computed<SelectOption[]>(() => [
    { value: 'all', label: 'All Statuses' },
    { value: 'published', label: 'Published' },
    { value: 'draft', label: 'Draft' },
    { value: 'scheduled', label: 'Scheduled' },
]);

const bulkSelectOptions = computed<SelectOption[]>(() => {
    if (status.value === 'trash') {
        return [
            { value: '', label: 'Bulk Actions' },
            { value: 'restore', label: 'Restore' },
        ];
    }
    return [
        { value: '', label: 'Bulk Actions' },
        { value: 'publish', label: 'Publish' },
        { value: 'trash', label: 'Move to Trash' },
    ];
});

const perPageSelectOptions = computed<SelectOption[]>(() => [
    { value: 10, label: '10 per page' },
    { value: 20, label: '20 per page' },
    { value: 50, label: '50 per page' },
]);

const headerChecked = computed(() => {
    if (rows.value.length === 0 || selected.value.length === 0) return false;
    if (selected.value.length === rows.value.length) return true;
    return 'indeterminate' as const;
});

const emptyTitle = computed(() => {
    if (status.value === 'trash') return 'Trash is empty';
    if (q.value || template.value) return 'No matching pages';
    return 'No pages yet';
});

const emptyDescription = computed(() => {
    if (status.value === 'trash') return 'Deleted pages will appear here until they are restored.';
    if (q.value || template.value) return 'Try adjusting your search or filters to find what you are looking for.';
    return 'Create and manage the pages of your website, such as your homepage, about page, and contact page.';
});

function listParams(): ContentListParams {
    const editorial = status.value === 'all' || status.value === 'trash' ? undefined : (status.value as ContentStatus);
    return {
        content_type: 'page',
        status: editorial,
        deleted: status.value === 'trash' ? 1 : undefined,
        q: q.value.trim() || undefined,
        sort: sort.value || undefined,
        page: pageNumber.value,
        per_page: perPage.value,
        include_counts: 1,
    };
}

function mergeTemplateOptions(source: ContentItem[]) {
    const seen = new Set(templateOptions.value);
    source.forEach((item) => {
        const name = templateFor(item);
        if (name && !seen.has(name)) {
            seen.add(name);
            templateOptions.value = [...templateOptions.value, name].sort((a, b) => a.localeCompare(b));
        }
    });
}

async function loadPages() {
    loading.value = true;
    error.value = '';
    try {
        const result = await listContents(listParams());
        items.value = result.items;
        meta.value = result.meta;
        statusCounts.value = (result.meta as PaginationMeta & { status_counts?: ContentStatusCounts }).status_counts ?? {};
        mergeTemplateOptions(result.items);
    } catch (err) {
        items.value = [];
        if (err instanceof ApiClientError && err.status === 403) {
            error.value = 'You do not have permission to view pages.';
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load pages.';
        }
    } finally {
        loading.value = false;
    }
}

function selectTab(value: PageTab) {
    status.value = value;
    pageNumber.value = 1;
    selected.value = [];
    bulkAction.value = '';
    void loadPages();
}

function applyFilters() {
    pageNumber.value = 1;
    selected.value = [];
    void loadPages();
}

function onStatusFilterChange(value: string) {
    if (value === 'trash') {
        selectTab('trash');
        return;
    }
    status.value = (value as PageTab) || 'all';
    applyFilters();
}

function onTemplateFilterChange() {
    pageNumber.value = 1;
    selected.value = [];
}

function countFor(key: PageTab) {
    if (key === 'all') {
        return (
            statusCounts.value.all ??
            Object.entries(statusCounts.value)
                .filter(([name]) => !['all', 'trash'].includes(name))
                .reduce((sum, [, value]) => sum + Number(value || 0), 0)
        );
    }
    return statusCounts.value[key] ?? 0;
}

function toggleSort(field: SortField) {
    sort.value = sort.value === field ? `-${field}` : sort.value === `-${field}` ? field : `-${field}`;
    pageNumber.value = 1;
    void loadPages();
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
    selected.value = checked === true ? rows.value.map((row) => row.id) : [];
}

function rowAuthor(row: PageRow) {
    return row.author?.name ?? '—';
}

function rowDate(row: PageRow) {
    if (!row.updated_at) return '—';
    return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(row.updated_at));
}

function rowHref(row: PageRow) {
    return adminUrl(`/content/${row.id}/edit`);
}

function previewHref(row: PageRow) {
    const base = siteUrl.value.replace(/\/$/, '') || '';
    const slug = row.slug.replace(/^\//, '');
    if (!slug || slug === '/') {
        return base || '/';
    }
    return `${base}/pages/${slug}`;
}

function rowStatusLabel(value: string) {
    return value === 'published' ? 'Published' : value === 'scheduled' ? 'Scheduled' : value === 'pending_review' ? 'Draft' : 'Draft';
}

function openConfirm(action: ConfirmAction) {
    confirmAction.value = action;
    confirmOpen.value = true;
}

function requestPublish(row: PageRow) {
    if (!canPublishContent.value) return;
    openConfirm({
        kind: 'publish',
        title: 'Publish page?',
        description: `Publish “${row.title}” now?`,
        variant: 'default',
        confirmLabel: 'Publish',
        rows: [row],
    });
}

function requestDelete(row: PageRow) {
    if (!canDeleteContent.value) return;
    openConfirm({
        kind: 'trash',
        title: 'Move to trash?',
        description: `Move “${row.title}” to trash?`,
        variant: 'destructive',
        confirmLabel: 'Move to trash',
        rows: [row],
    });
}

function requestRestore(row: PageRow) {
    if (!canRestoreContent.value) return;
    openConfirm({
        kind: 'restore',
        title: 'Restore page?',
        description: `Restore “${row.title}” from trash?`,
        variant: 'default',
        confirmLabel: 'Restore',
        rows: [row],
    });
}

function requestBulk() {
    if (!bulkAction.value || !selected.value.length) return;
    const chosen = rows.value.filter((row) => selected.value.includes(row.id));
    if (!chosen.length) return;

    if (bulkAction.value === 'publish') {
        if (!canPublishContent.value) return;
        openConfirm({
            kind: 'bulk-publish',
            title: 'Publish selected pages?',
            description: `Publish ${chosen.length} selected page${chosen.length === 1 ? '' : 's'}?`,
            variant: 'default',
            confirmLabel: 'Publish',
            rows: chosen,
        });
        return;
    }

    if (bulkAction.value === 'trash') {
        if (!canDeleteContent.value) return;
        openConfirm({
            kind: 'bulk-trash',
            title: 'Move selected pages to trash?',
            description: `Move ${chosen.length} selected page${chosen.length === 1 ? '' : 's'} to trash?`,
            variant: 'destructive',
            confirmLabel: 'Move to trash',
            rows: chosen,
        });
        return;
    }

    if (bulkAction.value === 'restore') {
        if (!canRestoreContent.value) return;
        openConfirm({
            kind: 'bulk-restore',
            title: 'Restore selected pages?',
            description: `Restore ${chosen.length} selected page${chosen.length === 1 ? '' : 's'} from trash?`,
            variant: 'default',
            confirmLabel: 'Restore',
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
                await publishContent(row.id);
            } else if (action.kind === 'trash' || action.kind === 'bulk-trash') {
                await deleteContent(row.id);
            } else if (action.kind === 'restore' || action.kind === 'bulk-restore') {
                await restoreContent(row.id);
            }
        }
        selected.value = [];
        bulkAction.value = '';
        confirmOpen.value = false;
        confirmAction.value = null;
        const count = action.rows.length;
        const label = count === 1 ? `“${action.rows[0].title}”` : `${count} pages`;
        if (action.kind === 'publish' || action.kind === 'bulk-publish') {
            toast.success(`${label} published successfully.`);
        } else if (action.kind === 'trash' || action.kind === 'bulk-trash') {
            toast.success(`${label} moved to trash.`);
        } else if (action.kind === 'restore' || action.kind === 'bulk-restore') {
            toast.success(`${label} restored.`);
        }
        await loadPages();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Action failed.';
        notifyApiError(err, { fallback: 'Action failed.', dedupeKey: 'page-action' });
        confirmOpen.value = false;
    } finally {
        acting.value = false;
    }
}

function pageTo(value: number) {
    pageNumber.value = value;
    selected.value = [];
    void loadPages();
}

function onPerPageChange(value: string) {
    perPage.value = Number(value) || 10;
    pageTo(1);
}

onMounted(loadPages);
</script>

<template>
    <Head title="Pages" />
    <AppLayout>
        <div class="pages-page min-h-full text-[#171626]">
            <main v-if="canViewContent" class="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"><FileText class="size-[22px]"/></span>
                        <div>
                            <h1 class="text-[22px] font-bold leading-tight tracking-[-0.03em]">Pages</h1>
                            <p class="mt-1 text-[15px] text-[#55536a]">Create and manage the pages of your website, such as your homepage, about page, and contact page.</p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                        <DropdownMenu>
                            <DropdownMenuTrigger as-child>
                                <Button
                                    variant="outline"
                                    class="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                                    disabled
                                    title="Import and export will be available in a future release"
                                    aria-disabled="true"
                                >
                                    Import / Export
                                    <ChevronDown class="size-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                class="min-w-[180px] rounded-[12px] border border-[#e5e1ed] bg-white p-1.5 shadow-[0_12px_32px_rgba(23,22,38,0.12)]"
                            >
                                <DropdownMenuItem disabled class="cursor-not-allowed gap-2 rounded-[8px] px-3 py-2 text-sm text-slate-700 opacity-50">
                                    <ArrowUpFromLine class="size-4" />
                                    Import
                                </DropdownMenuItem>
                                <DropdownMenuItem disabled class="cursor-not-allowed gap-2 rounded-[8px] px-3 py-2 text-sm text-slate-700 opacity-50">
                                    <ArrowDownToLine class="size-4" />
                                    Export
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                        <Button v-if="canCreateContent" as-child class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"><Link :href="adminUrl('/content/create?type=page')"><span class="text-lg leading-none">＋</span>Create Page</Link></Button>
                    </div>
                </section>

                <nav class="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[12px] border border-[#e3dfec]/75 bg-white p-0.5">
                    <button
                        v-for="entry in [{ key: 'all', label: 'All Pages' }, { key: 'published', label: 'Published' }, { key: 'draft', label: 'Drafts' }, { key: 'scheduled', label: 'Scheduled' }, { key: 'trash', label: 'Trash' }]"
                        :key="entry.key"
                        class="flex h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-4 text-sm font-medium"
                        :class="status === entry.key ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-800 hover:bg-violet-50'"
                        @click="selectTab(entry.key as PageTab)"
                    >
                        {{ entry.label }}
                        <span class="rounded-full px-2 py-0.5 text-[11px] font-semibold" :class="status === entry.key ? 'bg-white/15 text-white' : 'bg-[#f0eef5] text-slate-700'">{{ countFor(entry.key as PageTab) }}</span>
                    </button>
                </nav>

                <section class="flex flex-wrap items-center gap-3">
                    <label class="flex h-[42px] min-w-[230px] max-w-[342px] flex-1 items-center gap-2.5 rounded-[10px] border border-[#d9d5e7]/75 bg-white px-3.5 text-slate-500">
                        <Search class="size-[18px]"/>
                        <input v-model="q" placeholder="Search pages..." aria-label="Search pages" class="w-full border-0 bg-transparent p-0 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:ring-0" @keydown.enter.prevent="applyFilters"/>
                    </label>
                    <Select v-model="template" :options="templateSelectOptions" placeholder="All Templates" aria-label="Filter by template" class="min-w-[190px]" @change="onTemplateFilterChange" />
                    <Select :model-value="status === 'trash' ? 'all' : status" :options="statusFilterOptions" placeholder="All Statuses" aria-label="Filter by status" class="min-w-[190px]" @change="onStatusFilterChange" />
                    <div class="ml-auto flex items-center gap-2">
                        <div class="flex h-[42px] items-center gap-1 rounded-[10px] border border-[#d9d5e7]/75 bg-white p-0.5">
                            <button class="flex size-[36px] items-center justify-center rounded-[8px]" :class="view === 'list' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-700 hover:bg-violet-50'" aria-label="List view" @click="view = 'list'"><List class="size-[18px]"/></button>
                            <button class="flex size-[36px] items-center justify-center rounded-[8px]" :class="view === 'grid' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-700 hover:bg-violet-50'" aria-label="Grid view" @click="view = 'grid'"><Grid2X2 class="size-[17px]"/></button>
                        </div>
                        <Button variant="outline" class="h-[42px] rounded-[10px] border-[#d9d5e7]/75 bg-white px-4" @click="filterOpen = !filterOpen"><Filter class="size-4"/>Filters</Button>
                    </div>
                    <div v-if="filterOpen" class="basis-full rounded-xl border border-[#e5e1ed]/70 bg-white p-3 text-xs text-slate-600">
                        Choose a template or status to narrow the pages list. Search applies when you press Enter.
                    </div>
                </section>

                <p v-if="error" class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">{{ error }} <button class="ml-2 underline" @click="error = ''">Dismiss</button></p>
                <ContentListSkeleton v-if="loading" variant="pages" :view="view" :rows="perPage > 10 ? 8 : 6" />
                <EmptyState v-else-if="rows.length === 0" :title="emptyTitle" :description="emptyDescription">
                    <template #icon>
                        <span class="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700">
                            <FileText class="size-7" />
                        </span>
                    </template>
                    <template v-if="canCreateContent && status !== 'trash'" #action>
                        <Button as-child class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]">
                            <Link :href="adminUrl('/content/create?type=page')">
                                <span class="text-lg leading-none">＋</span>
                                Create Page
                            </Link>
                        </Button>
                    </template>
                </EmptyState>

                <section v-else-if="view === 'list'" class="rounded-[13px] border border-[#e2dfeb]/70 bg-white">
                    <div class="overflow-x-auto rounded-[13px]">
                        <table class="w-full min-w-[1050px] table-fixed text-left text-[13px]">
                            <colgroup>
                                <col class="w-12"/>
                                <col class="w-[38%]"/>
                                <col class="w-[15%]"/>
                                <col class="w-[13%]"/>
                                <col class="w-[22%]"/>
                                <col class="w-[12%]"/>
                            </colgroup>
                            <thead class="h-[44px] border-b border-[#e8e5ef]/70 bg-[#fcfbfe] text-slate-800">
                                <tr>
                                    <th class="px-4"><Checkbox :checked="headerChecked" aria-label="Select all pages" @update:checked="setAllSelected" /></th>
                                    <th class="px-3 font-semibold"><button type="button" class="inline-flex items-center" @click="toggleSort('title')">Title <ChevronsUpDown class="ml-1 inline size-3.5"/></button></th>
                                    <th class="px-3 font-semibold">Template</th>
                                    <th class="px-3 font-semibold">Status</th>
                                    <th class="px-3 font-semibold"><button type="button" class="inline-flex items-center" @click="toggleSort('updated_at')">Last Modified <ChevronsUpDown class="ml-1 inline size-3.5"/></button></th>
                                    <th class="px-3 text-center font-semibold">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="row in rows" :key="row.id" class="h-[62px] border-b border-[#ebe9f1]/75 last:border-0 hover:bg-[#fcfbfe]">
                                    <td class="px-4"><Checkbox :checked="isSelected(row.id)" :aria-label="`Select ${row.title}`" @update:checked="(value) => setSelected(row.id, value)" /></td>
                                    <td class="px-3">
                                        <div class="flex min-w-0 items-center gap-3">
                                            <div class="page-thumb flex h-[48px] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-[8px]" :class="`thumb-${row.tone}`">
                                                <img v-if="visibleThumbnail(row)" :src="visibleThumbnail(row)" alt="" class="size-full object-cover" @error="markThumbnailBroken(row.id)"/>
                                                <component :is="row.icon" v-else class="size-8 text-violet-700"/>
                                            </div>
                                            <div class="min-w-0">
                                                <Link v-if="status !== 'trash' && canUpdateContent" :href="rowHref(row)" class="block truncate text-[15px] font-bold text-[#171626] hover:text-violet-700">{{ row.title }}</Link>
                                                <span v-else class="block truncate text-[15px] font-bold text-[#171626]">{{ row.title }}</span>
                                                <a :href="previewHref(row)" target="_blank" rel="noreferrer" class="mt-0.5 inline-flex items-center gap-1 text-[13px] text-[#443c70] hover:text-violet-700"><ExternalLink class="size-3.5"/>{{ row.slug.startsWith('/') ? row.slug : `/${row.slug}` }}</a>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="px-3">
                                        <span class="inline-flex items-center gap-2 whitespace-nowrap rounded-[8px] bg-[#f2effa] px-2.5 py-1.5 text-[12px] font-medium text-[#302752]">
                                            <component :is="row.icon" class="size-4"/>{{ row.template }}
                                        </span>
                                    </td>
                                    <td class="px-3">
                                        <span class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold" :class="row.status === 'published' ? 'bg-[#e2f7e9] text-[#12652d]' : row.status === 'scheduled' ? 'bg-[#fff4cc] text-[#865400]' : 'bg-[#efedf5] text-[#555267]'">
                                            <span class="size-2 rounded-full" :class="row.status === 'published' ? 'bg-[#20a64a]' : row.status === 'scheduled' ? 'bg-[#e7a20c]' : 'bg-[#89879c]'"/>{{ rowStatusLabel(row.status) }}
                                        </span>
                                    </td>
                                    <td class="px-3">
                                        <div class="flex items-center gap-2.5">
                                            <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[11px] font-bold text-violet-800">{{ rowAuthor(row).slice(0,1) }}</span>
                                            <span class="min-w-0">
                                                <span class="block truncate text-[12px] font-medium">{{ rowDate(row) }}</span>
                                                <span class="block truncate text-[12px] text-slate-700">{{ rowAuthor(row) }}</span>
                                            </span>
                                        </div>
                                    </td>
                                    <td class="px-2">
                                        <div class="flex items-center justify-center gap-1">
                                            <Link v-if="status !== 'trash'" :href="rowHref(row)" class="flex size-8 items-center justify-center rounded-md text-slate-800 hover:bg-violet-50" aria-label="Edit page"><FileText class="size-[17px]"/></Link>
                                            <a :href="previewHref(row)" target="_blank" rel="noreferrer" class="flex size-8 items-center justify-center rounded-md text-slate-800 hover:bg-violet-50" aria-label="Preview page"><ExternalLink class="size-[17px]"/></a>
                                            <DropdownMenu :modal="false">
                                                <DropdownMenuTrigger as-child>
                                                    <button type="button" class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50" aria-label="Page actions">
                                                        <span class="text-lg leading-none">⋮</span>
                                                    </button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent
                                                    align="end"
                                                    :side-offset="8"
                                                    :collision-padding="16"
                                                    class="z-50 min-w-40 rounded-[12px] border border-[#e5e1ed] bg-white p-1.5 shadow-[0_12px_32px_rgba(23,22,38,0.12)]"
                                                >
                                                    <DropdownMenuItem v-if="status !== 'trash'" as-child>
                                                        <Link :href="rowHref(row)">Edit with Content Editor</Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem v-if="status !== 'trash' && canViewBuilder && row.builder_document_id && row.editor_compatibility?.visual.available" as-child>
                                                        <Link :href="adminUrl('/builder/' + row.builder_document_id + '/edit')">Edit with Page Builder</Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        v-if="row.slug === '/' || row.slug === 'home' || row.slug === 'homepage'"
                                                        disabled
                                                        class="cursor-not-allowed rounded-[8px] px-3 py-2 text-xs opacity-50"
                                                    >
                                                        Homepage settings
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        v-if="status !== 'trash' && row.status !== 'published' && canPublishContent"
                                                        class="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                                        @select="requestPublish(row)"
                                                    >
                                                        Publish
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        v-if="status === 'trash' && canRestoreContent"
                                                        class="cursor-pointer rounded-[8px] px-3 py-2 text-xs focus:bg-violet-50"
                                                        @select="requestRestore(row)"
                                                    >
                                                        Restore
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        v-if="status !== 'trash' && canDeleteContent"
                                                        class="cursor-pointer rounded-[8px] px-3 py-2 text-xs text-red-600 focus:bg-red-50 focus:text-red-600"
                                                        @select="requestDelete(row)"
                                                    >
                                                        Move to trash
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
                    <article v-for="row in rows" :key="row.id" class="overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white">
                        <div class="page-thumb flex h-36 items-center justify-center overflow-hidden" :class="`thumb-${row.tone}`">
                            <img v-if="visibleThumbnail(row)" :src="visibleThumbnail(row)" alt="" class="size-full object-cover" @error="markThumbnailBroken(row.id)"/>
                            <component :is="row.icon" v-else class="size-10 text-violet-700"/>
                        </div>
                        <div class="p-4">
                            <div class="flex items-start justify-between gap-3">
                                <div class="min-w-0">
                                    <Link v-if="status !== 'trash' && canUpdateContent" :href="rowHref(row)" class="font-semibold hover:text-violet-700">{{ row.title }}</Link>
                                    <h2 v-else class="font-semibold">{{ row.title }}</h2>
                                    <p class="mt-1 text-xs text-slate-500">{{ row.slug.startsWith('/') ? row.slug : `/${row.slug}` }}</p>
                                </div>
                                <Checkbox size="sm" :checked="isSelected(row.id)" :aria-label="`Select ${row.title}`" @update:checked="(value) => setSelected(row.id, value)" />
                            </div>
                            <div class="mt-3 flex justify-between">
                                <span class="rounded bg-violet-50 px-2 py-1 text-xs text-violet-700">{{ row.template }}</span>
                                <span class="text-xs text-slate-500">{{ rowStatusLabel(row.status) }}</span>
                            </div>
                        </div>
                    </article>
                </section>

                <footer class="flex flex-wrap items-center gap-3 pt-1">
                    <div class="flex items-center gap-3">
                        <Select v-model="bulkAction" :options="bulkSelectOptions" placeholder="Bulk Actions" aria-label="Bulk actions" size="sm" class="min-w-[145px]" />
                        <Button variant="outline" class="h-[40px] border-violet-300 px-4 text-violet-700" :disabled="!selected.length || !bulkAction || acting" @click="requestBulk">Apply</Button>
                    </div>
                    <div class="ml-auto flex flex-wrap items-center justify-end gap-4 text-sm text-slate-700">
                        <span>Showing {{ from }}–{{ to }} of {{ shownCount }} pages</span>
                        <Select :model-value="perPage" :options="perPageSelectOptions" aria-label="Pages per page" size="sm" class="min-w-[130px]" @change="onPerPageChange" />
                        <div class="flex h-[40px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1">
                            <button class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40" :disabled="pageNumber <= 1" aria-label="Previous page" @click="pageTo(pageNumber - 1)"><ChevronLeft class="size-4"/></button>
                            <button v-for="number in pageWindow" :key="number" class="size-8 rounded-md text-sm" :class="pageNumber === number ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white' : 'hover:bg-violet-50'" @click="pageTo(number)">{{ number }}</button>
                            <span v-if="showPageEllipsis" class="px-1">…</span>
                            <button v-if="showPageEllipsis" type="button" class="px-1 hover:bg-violet-50" @click="pageTo(totalPages)">{{ totalPages }}</button>
                            <button class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40" :disabled="pageNumber >= totalPages" aria-label="Next page" @click="pageTo(pageNumber + 1)"><ChevronRight class="size-4"/></button>
                        </div>
                    </div>
                </footer>
            </main>
            <div v-else class="m-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">You do not have permission to view pages.</div>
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
.pages-page { background: #f8f7fb; }
.page-thumb { background: #f4efff; }
.thumb-home { background: linear-gradient(140deg,#eedbff,#a2c9f4 60%,#264d81); }
.thumb-about { background: linear-gradient(140deg,#e5d9ce,#a68e7b 55%,#443c36); }
.thumb-services { background: linear-gradient(140deg,#f4e9ff,#a873f3 58%,#5a23ba); }
.thumb-blog { background: linear-gradient(140deg,#e3ded0,#f5f0e7 55%,#b7c88e); }
.thumb-contact { background: linear-gradient(140deg,#f2dfff,#bd8df5 60%,#7040be); }
.thumb-privacy { background: linear-gradient(140deg,#f3edff,#e7ddfb); }
.thumb-terms { background: linear-gradient(140deg,#f4edff,#e5dafe); }
</style>
