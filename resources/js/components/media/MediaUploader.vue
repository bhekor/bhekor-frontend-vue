<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Select, type SelectOption } from '@/components/ui/select';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { ApiClientError } from '@/lib/api';
import { formatBytes } from '@/lib/format';
import { uploadMedia } from '@/lib/media-api';
import { cn } from '@/lib/utils';
import { notifyApiError, toast } from '@/shared/notifications';
import type { SharedData } from '@/types';
import type { MediaCategory, MediaItem, MediaVisibility } from '@/types/media';
import { usePage } from '@inertiajs/vue3';
import {
    CheckCircle2,
    CloudUpload,
    FileArchive,
    FileAudio,
    FileText,
    Film,
    Image as ImageIcon,
    Loader2,
    X,
} from 'lucide-vue-next';
import { computed, onBeforeUnmount, ref, watch } from 'vue';

const props = withDefaults(
    defineProps<{
        /** `panel` matches the Add Media upload tab; `embedded` stays compact for admin modals. */
        variant?: 'embedded' | 'panel';
        folderOptions?: SelectOption[];
        targetFolder?: string;
        defaultVisibility?: MediaVisibility;
    }>(),
    {
        variant: 'embedded',
        folderOptions: () => [],
        targetFolder: 'Uncategorized',
        defaultVisibility: 'public',
    },
);

const emit = defineEmits<{
    uploaded: [items: MediaItem[]];
    'update:targetFolder': [value: string];
    'clear-completed': [];
}>();

const { canUploadMedia } = useCmsPermissions();
const page = usePage<SharedData>();
const maxBytes = computed(() => page.props.cms?.media_max_upload_bytes ?? 10 * 1024 * 1024);

type QueueEntry = {
    id: string;
    file: File;
    progress: number;
    error: string | null;
    controller: AbortController;
    done: boolean;
    previewUrl: string | null;
};

const dragging = ref(false);
const inputRef = ref<HTMLInputElement | null>(null);
const queue = ref<QueueEntry[]>([]);
const acceptCategory = ref<MediaCategory | ''>('');
const visibility = ref<MediaVisibility>(props.defaultVisibility);
const visibilityOptions: SelectOption[] = [
    { value: 'public', label: 'Public (visible on website)' },
    { value: 'private', label: 'Private (admin only)' },
];

const categoryFilters: {
    key: MediaCategory | '';
    label: string;
    hint: string;
    icon: typeof ImageIcon;
    accept: string;
}[] = [
    { key: 'image', label: 'Images', hint: 'JPG, PNG, WebP, GIF', icon: ImageIcon, accept: '.jpg,.jpeg,.png,.gif,.webp' },
    { key: 'video', label: 'Videos', hint: 'MP4, WebM', icon: Film, accept: '.mp4,.webm' },
    { key: 'audio', label: 'Audio', hint: 'MP3, WAV, OGG', icon: FileAudio, accept: '.mp3,.wav,.ogg' },
    { key: 'document', label: 'Documents', hint: 'PDF, DOC, DOCX, XLS, XLSX', icon: FileText, accept: '.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv' },
    { key: 'other', label: 'Archives', hint: 'ZIP', icon: FileArchive, accept: '.zip' },
];

const acceptAttr = computed(() => {
    const match = categoryFilters.find((item) => item.key === acceptCategory.value);
    return match?.accept ?? undefined;
});

const busy = computed(() => queue.value.some((item) => !item.done && !item.error));
const completedCount = computed(() => queue.value.filter((item) => item.done && !item.error).length);
const uploadSummary = computed(() => {
    if (!queue.value.length) {
        return '';
    }
    return `Uploading ${queue.value.length} file${queue.value.length === 1 ? '' : 's'} (${completedCount.value} of ${queue.value.length} complete)`;
});

const folderSelectOptions = computed<SelectOption[]>(() =>
    props.folderOptions.length
        ? props.folderOptions
        : [{ value: 'Uncategorized', label: 'Uncategorized' }],
);

watch(
    () => props.targetFolder,
    (value) => {
        if (!value) {
            return;
        }
        if (!folderSelectOptions.value.some((option) => String(option.value) === value)) {
            emit('update:targetFolder', String(folderSelectOptions.value[0]?.value ?? 'Uncategorized'));
        }
    },
    { immediate: true },
);

function openPicker() {
    inputRef.value?.click();
}

function onDrop(event: DragEvent) {
    dragging.value = false;
    const files = event.dataTransfer?.files;
    if (files?.length) {
        void startUploads(Array.from(files));
    }
}

