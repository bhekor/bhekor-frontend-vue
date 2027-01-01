<script setup lang="ts">
import MediaAttachmentDetails from '@/components/media/MediaAttachmentDetails.vue';
import MediaLibraryGrid from '@/components/media/MediaLibraryGrid.vue';
import MediaList from '@/components/media/MediaList.vue';
import MediaPreview from '@/components/media/MediaPreview.vue';
import MediaUploader from '@/components/media/MediaUploader.vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { useMediaFolders } from '@/composables/useMediaFolders';
import { ApiClientError } from '@/lib/api';
import { formatBytes } from '@/lib/format';
import { listMedia } from '@/lib/media-api';
import type { ContentMediaAssociation, MediaCategory, MediaCategoryCounts, MediaItem } from '@/types/media';
import {
    Check,
    ChevronLeft,
    ChevronRight,
    CloudUpload,
    Folder,
    FolderPlus,
    Grid2X2,
    Images,
    List,
    Search,
    Trash2,
    Upload,
    X,
} from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

const props = withDefaults(
    defineProps<{
        open: boolean;
        multiple?: boolean;
        /** Pre-selected media public UUIDs */
        selected?: ContentMediaAssociation[];
        /** Opens the library filtered to this category. Other callers keep the previous filter. */
        initialCategory?: MediaCategory | '';
    }>(),
    {
        multiple: true,
        selected: () => [],
        initialCategory: '',
    },
);

const emit = defineEmits<{
    'update:open': [value: boolean];
    confirm: [items: ContentMediaAssociation[]];
}>();

type PickerTab = 'upload' | 'library';
type DateRange = '' | '7' | '30';
type ViewMode = 'grid' | 'list';

const { canViewMedia, canUploadMedia } = useCmsPermissions();

const activeTab = ref<PickerTab>('library');
const items = ref<MediaItem[]>([]);
const itemCache = ref<Map<string, MediaItem>>(new Map());
const loading = ref(false);
const error = ref<string | null>(null);
const q = ref('');
const category = ref<MediaCategory | ''>('');
const dateRange = ref<DateRange>('');
const showDeleted = ref(false);
const view = ref<ViewMode>('grid');
const page = ref(1);
const meta = ref({ page: 1, per_page: 24, total: 0, total_pages: 1 });
const categoryCounts = ref<MediaCategoryCounts>({});
const selectedMap = ref<Map<string, ContentMediaAssociation>>(new Map());
const detailsId = ref<string | null>(null);
const uploadFolder = ref('Uncategorized');
const folderError = ref<string | null>(null);

const totalRef = computed(() => meta.value.total);
const {
    folders,
    activeFolder,
    assignableFolderNames,
    refreshFolderCounts,
    filterItemsByFolder,
    createFolder,
    assignMany,
} = useMediaFolders({
    categoryCounts,
    total: totalRef,
});

const selectedIds = computed(() => [...selectedMap.value.keys()]);

function previewFromSelection(id: string): MediaItem | null {
    const cached = itemCache.value.get(id) ?? items.value.find((item) => item.id === id);
    if (cached) {
        return cached;
    }
    const assoc = selectedMap.value.get(id);
    if (!assoc) {
        return null;
    }
    const mime = assoc.mime_type || 'application/octet-stream';
    const category: MediaCategory = mime.startsWith('image/')
        ? 'image'
        : mime.startsWith('video/')
          ? 'video'
          : mime.startsWith('audio/')
            ? 'audio'
            : mime.includes('pdf') || mime.includes('document') || mime.includes('sheet') || mime.includes('text/')
              ? 'document'
              : 'other';
    return {
        id,
        original_filename: assoc.title || id,
        mime_type: mime,
        extension: '',
        size_bytes: 0,
        category,
        title: assoc.title ?? null,
        alt_text: null,
        description: null,
        width: null,
        height: null,
        checksum: null,
        created_at: null,
        updated_at: null,
        deleted_at: null,
    };
}

