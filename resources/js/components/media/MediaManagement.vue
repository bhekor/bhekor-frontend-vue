<script setup lang="ts">
/**
 * Media Library admin screen.
 * Visual design is locked — wire behaviour without changing layout or styling.
 * Reuses ConfirmDialog / EmptyState patterns from Posts/Pages.
 */
import MediaDetailsPanel from '@/components/media/MediaDetailsPanel.vue';
import MediaPreview from '@/components/media/MediaPreview.vue';
import MediaUploader from '@/components/media/MediaUploader.vue';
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
import { FilterBar, SearchField } from '@/components/ui/filter-bar';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { ApiClientError } from '@/lib/api';
import { formatDateTime } from '@/lib/datetime';
import { formatBytes } from '@/lib/format';
import { deleteMedia, listMedia, mediaFileUrl, restoreMedia } from '@/lib/media-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { SharedData } from '@/types';
import type { MediaCategory, MediaCategoryCounts, MediaItem, MediaVisibility } from '@/types/media';
import { Head, usePage } from '@inertiajs/vue3';
import {
    ChevronLeft,
    ChevronRight,
    Copy,
    Download,
    File,
    FileAudio,
    FileText,
    Film,
    Filter,
    Folder,
    FolderPlus,
    Grid2X2,
    Image as ImageIcon,
    List,
    MoreVertical,
    Pencil,
    Play,
    RotateCcw,
    Trash2,
    Upload,
    X,
} from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';

type FolderInfo = { name: string; count: number; path?: string };
type MediaCard = { item: MediaItem; thumbnail: string; folder: string };
type DateRange = '' | '7' | '30';
type ConfirmKind = 'delete' | 'restore';

const FOLDER_LIST_KEY = 'bhekor.cms.media.folders';
const FOLDER_MAP_KEY = 'bhekor.cms.media.folderMap';
const DEFAULT_FOLDERS = ['All Files', 'Uncategorized', 'Website', 'Blog', 'Pages', 'Themes', 'Uploads', 'Temp', 'Trash'] as const;

const page = usePage<SharedData>();
const { canViewMedia, canUploadMedia, canUpdateMedia, canDeleteMedia, canRestoreMedia } = useCmsPermissions();

const items = ref<MediaItem[]>([]);
const selectedId = ref<string | null>(null);
const loading = ref(true);
const error = ref('');
const forbidden = ref(false);
const q = ref('');
const category = ref<MediaCategory | ''>('');
const visibility = ref<MediaVisibility | ''>('');
const sort = ref('-created_at');
const dateRange = ref<DateRange>('');
const showDeleted = ref(false);
const view = ref<'grid' | 'list'>('grid');
const pageNumber = ref(1);
const meta = ref({ page: 1, per_page: 24, total: 0, total_pages: 1 });
const categoryCounts = ref<MediaCategoryCounts>({});
const storageBytes = ref(0);
const storageQuotaBytes = ref(10 * 1024 * 1024 * 1024);
const activeFolder = ref('All Files');
const uploadOpen = ref(false);
const editingDetails = ref(false);
const selectedIds = ref<string[]>([]);
const activeTab = ref<MediaCategory | 'all'>('all');
const filterOpen = ref(false);
const acting = ref(false);
const confirmOpen = ref(false);
const confirmKind = ref<ConfirmKind>('delete');
const folderMap = ref<Record<string, string>>(loadFolderMap());
const folders = ref<FolderInfo[]>(buildFolderInfos(loadFolderNames()));

const categories: { key: MediaCategory | 'all'; label: string }[] = [
    { key: 'all', label: 'All Media' },
    { key: 'image', label: 'Images' },
    { key: 'video', label: 'Videos' },
    { key: 'audio', label: 'Audio' },
    { key: 'document', label: 'Documents' },
    { key: 'other', label: 'Other' },
];

const categorySelectOptions: SelectOption[] = [
    { value: '', label: 'All Media Types' },
    { value: 'image', label: 'Images' },
    { value: 'video', label: 'Videos' },
    { value: 'audio', label: 'Audio' },
    { value: 'document', label: 'Documents' },
    { value: 'other', label: 'Other' },
];

const dateSelectOptions: SelectOption[] = [
    { value: '', label: 'All Dates' },
    { value: '7', label: 'Last 7 days' },
    { value: '30', label: 'Last 30 days' },
];

const sortSelectOptions: SelectOption[] = [
    { value: '-created_at', label: 'Date Added (Newest)' },
    { value: 'created_at', label: 'Date Added (Oldest)' },
    { value: 'title', label: 'Name (A–Z)' },
    { value: '-size_bytes', label: 'Largest' },
    { value: 'size_bytes', label: 'Smallest' },
];

const visibilitySelectOptions: SelectOption[] = [
    { value: '', label: 'All visibility' },
    { value: 'public', label: 'Public' },
    { value: 'private', label: 'Private' },
];