function setAcceptCategory(key: MediaCategory | '') {
    acceptCategory.value = acceptCategory.value === key ? '' : key;
}

async function startUploads(files: File[]) {
    if (!canUploadMedia.value) {
        return;
    }

    const uploaded: MediaItem[] = [];

    for (const file of files) {
        const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
        const entry: QueueEntry = {
            id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
            file,
            progress: 0,
            error: null,
            controller: new AbortController(),
            done: false,
            previewUrl,
        };
        queue.value = [...queue.value, entry];

        if (file.size > maxBytes.value) {
            entry.error = `Exceeds maximum size of ${formatBytes(maxBytes.value)}.`;
            entry.done = true;
            continue;
        }

        try {
            const media = await uploadMedia(file, {
                visibility: visibility.value,
                signal: entry.controller.signal,
                onProgress: (percent) => {
                    entry.progress = percent;
                    queue.value = [...queue.value];
                },
            });
            entry.progress = 100;
            entry.done = true;
            uploaded.push(media);
        } catch (err) {
            entry.done = true;
            if (err instanceof ApiClientError && err.code === 'ABORTED') {
                entry.error = 'Cancelled';
            } else {
                entry.error = err instanceof ApiClientError ? err.message : 'Upload failed.';
                notifyApiError(err, { fallback: 'Upload failed.', dedupeKey: `media-upload:${entry.id}` });
            }
        }
        queue.value = [...queue.value];
    }

    if (uploaded.length) {
        toast.success(uploaded.length === 1 ? `“${uploaded[0].original_filename}” uploaded.` : `${uploaded.length} files uploaded.`);
        emit('uploaded', uploaded);
    }
}

function cancel(id: string) {
    const entry = queue.value.find((item) => item.id === id);
    entry?.controller.abort();
}

function clearFinished() {
    queue.value.forEach((item) => {
        if (item.done && item.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
        }
    });
    queue.value = queue.value.filter((item) => !item.done);
    emit('clear-completed');
}

onBeforeUnmount(() => {
    queue.value.forEach((item) => {
        if (item.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
        }
    });
});
</script>