const selectedItems = computed(() =>
    selectedIds.value.map((id) => previewFromSelection(id)).filter((item): item is MediaItem => Boolean(item)),
);
const selectedBytes = computed(() => selectedItems.value.reduce((sum, item) => sum + (item.size_bytes || 0), 0));
const visibleItems = computed(() => filterItemsByFolder(items.value));
const detailsItem = computed(() => {
    if (!detailsId.value) {
        return null;
    }
    return itemCache.value.get(detailsId.value) ?? items.value.find((item) => item.id === detailsId.value) ?? null;
});
const folderSelectOptions = computed<SelectOption[]>(() =>
    assignableFolderNames.value.map((name) => ({ value: name, label: name })),
);
const categoryOptions: SelectOption[] = [
    { value: '', label: 'All Media Types' },
    { value: 'image', label: 'Images' },
    { value: 'video', label: 'Videos' },
    { value: 'audio', label: 'Audio' },
    { value: 'document', label: 'Documents' },
    { value: 'other', label: 'Other' },
];
const dateOptions: SelectOption[] = [
    { value: '', label: 'All Dates' },
    { value: '7', label: 'Last 7 days' },
    { value: '30', label: 'Last 30 days' },
];
const pageWindow = computed(() => {
    const totalPages = Math.max(1, meta.value.total_pages);
    const current = page.value;
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(totalPages, start + 4);
    for (let i = start; i <= end; i += 1) {
        pages.push(i);
    }
    return pages;
});
const showingLabel = computed(() => {
    if (!meta.value.total) {
        return 'Showing 0 items';
    }
    const start = (meta.value.page - 1) * meta.value.per_page + 1;
    const end = Math.min(meta.value.total, meta.value.page * meta.value.per_page);
    return `Showing ${start}–${end} of ${meta.value.total.toLocaleString()} items`;
});
const canInsert = computed(() => selectedIds.value.length > 0 && !showDeleted.value);
const insertLabel = computed(() => {
    const count = selectedIds.value.length;
    if (!count) {
        return 'Insert Selected';
    }
    return `Insert Selected (${count})`;
});

watch(
    () => props.open,
    (open) => {
        if (!open) {
            return;
        }
        selectedMap.value = new Map(
            (props.selected ?? []).map((item) => [
                item.id,
                {
                    id: item.id,
                    role: item.role || 'attachment',
                    sort_order: item.sort_order ?? 0,
                    mime_type: item.mime_type,
                    title: item.title,
                },
            ]),
        );
        detailsId.value = props.selected?.[0]?.id ?? null;
        if (props.initialCategory) {
            category.value = props.initialCategory;
        }
        page.value = 1;
        showDeleted.value = false;
        activeFolder.value = 'All Files';
        activeTab.value = canUploadMedia.value && !(props.selected?.length) ? 'upload' : 'library';
        error.value = null;
        folderError.value = null;
        void load();
    },
);

function createdAfterIso(): string | undefined {
    if (!dateRange.value) {
        return undefined;
    }
    const days = Number(dateRange.value);
    if (!days) {
        return undefined;
    }
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date.toISOString();
}

function rememberItems(rows: MediaItem[]) {
    const next = new Map(itemCache.value);
    rows.forEach((item) => next.set(item.id, item));
    itemCache.value = next;
}

async function load() {
    if (!canViewMedia.value) {
        error.value = 'You do not have permission to browse media.';
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const result = await listMedia({
            page: page.value,
            per_page: 24,
            q: q.value.trim() || undefined,
            category: category.value || undefined,
            deleted: showDeleted.value ? 1 : undefined,
            sort: '-created_at',
            created_after: createdAfterIso(),
            include_counts: 1,
        });
        items.value = result.items;
        rememberItems(result.items);
        meta.value = {
            page: result.meta.page,
            per_page: result.meta.per_page,
            total: result.meta.total,
            total_pages: result.meta.total_pages,
        };
        if (result.meta.category_counts) {
            categoryCounts.value = result.meta.category_counts;
        }
        refreshFolderCounts();
        if (detailsId.value && !result.items.some((item) => item.id === detailsId.value) && !selectedMap.value.has(detailsId.value)) {
            detailsId.value = result.items[0]?.id ?? selectedIds.value[0] ?? null;
        }
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to load media.';
        items.value = [];
    } finally {
        loading.value = false;
    }
}

function applyFilters() {
    page.value = 1;
    void load();
}

function chooseFolder(name: string) {
    activeFolder.value = name;
    page.value = 1;
    if (name === 'Trash') {
        showDeleted.value = true;
    } else {
        showDeleted.value = false;
    }
    void load();
}

function onCreateFolder() {
    const name = window.prompt('Name this folder');
    if (!name?.trim()) {
        return;
    }
    folderError.value = createFolder(name);
}

function toggle(item: MediaItem) {
    detailsId.value = item.id;
    rememberItems([item]);
    const next = new Map(selectedMap.value);
    if (next.has(item.id)) {
        next.delete(item.id);
    } else {
        if (!props.multiple) {
            next.clear();
        }
        next.set(item.id, {
            id: item.id,
            role: 'attachment',
            sort_order: next.size,
            mime_type: item.mime_type,
            title: item.title || item.original_filename,
        });
    }
    let order = 0;
    for (const value of next.values()) {
        value.sort_order = order++;
    }
    selectedMap.value = next;
}