const maxBytes = computed(() => page.props.cms?.media_max_upload_bytes ?? 10 * 1024 * 1024);

const cards = computed<MediaCard[]>(() => {
    const source: MediaCard[] = items.value.map((item) => ({
        item,
        thumbnail: '',
        folder: folderMap.value[item.id] || 'Uncategorized',
    }));

    if (activeFolder.value === 'Trash') {
        return source;
    }
    if (activeFolder.value === 'All Files') {
        return source;
    }
    if (activeFolder.value === 'Uncategorized') {
        return source.filter((card) => card.folder === 'Uncategorized');
    }
    return source.filter((card) => card.folder === activeFolder.value);
});

const selectedMediaCard = computed(() => {
    const fromCards = cards.value.find((card) => card.item.id === selectedId.value);
    if (fromCards) return fromCards;
    const item = items.value.find((row) => row.id === selectedId.value);
    if (!item) return undefined;
    return { item, thumbnail: '', folder: folderMap.value[item.id] || 'Uncategorized' } satisfies MediaCard;
});

const total = computed(() => meta.value.total);
const totalPages = computed(() => Math.max(1, meta.value.total_pages || Math.ceil(total.value / 24) || 1));
const selectedSize = computed(() => (selectedMediaCard.value ? formatBytes(selectedMediaCard.value.item.size_bytes) : ''));
const storageUsedPercent = computed(() => {
    if (!storageQuotaBytes.value) return 0;
    return Math.min(100, Math.round((storageBytes.value / storageQuotaBytes.value) * 100));
});
const moveFolderNames = computed(() =>
    folders.value.map((folder) => folder.name).filter((name) => !['All Files', 'Trash'].includes(name)),
);
const emptyTitle = computed(() => {
    if (showDeleted.value) return 'Trash is empty';
    if (q.value || category.value || visibility.value || dateRange.value || (activeFolder.value !== 'All Files' && activeFolder.value !== 'Uncategorized')) {
        return 'No media found';
    }
    return 'No media yet';
});
const emptyDescription = computed(() => {
    if (showDeleted.value) return 'Deleted media will appear here until they are restored.';
    if (activeFolder.value !== 'All Files' && activeFolder.value !== 'Uncategorized' && activeFolder.value !== 'Trash') {
        return 'Move files into this folder from the card menu, or choose All Files.';
    }
    if (q.value || category.value || visibility.value || dateRange.value) {
        return 'Try adjusting your search or filters.';
    }
    return 'Upload images, videos, documents, and other assets to get started.';
});
const confirmTitle = computed(() => (confirmKind.value === 'restore' ? 'Restore media?' : 'Delete media?'));
const confirmDescription = computed(() => {
    const count = selectedIds.value.length;
    if (confirmKind.value === 'restore') {
        return count === 1
            ? 'Restore the selected media item to the library?'
            : `Restore ${count} selected media items to the library?`;
    }
    return count === 1
        ? 'Soft-delete the selected media item? You can restore it later from Trash.'
        : `Soft-delete ${count} selected media items? You can restore them later from Trash.`;
});
const confirmLabel = computed(() => (confirmKind.value === 'restore' ? 'Restore' : 'Delete'));

function loadFolderNames(): string[] {
    try {
        const raw = localStorage.getItem(FOLDER_LIST_KEY);
        if (!raw) return [...DEFAULT_FOLDERS];
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return [...DEFAULT_FOLDERS];
        const names = parsed.map(String).filter(Boolean);
        const merged: string[] = [...DEFAULT_FOLDERS];
        names.forEach((name) => {
            if (!merged.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
                merged.splice(merged.length - 1, 0, name);
            }
        });
        return merged;
    } catch {
        return [...DEFAULT_FOLDERS];
    }
}

function loadFolderMap(): Record<string, string> {
    try {
        const raw = localStorage.getItem(FOLDER_MAP_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== 'object') return {};
        return parsed as Record<string, string>;
    } catch {
        return {};
    }
}

function persistFolders() {
    const defaults = new Set<string>(DEFAULT_FOLDERS);
    const custom = folders.value.map((folder) => folder.name).filter((name) => !defaults.has(name));
    localStorage.setItem(FOLDER_LIST_KEY, JSON.stringify([...DEFAULT_FOLDERS.slice(0, -1), ...custom, 'Trash']));
}

function persistFolderMap() {
    localStorage.setItem(FOLDER_MAP_KEY, JSON.stringify(folderMap.value));
}

function buildFolderInfos(names: string[]): FolderInfo[] {
    return names.map((name) => ({ name, count: 0 }));
}