<template>
    <div v-if="canUploadMedia" :class="cn(variant === 'panel' ? 'flex min-h-0 flex-1 flex-col lg:flex-row' : 'space-y-3')">
        <div :class="cn('min-h-0 space-y-4', variant === 'panel' ? 'flex-1 overflow-y-auto p-4 sm:p-5' : '')">
            <div
                class="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition"
                :class="
                    dragging
                        ? 'border-violet-500 bg-violet-50/70'
                        : 'border-violet-300 bg-gradient-to-b from-violet-50/40 to-white'
                "
                @dragenter.prevent="dragging = true"
                @dragover.prevent="dragging = true"
                @dragleave.prevent="dragging = false"
                @drop.prevent="onDrop"
            >
                <div class="flex size-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                    <CloudUpload class="size-7" />
                </div>
                <div>
                    <p class="text-base font-semibold text-slate-900">Drag &amp; Drop Files Here</p>
                    <p class="mt-1 text-xs text-slate-500">
                        Images, Videos, Audio, Documents, Archives · Max {{ formatBytes(maxBytes) }} per file
                    </p>
                </div>
                <Button
                    type="button"
                    size="sm"
                    class="h-9 rounded-lg bg-violet-600 px-4 hover:bg-violet-700"
                    :disabled="busy"
                    @click="openPicker"
                >
                    Choose Files
                </Button>
                <input
                    ref="inputRef"
                    type="file"
                    class="hidden"
                    multiple
                    :accept="acceptAttr"
                    @change="
                        startUploads(Array.from(($event.target as HTMLInputElement).files ?? []));
                        ($event.target as HTMLInputElement).value = '';
                    "
                />
            </div>

            <div v-if="variant !== 'panel'" class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5e1ed] bg-[#faf9fc] px-3 py-2">
                <div>
                    <p class="text-xs font-semibold text-slate-700">Upload visibility</p>
                    <p class="text-[11px] text-slate-500">Public files can appear on published posts and pages.</p>
                </div>
                <Select
                    :model-value="visibility"
                    :options="visibilityOptions"
                    aria-label="Upload visibility"
                    class="w-full min-w-0 sm:w-56"
                    @update:model-value="visibility = $event === 'private' ? 'private' : 'public'"
                    @change="visibility = $event === 'private' ? 'private' : 'public'"
                />
            </div>

            <div v-if="variant === 'panel'" class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                <button
                    v-for="filter in categoryFilters"
                    :key="filter.key"
                    type="button"
                    class="rounded-xl border px-3 py-3 text-left transition"
                    :class="
                        acceptCategory === filter.key
                            ? 'border-violet-500 bg-violet-50 shadow-sm'
                            : 'border-[#e5e1ed] bg-white hover:border-violet-300'
                    "
                    @click="setAcceptCategory(filter.key)"
                >
                    <component
                        :is="filter.icon"
                        class="mb-2 size-5"
                        :class="acceptCategory === filter.key ? 'text-violet-700' : 'text-slate-500'"
                    />
                    <p class="text-sm font-semibold text-slate-900">{{ filter.label }}</p>
                    <p class="mt-0.5 text-[11px] text-slate-500">{{ filter.hint }}</p>
                </button>
            </div>

            <div v-if="queue.length" class="space-y-3">
                <div class="flex items-center justify-between gap-2">
                    <h3 class="text-sm font-semibold text-slate-900">{{ uploadSummary }}</h3>
                    <Button type="button" variant="ghost" size="sm" class="h-8 text-slate-600" @click="clearFinished">
                        Clear Completed
                    </Button>
                </div>
                <ul class="space-y-2">
                    <li
                        v-for="item in queue"
                        :key="item.id"
                        class="flex items-center gap-3 rounded-xl border border-[#e5e1ed] bg-white px-3 py-2.5"
                    >
                        <div class="size-11 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                            <img v-if="item.previewUrl" :src="item.previewUrl" alt="" class="h-full w-full object-cover" />
                            <div v-else class="flex h-full w-full items-center justify-center text-slate-400">
                                <FileText class="size-5" />
                            </div>
                        </div>
                        <div class="min-w-0 flex-1">
                            <div class="flex items-start justify-between gap-2">
                                <div class="min-w-0">
                                    <p class="truncate text-sm font-medium text-slate-900">{{ item.file.name }}</p>
                                    <p class="text-xs text-slate-500">{{ formatBytes(item.file.size) }}</p>
                                </div>
                                <div class="flex shrink-0 items-center gap-2">
                                    <span
                                        v-if="item.error"
                                        class="text-xs font-medium text-destructive"
                                    >
                                        {{ item.error }}
                                    </span>
                                    <span
                                        v-else-if="item.done"
                                        class="flex items-center gap-1 text-xs font-medium text-emerald-600"
                                    >
                                        Completed
                                        <CheckCircle2 class="size-4" />
                                    </span>
                                    <span v-else class="flex items-center gap-1 text-xs font-medium text-violet-700">
                                        {{ item.progress }}%
                                        <Loader2 class="size-4 animate-spin" />
                                    </span>
                                    <button
                                        v-if="!item.done"
                                        type="button"
                                        class="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                        aria-label="Cancel upload"
                                        @click="cancel(item.id)"
                                    >
                                        <X class="size-4" />
                                    </button>
                                </div>
                            </div>
                            <div v-if="!item.error" class="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                <div
                                    class="h-full rounded-full transition-all"
                                    :class="item.done ? 'bg-emerald-500' : 'bg-violet-600'"
                                    :style="{ width: `${item.progress}%` }"
                                />
                            </div>
                        </div>
                    </li>
                </ul>
            </div>
        </div>

        <aside
            v-if="variant === 'panel'"
            class="w-full shrink-0 space-y-5 border-t border-[#e8e4f0] bg-[#faf9fc] p-4 sm:p-5 lg:w-72 lg:border-l lg:border-t-0"
        >
            <div class="space-y-2">
                <h3 class="text-sm font-bold text-slate-900">Organization</h3>
                <div class="space-y-1.5">
                    <p class="text-xs font-semibold text-slate-700">Add to folder</p>
                    <Select
                        :model-value="targetFolder"
                        :options="folderSelectOptions"
                        aria-label="Add to folder"
                        class="w-full min-w-0"
                        @update:model-value="emit('update:targetFolder', $event)"
                        @change="emit('update:targetFolder', $event)"
                    />
                    <p class="text-[11px] text-slate-500">
                        New uploads are filed into this folder in your Media Library.
                    </p>
                </div>
                <div class="space-y-1.5 pt-2">
                    <p class="text-xs font-semibold text-slate-700">Visibility</p>
                    <Select
                        :model-value="visibility"
                        :options="visibilityOptions"
                        aria-label="Upload visibility"
                        class="w-full min-w-0"
                        @update:model-value="visibility = $event === 'private' ? 'private' : 'public'"
                        @change="visibility = $event === 'private' ? 'private' : 'public'"
                    />
                    <p class="text-[11px] text-slate-500">
                        Choose Public so uploaded images can display on published posts and pages.
                    </p>
                </div>
            </div>
        </aside>
    </div>
</template>