function removeFromSelection(id: string) {
    const next = new Map(selectedMap.value);
    next.delete(id);
    let order = 0;
    for (const value of next.values()) {
        value.sort_order = order++;
    }
    selectedMap.value = next;
    if (detailsId.value === id) {
        detailsId.value = selectedIds.value[0] ?? null;
    }
}

function onUploaded(uploaded: MediaItem[]) {
    rememberItems(uploaded);
    const folder = uploadFolder.value || 'Uncategorized';
    assignMany(
        uploaded.map((item) => item.id),
        folder,
    );
    for (const item of uploaded) {
        if (!props.multiple && selectedMap.value.size > 0) {
            selectedMap.value = new Map();
        }
        selectedMap.value.set(item.id, {
            id: item.id,
            role: 'attachment',
            sort_order: selectedMap.value.size,
            mime_type: item.mime_type,
            title: item.title || item.original_filename,
        });
    }
    selectedMap.value = new Map(selectedMap.value);
    detailsId.value = uploaded[0]?.id ?? detailsId.value;
    activeTab.value = 'library';
    showDeleted.value = false;
    activeFolder.value = 'All Files';
    page.value = 1;
    void load();
}

function onDetailsUpdated(item: MediaItem) {
    rememberItems([item]);
    items.value = items.value.map((row) => (row.id === item.id ? item : row));
    if (selectedMap.value.has(item.id)) {
        const existing = selectedMap.value.get(item.id)!;
        selectedMap.value.set(item.id, {
            ...existing,
            mime_type: item.mime_type,
            title: item.title || item.original_filename,
        });
        selectedMap.value = new Map(selectedMap.value);
    }
}

function onDetailsDeleted(id: string) {
    items.value = items.value.filter((item) => item.id !== id);
    removeFromSelection(id);
    void load();
}

function onDetailsRestored(item: MediaItem) {
    rememberItems([item]);
    showDeleted.value = false;
    activeFolder.value = 'All Files';
    detailsId.value = item.id;
    void load();
}

function goToPage(value: number) {
    if (value < 1 || value > meta.value.total_pages) {
        return;
    }
    page.value = value;
    void load();
}

function confirm() {
    if (!canInsert.value) {
        return;
    }
    emit('confirm', [...selectedMap.value.values()]);
    emit('update:open', false);
}

function close() {
    emit('update:open', false);
}
</script>