function refreshFolderCounts() {
    const counts: Record<string, number> = {};
    folders.value.forEach((folder) => {
        counts[folder.name] = 0;
    });

    const all = categoryCounts.value.all ?? meta.value.total;
    const trash = categoryCounts.value.trash ?? 0;
    counts['All Files'] = all;
    counts.Trash = trash;

    let assigned = 0;
    Object.values(folderMap.value).forEach((folderName) => {
        if (!folderName || folderName === 'Uncategorized') return;
        counts[folderName] = (counts[folderName] ?? 0) + 1;
        assigned += 1;
    });
    counts.Uncategorized = Math.max(0, all - assigned);

    folders.value = folders.value.map((folder) => ({
        ...folder,
        count: counts[folder.name] ?? 0,
    }));
}

function createdAfterIso(): string | undefined {
    if (!dateRange.value) return undefined;
    const days = Number(dateRange.value);
    if (!days) return undefined;
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date.toISOString();
}

function countFor(key: MediaCategory | 'all'): number {
    return categoryCounts.value[key] ?? (key === 'all' ? meta.value.total : 0);
}

function folderCount(folder: FolderInfo): number {
    return folder.count;
}

async function load() {
    if (!canViewMedia.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = '';
    forbidden.value = false;
    try {
        const result = await listMedia({
            page: pageNumber.value,
            per_page: 24,
            q: q.value.trim() || undefined,
            category: category.value || undefined,
            visibility: visibility.value || undefined,
            deleted: showDeleted.value ? 1 : undefined,
            sort: sort.value || '-created_at',
            created_after: createdAfterIso(),
            include_counts: 1,
        });
        items.value = result.items;
        meta.value = {
            page: result.meta.page,
            per_page: result.meta.per_page,
            total: result.meta.total,
            total_pages: result.meta.total_pages,
        };
        if (result.meta.category_counts) {
            categoryCounts.value = result.meta.category_counts;
        }
        if (typeof result.meta.storage_bytes === 'number') {
            storageBytes.value = result.meta.storage_bytes;
        }
        if (typeof result.meta.storage_quota_bytes === 'number') {
            storageQuotaBytes.value = result.meta.storage_quota_bytes;
        }
        refreshFolderCounts();
        if (!selectedId.value && result.items.length > 0) {
            selectedId.value = result.items[0].id;
            if (!selectedIds.value.length) {
                selectedIds.value = [result.items[0].id];
            }
        }
        if (selectedId.value && !items.value.some((item) => item.id === selectedId.value)) {
            selectedId.value = result.items[0]?.id ?? null;
            if (selectedId.value && !selectedIds.value.includes(selectedId.value)) {
                selectedIds.value = selectedId.value ? [selectedId.value] : [];
            }
        }
        selectedIds.value = selectedIds.value.filter((id) => items.value.some((item) => item.id === id));
    } catch (err) {
        items.value = [];
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load media.';
        }
    } finally {
        loading.value = false;
    }
}

function applyFilters() {
    pageNumber.value = 1;
    selectedIds.value = [];
    void load();
}

function selectCategory(value: typeof activeTab.value) {
    activeTab.value = value;
    category.value = value === 'all' ? '' : value;
    pageNumber.value = 1;
    selectedIds.value = [];
    void load();
}

function onCategorySelectChange(value: string) {
    category.value = (value || '') as MediaCategory | '';
    activeTab.value = category.value === '' ? 'all' : category.value;
    applyFilters();
}

function onDateSelectChange(value: string) {
    dateRange.value = (value || '') as DateRange;
    applyFilters();
}

function onSortSelectChange(value: string) {
    sort.value = value || '-created_at';
    applyFilters();
}

function onVisibilitySelectChange(value: string) {
    visibility.value = (value || '') as MediaVisibility | '';
    applyFilters();
}

function onUploaded() {
    pageNumber.value = 1;
    showDeleted.value = false;
    activeFolder.value = 'All Files';
    uploadOpen.value = false;
    void load();
}

function isSelected(id: string) {
    return selectedIds.value.includes(id);
}

function setSelected(id: string, checked: boolean | 'indeterminate') {
    const next = checked === true;
    selectedIds.value = next
        ? selectedIds.value.includes(id)
            ? selectedIds.value
            : [...selectedIds.value, id]
        : selectedIds.value.filter((value) => value !== id);
    if (next) {
        selectedId.value = id;
    }
}

const headerChecked = computed(() => {
    if (cards.value.length === 0 || selectedIds.value.length === 0) return false;
    if (cards.value.every((card) => selectedIds.value.includes(card.item.id))) return true;
    return 'indeterminate' as const;
});

function setAllSelected(checked: boolean | 'indeterminate') {
    selectedIds.value = checked === true ? cards.value.map((card) => card.item.id) : [];
    if (checked === true && cards.value[0]) {
        selectedId.value = cards.value[0].item.id;
    }
}

function fileType(item: MediaItem) {
    return item.extension.toUpperCase();
}

function cardTypeIcon(item: MediaItem) {
    return item.category === 'video'
        ? Film
        : item.category === 'audio'
          ? FileAudio
          : item.category === 'image'
            ? ImageIcon
            : item.mime_type === 'application/pdf'
              ? FileText
              : File;
}

function mediaUrl(card: MediaCard) {
    return mediaFileUrl(card.item.id);
}

async function copyUrl(card: MediaCard) {
    try {
        await navigator.clipboard.writeText(mediaUrl(card));
    } catch {
        error.value = 'Unable to copy the media URL.';
    }
}

function downloadCard(card: MediaCard) {
    const anchor = document.createElement('a');
    anchor.href = mediaUrl(card);
    anchor.download = card.item.original_filename;
    anchor.target = '_blank';
    anchor.rel = 'noreferrer';
    anchor.click();
}

function requestDeleteSelected() {
    if (!selectedIds.value.length || !canDeleteMedia.value) return;
    confirmKind.value = 'delete';
    confirmOpen.value = true;
}

function requestRestoreSelected() {
    if (!selectedIds.value.length || !canRestoreMedia.value) return;
    confirmKind.value = 'restore';
    confirmOpen.value = true;
}

async function runConfirmedAction() {
    acting.value = true;
    error.value = '';
    const ids = [...selectedIds.value];
    try {
        if (confirmKind.value === 'delete') {
            for (const id of ids) {
                await deleteMedia(id);
            }
        } else {
            for (const id of ids) {
                await restoreMedia(id);
            }
            showDeleted.value = false;
            activeFolder.value = 'All Files';
        }
        selectedIds.value = [];
        selectedId.value = null;
        confirmOpen.value = false;
        const count = ids.length;
        toast.success(
            confirmKind.value === 'delete'
                ? `${count === 1 ? 'Media item' : `${count} media items`} deleted.`
                : `${count === 1 ? 'Media item' : `${count} media items`} restored.`,
        );
        await load();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : confirmKind.value === 'restore' ? 'Unable to restore media.' : 'Unable to delete media.';
        notifyApiError(err, { fallback: confirmKind.value === 'restore' ? 'Unable to restore media.' : 'Unable to delete media.', dedupeKey: 'media-action' });
        confirmOpen.value = false;
    } finally {
        acting.value = false;
    }
}

function onUpdated(item: MediaItem) {
    items.value = items.value.map((row) => (row.id === item.id ? item : row));
}

function onDeleted(id: string) {
    items.value = items.value.filter((item) => item.id !== id);
    selectedIds.value = selectedIds.value.filter((value) => value !== id);
    selectedId.value = null;
    editingDetails.value = false;
    void load();
}

function onRestored(item: MediaItem) {
    selectedId.value = item.id;
    showDeleted.value = false;
    activeFolder.value = 'All Files';
    editingDetails.value = false;
    void load();
}

function createFolder() {
    const name = window.prompt('Name this folder');
    if (!name?.trim()) return;
    const trimmed = name.trim();
    if (folders.value.some((folder) => folder.name.toLowerCase() === trimmed.toLowerCase())) {
        error.value = 'A folder with that name already exists.';
        return;
    }
    folders.value.splice(folders.value.length - 1, 0, { name: trimmed, count: 0 });
    persistFolders();
    refreshFolderCounts();
}

function assignFolder(card: MediaCard, folderName: string) {
    if (folderName === 'Uncategorized') {
        const next = { ...folderMap.value };
        delete next[card.item.id];
        folderMap.value = next;
    } else {
        folderMap.value = { ...folderMap.value, [card.item.id]: folderName };
    }
    persistFolderMap();
    refreshFolderCounts();
}

function openCard(card: MediaCard) {
    selectedId.value = card.item.id;
    setSelected(card.item.id, true);
}

function chooseFolder(folder: FolderInfo) {
    activeFolder.value = folder.name;
    activeTab.value = 'all';
    category.value = '';
    selectedIds.value = [];
    pageNumber.value = 1;
    if (folder.name === 'Trash') {
        showDeleted.value = true;
    } else {
        showDeleted.value = false;
    }
    void load();
}

function goToPage(value: number) {
    if (value < 1 || value > totalPages.value) return;
    pageNumber.value = value;
    void load();
}

function bulkDownload() {
    selectedIds.value.forEach((id) => {
        const card = cards.value.find((row) => row.item.id === id);
        if (card) downloadCard(card);
    });
}