<template>
    <Dialog :open="open" @update:open="emit('update:open', $event)">
        <DialogContent
            class="flex h-[min(92vh,880px)] w-[min(96vw,1180px)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl border-[#e5e1ed] p-0 sm:rounded-2xl"
        >
            <div class="flex items-start justify-between gap-3 border-b border-[#e8e4f0] px-4 py-3 sm:px-5">
                <div class="min-w-0 space-y-3">
                    <div class="flex items-center gap-2">
                        <span class="flex size-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                            <Images class="size-4" />
                        </span>
                        <div>
                            <DialogTitle class="text-lg font-bold text-violet-900">Add Media</DialogTitle>
                            <DialogDescription class="text-xs text-slate-500">
                                Upload files or choose from the Media Library.
                            </DialogDescription>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <button
                            v-if="canUploadMedia"
                            type="button"
                            class="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition"
                            :class="
                                activeTab === 'upload'
                                    ? 'border-violet-600 bg-violet-600 text-white'
                                    : 'border-violet-300 bg-white text-violet-700 hover:bg-violet-50'
                            "
                            @click="activeTab = 'upload'"
                        >
                            <Upload class="size-4" />
                            Upload Files
                        </button>
                        <button
                            type="button"
                            class="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition"
                            :class="
                                activeTab === 'library'
                                    ? 'border-violet-600 bg-violet-600 text-white'
                                    : 'border-violet-300 bg-white text-violet-700 hover:bg-violet-50'
                            "
                            @click="activeTab = 'library'"
                        >
                            <Images class="size-4" />
                            Media Library
                        </button>
                    </div>
                </div>
            </div>

            <div class="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#fbfafd]">
                <MediaUploader
                    v-if="activeTab === 'upload' && canUploadMedia"
                    variant="panel"
                    :folder-options="folderSelectOptions"
                    :target-folder="uploadFolder"
                    @update:target-folder="uploadFolder = $event"
                    @uploaded="onUploaded"
                />

                <div v-else class="flex min-h-0 flex-1 flex-col lg:flex-row">
                    <aside
                        class="flex max-h-48 w-full shrink-0 flex-col border-b border-[#e8e4f0] bg-white lg:max-h-none lg:w-56 lg:border-b-0 lg:border-r"
                    >
                        <div class="flex items-center justify-between px-3 py-3">
                            <h2 class="flex items-center gap-2 text-sm font-bold text-slate-900">
                                <Folder class="size-4 text-slate-600" />
                                Media Folders
                            </h2>
                            <button
                                type="button"
                                class="flex size-7 items-center justify-center rounded-md text-slate-600 hover:bg-violet-50 hover:text-violet-700"
                                aria-label="Create folder"
                                @click="onCreateFolder"
                            >
                                <FolderPlus class="size-4" />
                            </button>
                        </div>
                        <p v-if="folderError" class="px-3 pb-2 text-xs text-destructive">{{ folderError }}</p>
                        <div class="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
                            <button
                                v-for="folder in folders"
                                :key="folder.name"
                                type="button"
                                class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium transition"
                                :class="
                                    activeFolder === folder.name
                                        ? 'bg-[#f0e7ff] text-violet-700'
                                        : 'text-slate-700 hover:bg-slate-50'
                                "
                                @click="chooseFolder(folder.name)"
                            >
                                <Trash2 v-if="folder.name === 'Trash'" class="size-4 shrink-0" />
                                <Folder v-else class="size-4 shrink-0" />
                                <span class="min-w-0 flex-1 truncate">{{ folder.name === 'All Files' ? 'All Media' : folder.name }}</span>
                                <span class="text-xs tabular-nums text-slate-500">{{ folder.count.toLocaleString() }}</span>
                            </button>
                        </div>
                    </aside>

                    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
                        <div class="flex flex-col gap-2 border-b border-[#e8e4f0] bg-white px-3 py-3 sm:flex-row sm:items-center sm:px-4">
                            <div class="flex items-center gap-1 rounded-lg border border-[#e5e1ed] p-0.5">
                                <button
                                    type="button"
                                    class="flex size-8 items-center justify-center rounded-md transition"
                                    :class="view === 'grid' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:bg-slate-50'"
                                    aria-label="Grid view"
                                    @click="view = 'grid'"
                                >
                                    <Grid2X2 class="size-4" />
                                </button>
                                <button
                                    type="button"
                                    class="flex size-8 items-center justify-center rounded-md transition"
                                    :class="view === 'list' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:bg-slate-50'"
                                    aria-label="List view"
                                    @click="view = 'list'"
                                >
                                    <List class="size-4" />
                                </button>
                            </div>
                            <Select
                                :model-value="category"
                                :options="categoryOptions"
                                aria-label="Media type"
                                size="sm"
                                class="min-w-[150px]"
                                @update:model-value="
                                    category = ($event || '') as MediaCategory | '';
                                    applyFilters();
                                "
                            />
                            <Select
                                :model-value="dateRange"
                                :options="dateOptions"
                                aria-label="Date range"
                                size="sm"
                                class="min-w-[140px]"
                                @update:model-value="
                                    dateRange = ($event || '') as DateRange;
                                    applyFilters();
                                "
                            />
                            <div class="relative min-w-0 flex-1">
                                <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                                <Input
                                    v-model="q"
                                    placeholder="Search media..."
                                    class="h-10 rounded-[10px] border-[#d9d5e7]/75 bg-white pl-9 focus-visible:ring-violet-200"
                                    @keydown.enter.prevent="applyFilters"
                                />
                            </div>
                        </div>

                        <div class="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
                            <p v-if="error" class="mb-3 text-sm text-destructive" role="alert">{{ error }}</p>

                            <div v-if="loading" class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5" aria-busy="true">
                                <Skeleton v-for="n in 10" :key="n" class="aspect-square w-full rounded-xl" />
                            </div>

                            <template v-else-if="visibleItems.length">
                                <MediaLibraryGrid
                                    v-if="view === 'grid'"
                                    :items="visibleItems"
                                    selectable
                                    :selected-ids="selectedIds"
                                    :selected-id="detailsId"
                                    @toggle="toggle"
                                />
                                <MediaList
                                    v-else
                                    :items="visibleItems"
                                    selectable
                                    :selected-ids="selectedIds"
                                    :selected-id="detailsId"
                                    @toggle="toggle"
                                />
                            </template>

                            <div v-else class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#d9d5e7] bg-white px-6 py-16 text-center">
                                <CloudUpload class="mb-3 size-10 text-violet-400" />
                                <p class="font-semibold text-slate-900">No media found</p>
                                <p class="mt-1 max-w-sm text-sm text-slate-500">
                                    {{
                                        canUploadMedia
                                            ? 'Try another search, change folders, or upload files from the Upload Files tab.'
                                            : 'Try adjusting search or filters.'
                                    }}
                                </p>
                                <Button
                                    v-if="canUploadMedia"
                                    type="button"
                                    class="mt-4 bg-violet-600 hover:bg-violet-700"
                                    @click="activeTab = 'upload'"
                                >
                                    Upload Files
                                </Button>
                            </div>
                        </div>

                        <div
                            v-if="meta.total_pages > 1 || meta.total > 0"
                            class="flex flex-wrap items-center justify-between gap-2 border-t border-[#e8e4f0] bg-white px-3 py-2.5 text-sm text-slate-600 sm:px-4"
                        >
                            <span>{{ showingLabel }}</span>
                            <div v-if="meta.total_pages > 1" class="flex items-center gap-1">
                                <button
                                    type="button"
                                    class="flex size-8 items-center justify-center rounded-md border border-[#e5e1ed] hover:bg-slate-50 disabled:opacity-40"
                                    :disabled="page <= 1"
                                    aria-label="Previous page"
                                    @click="goToPage(page - 1)"
                                >
                                    <ChevronLeft class="size-4" />
                                </button>
                                <button
                                    v-for="pageNumber in pageWindow"
                                    :key="pageNumber"
                                    type="button"
                                    class="flex size-8 items-center justify-center rounded-md text-sm font-medium transition"
                                    :class="
                                        pageNumber === page
                                            ? 'bg-violet-600 text-white'
                                            : 'text-slate-600 hover:bg-violet-50'
                                    "
                                    @click="goToPage(pageNumber)"
                                >
                                    {{ pageNumber }}
                                </button>
                                <button
                                    type="button"
                                    class="flex size-8 items-center justify-center rounded-md border border-[#e5e1ed] hover:bg-slate-50 disabled:opacity-40"
                                    :disabled="page >= meta.total_pages"
                                    aria-label="Next page"
                                    @click="goToPage(page + 1)"
                                >
                                    <ChevronRight class="size-4" />
                                </button>
                            </div>
                        </div>
                    </div>

                    <div class="max-h-72 w-full shrink-0 border-t border-[#e8e4f0] lg:max-h-none lg:w-72 lg:border-l lg:border-t-0">
                        <MediaAttachmentDetails
                            :item="detailsItem"
                            @updated="onDetailsUpdated"
                            @deleted="onDetailsDeleted"
                            @restored="onDetailsRestored"
                        />
                    </div>
                </div>
            </div>

            <div class="flex flex-col gap-3 border-t border-[#e8e4f0] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div class="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                    <p class="text-sm font-medium text-slate-700">
                        <template v-if="selectedIds.length">
                            {{ selectedIds.length }} item{{ selectedIds.length === 1 ? '' : 's' }} selected
                            <span v-if="selectedBytes" class="text-slate-500">({{ formatBytes(selectedBytes) }})</span>
                        </template>
                        <template v-else>No items selected</template>
                    </p>
                    <div v-if="selectedItems.length" class="flex items-center gap-2">
                        <div
                            v-for="item in selectedItems.slice(0, 6)"
                            :key="item.id"
                            class="relative size-10 overflow-hidden rounded-lg border border-[#e5e1ed]"
                        >
                            <MediaPreview :item="item" class="h-full w-full" :load-image="!item.deleted_at" />
                            <button
                                type="button"
                                class="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-slate-800 text-white"
                                :aria-label="`Remove ${item.original_filename}`"
                                @click="removeFromSelection(item.id)"
                            >
                                <X class="size-3" />
                            </button>
                        </div>
                        <span v-if="selectedItems.length > 6" class="text-xs text-slate-500">+{{ selectedItems.length - 6 }}</span>
                    </div>
                </div>
                <div class="flex flex-wrap items-center justify-end gap-2">
                    <Button
                        v-if="activeTab === 'upload'"
                        type="button"
                        variant="ghost"
                        class="text-slate-600"
                        @click="activeTab = 'library'"
                    >
                        Browse Library
                    </Button>
                    <Button type="button" variant="outline" class="border-violet-300 text-violet-700" @click="close">
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        class="bg-violet-600 hover:bg-violet-700"
                        :disabled="!canInsert"
                        @click="confirm"
                    >
                        <Check class="mr-1.5 size-4" />
                        {{ insertLabel }}
                    </Button>
                </div>
            </div>
        </DialogContent>
    </Dialog>
</template>