async function bulkCopy() {
    const urls = selectedIds.value
        .map((id) => cards.value.find((row) => row.item.id === id))
        .filter((card): card is MediaCard => Boolean(card))
        .map((card) => mediaUrl(card));
    if (!urls.length) return;
    try {
        await navigator.clipboard.writeText(urls.join('\n'));
    } catch {
        error.value = 'Unable to copy media URLs.';
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head title="Media Library" />
    <AppLayout>
        <div class="media-page min-h-full text-[#171626]">
            <main v-if="canViewMedia" class="media-main mx-auto flex max-w-[1700px] flex-col gap-4 px-5 pb-5 pt-5 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4"><div class="flex items-center gap-4"><span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"><ImageIcon class="size-[22px]"/></span><div><h1 class="text-[22px] font-bold leading-tight tracking-[-0.03em]">Media Library</h1><p class="mt-1 text-[15px] text-[#55536a]">Manage your website files including images, videos, documents, and other media assets.</p></div></div><div class="flex items-center gap-3"><Button variant="outline" class="h-[44px] rounded-[10px] border-[#dedbea]/70 bg-white px-5" @click="createFolder"><FolderPlus class="size-4"/>Create Folder</Button><Button v-if="canUploadMedia" class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]" @click="uploadOpen=true"><Upload class="size-4"/>Upload Media</Button></div></section>

                <nav class="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[12px] border border-[#e3dfec]/70 bg-white p-0.5"><button v-for="entry in categories" :key="entry.key" class="flex h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-4 text-sm font-medium" :class="activeTab === entry.key ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-800 hover:bg-violet-50'" @click="selectCategory(entry.key)">{{ entry.label }}<span class="rounded-full px-2 py-0.5 text-[11px] font-semibold" :class="activeTab === entry.key ? 'bg-white/15 text-white' : 'bg-[#f0eef5] text-slate-700'">{{ countFor(entry.key) }}</span></button></nav>

                <FilterBar>
                    <SearchField
                        v-model="q"
                        placeholder="Search media..."
                        aria-label="Search media"
                        class="min-w-[200px] border-[#d9d5e7]/70"
                        @submit="applyFilters"
                    />
                    <Select
                        v-model="category"
                        :options="categorySelectOptions"
                        placeholder="All Media Types"
                        aria-label="Filter by media type"
                        class="min-w-[180px]"
                        @change="onCategorySelectChange"
                    />
                    <Select
                        v-model="dateRange"
                        :options="dateSelectOptions"
                        placeholder="All Dates"
                        aria-label="Filter by date"
                        class="min-w-[160px]"
                        @change="onDateSelectChange"
                    />
                    <template #actions>
                        <div class="flex h-[42px] items-center gap-1 rounded-[10px] border border-[#d9d5e7]/70 bg-white p-0.5">
                            <button type="button" class="flex size-[36px] items-center justify-center rounded-[8px]" :class="view === 'grid' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-700 hover:bg-violet-50'" aria-label="Grid view" @click="view = 'grid'"><Grid2X2 class="size-[18px]" /></button>
                            <button type="button" class="flex size-[36px] items-center justify-center rounded-[8px]" :class="view === 'list' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-700 hover:bg-violet-50'" aria-label="List view" @click="view = 'list'"><List class="size-[18px]" /></button>
                        </div>
                        <Select
                            v-model="sort"
                            :options="sortSelectOptions"
                            placeholder="Sort"
                            aria-label="Sort media"
                            class="min-w-[190px]"
                            @change="onSortSelectChange"
                        />
                        <Button variant="outline" class="h-[42px] rounded-[10px] border-[#d9d5e7]/70 bg-white px-4" @click="filterOpen = !filterOpen"><Filter class="size-4" />Filters</Button>
                    </template>
                    <template v-if="filterOpen" #panel>
                        <div class="rounded-xl border border-[#e5e1ed]/70 bg-white p-3">
                            <div class="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                                <span class="font-semibold text-slate-800">Visibility</span>
                                <Select
                                    v-model="visibility"
                                    :options="visibilitySelectOptions"
                                    placeholder="All visibility"
                                    aria-label="Filter by visibility"
                                    size="sm"
                                    class="min-w-[160px]"
                                    @change="onVisibilitySelectChange"
                                />
                                <span class="text-slate-500">Search applies when you press Enter. Visibility and dates update the library immediately.</span>
                            </div>
                        </div>
                    </template>
                </FilterBar>

                <p v-if="error" class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">{{ error }} <button class="ml-2 underline" @click="error=''">Dismiss</button></p>
                <section v-if="forbidden" class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">You do not have permission to view media.</section>
                <div v-else class="media-layout grid min-h-0 flex-1 items-stretch gap-3 overflow-hidden xl:grid-cols-[245px_minmax(0,1fr)_316px]">
                    <aside class="media-side-panel flex min-h-0 flex-col rounded-[13px] border border-[#e4e1ed]/65 bg-white p-2.5"><div class="flex items-center justify-between px-1.5 py-1"><h2 class="flex items-center gap-2 text-[16px] font-bold"><Folder class="size-5 text-slate-700"/>Folders</h2><button class="flex size-7 items-center justify-center rounded-md text-slate-700 hover:bg-violet-50" aria-label="Create folder" @click="createFolder"><span class="text-xl leading-none">＋</span></button></div><div class="mt-2 flex-1 space-y-1 overflow-y-auto"><button v-for="folder in folders" :key="folder.name" class="flex min-h-[36px] w-full items-center gap-2 rounded-[8px] px-2 text-left text-[13px] font-medium" :class="activeFolder===folder.name?'bg-[#f0e7ff] text-violet-700':'text-slate-800 hover:bg-slate-50'" @click="chooseFolder(folder)"><ChevronRight v-if="['Website','Blog','Pages','Themes','Uploads','Temp'].includes(folder.name)" class="size-3.5 shrink-0 text-slate-500"/><Folder v-else-if="folder.name!=='Trash'" class="size-[17px] shrink-0"/><Trash2 v-else class="size-[17px] shrink-0"/><span class="flex-1 truncate">{{ folder.name }}</span><span class="rounded-full bg-[#f0eef5] px-2 py-0.5 text-[11px]" :class="activeFolder===folder.name?'bg-white/70':''">{{ folderCount(folder) }}</span></button></div><div class="mt-auto rounded-[11px] border border-[#e5e1ed]/70 p-3"><h3 class="flex items-center gap-2 text-[13px] font-bold"><span class="text-violet-700">▤</span>Storage Usage</h3><div class="mt-1 flex items-center justify-between text-[11px] text-slate-600"><span>{{ formatBytes(storageBytes) }} of {{ formatBytes(storageQuotaBytes) }} used</span><strong>{{ storageUsedPercent }}%</strong></div><div class="mt-2 h-2 overflow-hidden rounded-full bg-[#eae6f5]"><div class="h-full rounded-full bg-gradient-to-r from-violet-700 to-violet-500" :style="{ width: `${storageUsedPercent}%` }"/></div></div></aside>

                    <section class="media-content-panel min-w-0 rounded-[13px] border border-[#e4e1ed]/65 bg-white p-3">
                        <div v-if="loading" class="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4"><div v-for="n in 8" :key="n" class="h-[160px] animate-pulse rounded-lg bg-violet-50"/></div>
                        <EmptyState v-else-if="cards.length === 0" :title="emptyTitle" :description="emptyDescription" class="h-64 border-0 bg-transparent py-10">
                            <template #icon>
                                <ImageIcon class="size-9 text-violet-400" />
                            </template>
                            <template v-if="canUploadMedia && !showDeleted" #action>
                                <Button class="h-[40px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-white shadow-none" @click="uploadOpen = true"><Upload class="size-4" />Upload Media</Button>
                            </template>
                        </EmptyState>
                        <div v-else-if="view==='grid'" class="media-grid grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                            <article
                                v-for="card in cards"
                                :key="card.item.id"
                                class="group relative cursor-pointer overflow-hidden rounded-[11px] border bg-white text-left transition-colors"
                                :class="isSelected(card.item.id) || selectedId === card.item.id ? 'border-[#8b35f2] ring-1 ring-[#8b35f2]/40' : 'border-[#e5e2ed]/65 hover:border-[#c8b1f4]'"
                                @click="openCard(card)"
                            >
                                <div class="media-thumb relative h-[104px] overflow-hidden rounded-t-[10px] bg-slate-100">
                                    <MediaPreview :item="card.item" class="size-full" :load-image="!card.item.deleted_at" />
                                    <span v-if="card.item.category === 'video'" class="absolute inset-0 flex items-center justify-center">
                                        <span class="flex size-10 items-center justify-center rounded-full bg-black/55 text-white"><Play class="ml-0.5 size-5 fill-current" /></span>
                                    </span>
                                    <span v-if="card.item.category === 'video'" class="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">02:41</span>
                                    <div class="absolute left-2 top-2 z-10" @click.stop>
                                        <Checkbox
                                            size="sm"
                                            class="size-[19px] rounded-[4px] border-slate-500/60 bg-white/90 shadow-none"
                                            :checked="isSelected(card.item.id)"
                                            :aria-label="`Select ${card.item.original_filename}`"
                                            @update:checked="(value) => setSelected(card.item.id, value)"
                                        />
                                    </div>
                                </div>
                                <div class="flex min-h-[49px] items-center gap-2 px-2.5">
                                    <component :is="cardTypeIcon(card.item)" class="size-[17px] shrink-0 text-slate-600" />
                                    <div class="min-w-0 flex-1">
                                        <p class="truncate text-[11px] font-semibold text-slate-900">{{ card.item.original_filename }}</p>
                                        <p class="truncate text-[10px] text-slate-600">{{ fileType(card.item) }} · {{ formatBytes(card.item.size_bytes) }}</p>
                                    </div>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger as-child>
                                            <button type="button" class="flex size-6 items-center justify-center rounded text-slate-600 hover:bg-violet-50" aria-label="Media actions" @click.stop>
                                                <MoreVertical class="size-4" />
                                            </button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" class="max-h-56 min-w-36 overflow-y-auto rounded-lg border border-[#e5e1ed]/70 bg-white p-1 shadow-lg">
                                            <DropdownMenuItem class="rounded px-2 py-1.5 text-[11px] focus:bg-violet-50" @select="copyUrl(card)">Copy URL</DropdownMenuItem>
                                            <DropdownMenuItem class="rounded px-2 py-1.5 text-[11px] focus:bg-violet-50" @select="downloadCard(card)">Download</DropdownMenuItem>
                                            <template v-if="!showDeleted">
                                                <p class="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Move to</p>
                                                <DropdownMenuItem
                                                    v-for="name in moveFolderNames"
                                                    :key="name"
                                                    class="rounded px-2 py-1.5 text-[11px] focus:bg-violet-50"
                                                    @select="assignFolder(card, name)"
                                                >
                                                    {{ name }}
                                                </DropdownMenuItem>
                                            </template>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </article>
                        </div>
                        <div v-else class="overflow-x-auto">
                            <table class="w-full min-w-[650px] text-left text-xs">
                                <thead class="border-b text-slate-600">
                                    <tr>
                                        <th class="w-10 p-3">
                                            <Checkbox :checked="headerChecked" aria-label="Select all media" @update:checked="setAllSelected" />
                                        </th>
                                        <th class="p-3">File</th>
                                        <th class="p-3">Type</th>
                                        <th class="p-3">Size</th>
                                        <th class="p-3">Date added</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr
                                        v-for="card in cards"
                                        :key="card.item.id"
                                        class="cursor-pointer border-b last:border-0 hover:bg-violet-50"
                                        :class="isSelected(card.item.id) ? 'bg-violet-50/70' : ''"
                                        @click="openCard(card)"
                                    >
                                        <td class="p-3" @click.stop>
                                            <Checkbox
                                                :checked="isSelected(card.item.id)"
                                                :aria-label="`Select ${card.item.original_filename}`"
                                                @update:checked="(value) => setSelected(card.item.id, value)"
                                            />
                                        </td>
                                        <td class="flex items-center gap-3 p-2.5">
                                            <MediaPreview :item="card.item" class="size-10 rounded" :load-image="!card.item.deleted_at" />
                                            <span>{{ card.item.original_filename }}</span>
                                        </td>
                                        <td class="p-3">{{ card.item.mime_type }}</td>
                                        <td class="p-3">{{ formatBytes(card.item.size_bytes) }}</td>
                                        <td class="p-3">{{ card.item.created_at ? new Date(card.item.created_at).toLocaleDateString() : '—' }}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div v-if="!loading&&total>24" class="mt-3 flex items-center justify-between text-xs text-slate-600"><span>Page {{ pageNumber }} of {{ totalPages }} · {{ total }} items</span><div class="flex gap-1"><button class="rounded p-1.5 hover:bg-violet-50 disabled:opacity-40" :disabled="pageNumber<=1" @click="goToPage(pageNumber-1)"><ChevronLeft class="size-4"/></button><button class="rounded p-1.5 hover:bg-violet-50 disabled:opacity-40" :disabled="pageNumber>=totalPages" @click="goToPage(pageNumber+1)"><ChevronRight class="size-4"/></button></div></div>
                        <div v-if="selectedIds.length" class="selection-action-bar fixed bottom-0 z-40 flex flex-wrap items-center gap-2 border-t border-[#e4e1ed]/70 bg-white/95 px-3 py-2 backdrop-blur-sm"><span class="mr-auto text-xs font-semibold">{{ selectedIds.length }} item{{ selectedIds.length===1?'':'s' }} selected</span><Button variant="outline" size="sm" class="h-8 bg-white" @click="bulkDownload"><Download class="size-3.5"/>Download</Button><Button variant="outline" size="sm" class="h-8 bg-white" @click="bulkCopy"><Copy class="size-3.5"/>Copy</Button><Button v-if="showDeleted && canRestoreMedia" variant="outline" size="sm" class="h-8 bg-white text-violet-700" :disabled="acting" @click="requestRestoreSelected"><RotateCcw class="size-3.5"/>Restore</Button><Button v-if="!showDeleted && canDeleteMedia" variant="outline" size="sm" class="h-8 border-red-200 bg-white text-red-600" :disabled="acting" @click="requestDeleteSelected"><Trash2 class="size-3.5"/>Delete</Button></div>
                    </section>

                    <aside v-if="selectedMediaCard" class="media-side-panel min-h-0 space-y-3 rounded-[13px] border border-[#e4e1ed]/65 bg-white p-4"><div class="flex items-center justify-between"><h2 class="text-[16px] font-bold">Media Details</h2><button class="rounded-md p-1 text-slate-500 hover:bg-violet-50" aria-label="Close media details" @click="selectedId=null"><X class="size-5"/></button></div><div class="flex h-[154px] items-center justify-center overflow-hidden rounded-[9px] bg-slate-100"><MediaPreview :item="selectedMediaCard.item" class="size-full" :load-image="!selectedMediaCard.item.deleted_at"/></div><div><h3 class="truncate text-[14px] font-bold">{{ selectedMediaCard.item.original_filename }}</h3><p class="text-xs text-slate-600">{{ fileType(selectedMediaCard.item) }} · {{ selectedSize }}</p></div><dl class="space-y-2 text-[12px]"><div class="flex justify-between gap-2"><dt class="text-slate-500">Uploaded</dt><dd class="font-medium">{{ selectedMediaCard.item.created_at?formatDateTime(selectedMediaCard.item.created_at):'—' }}</dd></div><div class="flex justify-between gap-2"><dt class="text-slate-500">Uploaded by</dt><dd class="flex items-center gap-1.5 font-medium"><span class="flex size-5 items-center justify-center rounded-full bg-violet-100 text-[9px] font-bold text-violet-700">{{ (selectedMediaCard.item.uploaded_by?.name??'A').slice(0,1) }}</span>{{ selectedMediaCard.item.uploaded_by?.name??'—' }}</dd></div><div v-if="selectedMediaCard.item.width" class="flex justify-between gap-2"><dt class="text-slate-500">Dimensions</dt><dd class="font-medium">{{ selectedMediaCard.item.width }} × {{ selectedMediaCard.item.height }}</dd></div><div class="flex justify-between gap-2"><dt class="text-slate-500">Mime Type</dt><dd class="max-w-[160px] truncate font-medium">{{ selectedMediaCard.item.mime_type }}</dd></div></dl><div class="space-y-1"><label class="text-xs font-bold">URL</label><div class="flex min-w-0 items-center gap-1"><Input readonly :model-value="mediaUrl(selectedMediaCard)" class="h-8 min-w-0 flex-1 rounded-md border border-[#e5e1ed]/70 bg-[#fbfaff] px-2 text-[10px] shadow-none focus-visible:ring-0" /><button type="button" class="flex size-8 shrink-0 items-center justify-center rounded-md border border-[#e5e1ed]/70 hover:bg-violet-50" aria-label="Copy URL" @click="copyUrl(selectedMediaCard)"><Copy class="size-4" /></button></div></div><Button v-if="(canUpdateMedia && !selectedMediaCard.item.deleted_at) || (canRestoreMedia && selectedMediaCard.item.deleted_at)" variant="outline" class="mt-1 h-[42px] w-full rounded-[9px] border-[#a86ce6] bg-gradient-to-b from-white to-[#f5ecff] font-semibold text-[#6b21c7] shadow-none hover:border-[#8b35f2] hover:from-[#fcf9ff] hover:to-[#efe2ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600" @click="editingDetails=true"><Pencil class="size-4"/>Edit Media</Button></aside>
                </div>
            </main>
            <div
                v-else
                class="mx-auto max-w-[1700px] px-5 pb-6 pt-5 md:px-7"
            >
                <div class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                    You do not have permission to view media.
                </div>
            </div>

            <div
                v-if="editingDetails && selectedMediaCard"
                class="fixed inset-0 z-50 flex items-center justify-center bg-[#17122a]/40 p-4 backdrop-blur-[2px]"
                @click.self="editingDetails = false"
            >
                <section class="w-full max-w-[860px]" role="dialog" aria-modal="true" aria-label="Edit media">
                    <MediaDetailsPanel
                        :item="selectedMediaCard.item"
                        @updated="onUpdated"
                        @deleted="onDeleted"
                        @restored="onRestored"
                        @close="editingDetails = false"
                    />
                </section>
            </div>
            <div v-if="uploadOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4" @click.self="uploadOpen=false"><section class="w-full max-w-2xl rounded-2xl border border-[#e5e1ed]/70 bg-white p-5 shadow-xl"><div class="mb-4 flex items-center justify-between"><h2 class="text-lg font-bold">Upload Media</h2><button class="rounded-md p-1 hover:bg-violet-50" aria-label="Close upload dialog" @click="uploadOpen=false"><X class="size-5"/></button></div><p class="mb-4 text-sm text-slate-500">Upload images, videos, audio, and documents. Maximum {{ formatBytes(maxBytes) }} per file.</p><MediaUploader v-if="canUploadMedia" @uploaded="onUploaded"/></section></div>

            <ConfirmDialog
                v-model:open="confirmOpen"
                :title="confirmTitle"
                :description="confirmDescription"
                :confirm-label="confirmLabel"
                :variant="confirmKind === 'delete' ? 'destructive' : 'default'"
                :loading="acting"
                @confirm="runConfirmedAction"
            />
        </div>
    </AppLayout>
</template>

<style scoped>
.media-page { background: #f8f7fb; }
.media-main { height: calc(100vh - 62px); min-height: 0; overflow: hidden; }
.media-layout { min-height: 0; }
.media-layout > .media-side-panel { height: 100%; max-height: 100%; }
.media-content-panel { height: 100%; min-height: 0; overflow-y: auto; }
.selection-action-bar { left: calc(545px + max(0px, (100vw - 1960px) / 2)); right: calc(356px + max(0px, (100vw - 1960px) / 2)); }
@media (max-width: 1279px) { .selection-action-bar { left: 0; right: 0; } }
.media-thumb { background: linear-gradient(145deg,#e8e3f6,#f7f5fb); }
</style>
