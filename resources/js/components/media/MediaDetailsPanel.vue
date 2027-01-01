<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import MediaPreview from '@/components/media/MediaPreview.vue';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, type SelectOption } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { formatDateTime } from '@/lib/datetime';
import { formatBytes } from '@/lib/format';
import { deleteMedia, getMediaUsage, replaceMedia, restoreMedia, updateMedia } from '@/lib/media-api';
import type { MediaItem, MediaUsageEntry, MediaVisibility } from '@/types/media';
import { Link } from '@inertiajs/vue3';
import { ExternalLink, Link2, Pencil, RefreshCw, Trash2, X } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

const props = defineProps<{
    item: MediaItem | null;
}>();

const emit = defineEmits<{
    updated: [item: MediaItem];
    deleted: [id: string];
    restored: [item: MediaItem];
    close: [];
}>();

const { canUpdateMedia, canDeleteMedia, canRestoreMedia } = useCmsPermissions();

const title = ref('');
const altText = ref('');
const caption = ref('');
const description = ref('');
const visibility = ref<MediaVisibility>('private');
const saving = ref(false);
const replacing = ref(false);
const error = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const flash = ref<string | null>(null);
const usages = ref<MediaUsageEntry[]>([]);
const usageNotes = ref<string[]>([]);
const usageLoading = ref(false);
const replaceInput = ref<HTMLInputElement | null>(null);
const confirmOpen = ref(false);
const confirmKind = ref<'delete' | 'replace'>('delete');
const pendingReplaceFile = ref<File | null>(null);

const visibilityOptions: SelectOption[] = [
    { value: 'private', label: 'Private' },
    { value: 'public', label: 'Public' },
];

const fieldClass =
    'h-9 w-full rounded-lg border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0';
const textareaClass =
    'rounded-lg border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0';

const specs = computed(() => {
    if (!props.item) {
        return '';
    }
    const parts = [props.item.extension?.toUpperCase() || props.item.mime_type, formatBytes(props.item.size_bytes)];
    if (props.item.width && props.item.height) {
        parts.push(`${props.item.width} × ${props.item.height}`);
    }
    return parts.join(' · ');
});

const confirmTitle = computed(() => (confirmKind.value === 'replace' ? 'Replace this file?' : 'Delete media?'));
const confirmDescription = computed(() => {
    if (confirmKind.value === 'replace') {
        return 'Replace this file while keeping the same media ID and references? The previous file is removed only after a successful replace.';
    }
    const name = props.item?.title || props.item?.original_filename || 'this media';
    if (usages.value.length > 0) {
        return `“${name}” is still referenced (${usages.value.length}). Soft-delete anyway? References are not removed.`;
    }
    return `Delete “${name}”? This soft-deletes the media.`;
});
const confirmLabel = computed(() => (confirmKind.value === 'replace' ? 'Replace' : 'Delete'));

const dirty = computed(() => {
    if (!props.item) {
        return false;
    }
    return (
        (title.value || '') !== (props.item.title || '') ||
        (altText.value || '') !== (props.item.alt_text || '') ||
        (caption.value || '') !== (props.item.caption || '') ||
        (description.value || '') !== (props.item.description || '') ||
        visibility.value !== ((props.item.visibility as MediaVisibility) || 'private')
    );
});

watch(
    () => props.item,
    (item) => {
        title.value = item?.title ?? '';
        altText.value = item?.alt_text ?? '';
        caption.value = item?.caption ?? '';
        description.value = item?.description ?? '';
        visibility.value = (item?.visibility as MediaVisibility) || 'private';
        error.value = null;
        fieldErrors.value = {};
        flash.value = null;
        usages.value = [];
        usageNotes.value = [];
        if (item && !item.deleted_at) {
            void loadUsage(item.id);
        }
    },
    { immediate: true },
);

async function loadUsage(id: string) {
    usageLoading.value = true;
    try {
        const result = await getMediaUsage(id);
        usages.value = result.usages;
        const notes = result.meta?.coverage_notes;
        usageNotes.value = Array.isArray(notes) ? notes.map(String) : [];
    } catch {
        usages.value = [];
    } finally {
        usageLoading.value = false;
    }
}

async function save() {
    if (!props.item || !canUpdateMedia.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
        const updated = await updateMedia(props.item.id, {
            title: title.value || null,
            alt_text: altText.value || null,
            caption: caption.value || null,
            description: description.value || null,
            visibility: visibility.value,
        });
        flash.value = 'Metadata saved.';
        emit('updated', updated);
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to save metadata.';
        }
    } finally {
        saving.value = false;
    }
}

function onReplace(event: Event) {
    if (!props.item || !canUpdateMedia.value) {
        return;
    }
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
        return;
    }
    pendingReplaceFile.value = file;
    confirmKind.value = 'replace';
    confirmOpen.value = true;
    input.value = '';
}

function onDelete() {
    if (!props.item || !canDeleteMedia.value) {
        return;
    }
    pendingReplaceFile.value = null;
    confirmKind.value = 'delete';
    confirmOpen.value = true;
}

async function runConfirmedAction() {
    if (!props.item) {
        return;
    }

    if (confirmKind.value === 'replace') {
        const file = pendingReplaceFile.value;
        if (!file || !canUpdateMedia.value) {
            confirmOpen.value = false;
            return;
        }
        replacing.value = true;
        error.value = null;
        try {
            const updated = await replaceMedia(props.item.id, file);
            flash.value = 'File replaced. References keep the same media ID.';
            emit('updated', updated);
            confirmOpen.value = false;
        } catch (err) {
            error.value = err instanceof ApiClientError ? err.message : 'Replace failed. Previous file was preserved.';
            confirmOpen.value = false;
        } finally {
            replacing.value = false;
            pendingReplaceFile.value = null;
        }
        return;
    }

    if (!canDeleteMedia.value) {
        confirmOpen.value = false;
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        const id = props.item.id;
        await deleteMedia(id);
        confirmOpen.value = false;
        emit('deleted', id);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Delete failed.';
        confirmOpen.value = false;
    } finally {
        saving.value = false;
    }
}

async function onRestore() {
    if (!props.item || !canRestoreMedia.value) {
        return;
    }
    saving.value = true;
    try {
        const restored = await restoreMedia(props.item.id);
        flash.value = 'Media restored.';
        emit('restored', restored);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Restore failed.';
    } finally {
        saving.value = false;
    }
}

function usageHref(entry: MediaUsageEntry): string | null {
    if (!entry.resource_id) {
        return null;
    }
    if (entry.resource_type === 'content') {
        return adminUrl(`/content/${entry.resource_id}/edit`);
    }
    if (entry.resource_type === 'builder_document') {
        return adminUrl(`/builder/${entry.resource_id}/edit`);
    }
    return null;
}
</script>

<template>
    <div v-if="item" class="flex max-h-[min(92vh,880px)] flex-col overflow-hidden rounded-2xl border border-[#e5e1ed]/80 bg-white shadow-xl">
        <!-- Header -->
        <div class="flex shrink-0 items-start justify-between gap-3 border-b border-[#e8e4f0] px-5 py-4">
            <div class="flex min-w-0 items-start gap-3">
                <span class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                    <Pencil class="size-4" />
                </span>
                <div class="min-w-0">
                    <h2 class="text-lg font-bold tracking-tight text-violet-900">Edit Media</h2>
                    <p class="truncate text-xs text-slate-500">
                        {{ item.original_filename }}
                        <span v-if="item.deleted_at" class="ml-1.5 rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-600">
                            In trash
                        </span>
                    </p>
                </div>
            </div>
            <button
                type="button"
                class="rounded-md p-1.5 text-slate-500 hover:bg-violet-50 hover:text-violet-700"
                aria-label="Close edit media dialog"
                @click="emit('close')"
            >
                <X class="size-5" />
            </button>
        </div>

        <!-- Body -->
        <div class="min-h-0 flex-1 overflow-y-auto bg-[#fbfafd]">
            <div class="grid gap-0 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
                <!-- Preview + meta -->
                <aside class="space-y-4 border-b border-[#e8e4f0] bg-white p-5 lg:border-b-0 lg:border-r">
                    <div class="overflow-hidden rounded-xl border border-[#ebe7f4] bg-slate-100">
                        <MediaPreview :item="item" class="aspect-[4/3] w-full" :load-image="!item.deleted_at" />
                    </div>

                    <div class="space-y-1">
                        <p class="truncate text-sm font-bold text-slate-900">{{ item.title || item.original_filename }}</p>
                        <p class="text-xs text-slate-500">{{ specs }}</p>
                    </div>

                    <dl class="space-y-2.5 rounded-xl border border-[#ebe7f4] bg-[#f8f7fb] p-3 text-xs">
                        <div class="flex justify-between gap-3">
                            <dt class="text-slate-500">Uploaded</dt>
                            <dd class="text-right font-medium text-slate-800">{{ formatDateTime(item.created_at) }}</dd>
                        </div>
                        <div v-if="item.uploaded_by?.name" class="flex justify-between gap-3">
                            <dt class="text-slate-500">By</dt>
                            <dd class="flex items-center gap-1.5 font-medium text-slate-800">
                                <span class="flex size-5 items-center justify-center rounded-full bg-violet-100 text-[9px] font-bold text-violet-700">
                                    {{ item.uploaded_by.name.slice(0, 1) }}
                                </span>
                                {{ item.uploaded_by.name }}
                            </dd>
                        </div>
                        <div class="flex justify-between gap-3">
                            <dt class="text-slate-500">Mime</dt>
                            <dd class="max-w-[140px] truncate text-right font-medium text-slate-800">{{ item.mime_type }}</dd>
                        </div>
                        <div class="flex justify-between gap-3">
                            <dt class="text-slate-500">Visibility</dt>
                            <dd class="font-medium capitalize text-slate-800">{{ item.visibility || 'private' }}</dd>
                        </div>
                        <div v-if="item.replaced_at" class="flex justify-between gap-3">
                            <dt class="text-slate-500">Replaced</dt>
                            <dd class="text-right font-medium text-slate-800">
                                {{ formatDateTime(item.replaced_at) }}
                                <span class="text-slate-400">({{ item.replacement_count }}×)</span>
                            </dd>
                        </div>
                    </dl>

                    <div v-if="item.variants && Object.keys(item.variants).length" class="space-y-1.5">
                        <p class="text-xs font-semibold text-slate-700">Image variants</p>
                        <ul class="space-y-1 text-[11px] text-slate-500">
                            <li v-for="(variant, name) in item.variants" :key="name" class="flex justify-between gap-2">
                                <span class="capitalize">{{ name }}</span>
                                <span>{{ variant.width }}×{{ variant.height }} · {{ formatBytes(variant.size_bytes || 0) }}</span>
                            </li>
                        </ul>
                    </div>

                    <div class="space-y-2">
                        <h3 class="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                            <Link2 class="size-3.5 text-violet-600" />
                            Usage
                        </h3>
                        <p v-if="usageLoading" class="text-xs text-slate-500">Checking references…</p>
                        <p v-else-if="usages.length === 0" class="text-xs text-slate-500">No detected references.</p>
                        <ul v-else class="space-y-1.5">
                            <li
                                v-for="(entry, index) in usages"
                                :key="`${entry.type}-${entry.resource_id}-${index}`"
                                class="rounded-lg border border-[#ebe7f4] bg-white px-2.5 py-2 text-xs"
                            >
                                <Link
                                    v-if="usageHref(entry)"
                                    :href="usageHref(entry)!"
                                    class="inline-flex items-center gap-1 font-medium text-violet-700 hover:underline"
                                >
                                    {{ entry.label }}
                                    <ExternalLink class="size-3 opacity-60" />
                                </Link>
                                <span v-else class="font-medium text-slate-700">{{ entry.label }}</span>
                                <p class="mt-0.5 truncate text-slate-500">{{ entry.resource_title || entry.resource_id || 'unknown' }}</p>
                            </li>
                        </ul>
                        <p v-for="(note, index) in usageNotes" :key="index" class="text-[11px] leading-snug text-slate-400">{{ note }}</p>
                    </div>
                </aside>

                <!-- Form -->
                <div class="space-y-5 p-5">
                    <div>
                        <h3 class="text-sm font-bold text-slate-900">Metadata</h3>
                        <p class="mt-0.5 text-xs text-slate-500">Update title, alt text, and visibility for this file.</p>
                    </div>

                    <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error }}</p>
                    <p v-if="flash" class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{{ flash }}</p>

                    <fieldset :disabled="!canUpdateMedia || saving || replacing || !!item.deleted_at" class="space-y-4">
                        <div class="grid gap-1.5">
                            <Label for="media-title" class="text-xs font-semibold text-slate-700">Title</Label>
                            <Input id="media-title" v-model="title" :class="fieldClass" />
                            <InputError :message="fieldErrors.title" />
                        </div>
                        <div class="grid gap-1.5">
                            <Label for="media-alt" class="text-xs font-semibold text-slate-700">Alt text</Label>
                            <Input id="media-alt" v-model="altText" :class="fieldClass" />
                            <InputError :message="fieldErrors.alt_text" />
                        </div>
                        <div class="grid gap-1.5">
                            <Label for="media-caption" class="text-xs font-semibold text-slate-700">Caption</Label>
                            <Input id="media-caption" v-model="caption" :class="fieldClass" />
                            <InputError :message="fieldErrors.caption" />
                        </div>
                        <div class="grid gap-1.5">
                            <Label for="media-description" class="text-xs font-semibold text-slate-700">Description</Label>
                            <Textarea id="media-description" v-model="description" :rows="3" :class="textareaClass" />
                            <InputError :message="fieldErrors.description" />
                        </div>
                        <div class="grid gap-1.5">
                            <Label for="media-visibility" class="text-xs font-semibold text-slate-700">Visibility</Label>
                            <div class="w-full min-w-0 [&_.relative]:flex [&_.relative]:w-full">
                                <Select
                                    id="media-visibility"
                                    v-model="visibility"
                                    :options="visibilityOptions"
                                    aria-label="Visibility"
                                    class="h-9 min-w-0 rounded-lg border-[#e0dce9] bg-[#f8f7fb]"
                                    @change="(value) => (visibility = value === 'public' ? 'public' : 'private')"
                                />
                            </div>
                        </div>
                    </fieldset>

                    <div v-if="canUpdateMedia && !item.deleted_at" class="rounded-xl border border-dashed border-[#d9d3e8] bg-white p-3.5">
                        <input ref="replaceInput" type="file" class="hidden" @change="onReplace" />
                        <div class="flex flex-wrap items-center justify-between gap-3">
                            <div class="min-w-0">
                                <p class="text-xs font-semibold text-slate-800">Replace file</p>
                                <p class="mt-0.5 text-[11px] text-slate-500">Keeps the same media ID. Previous file is removed only after success.</p>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                class="h-8 gap-1.5 rounded-lg border-[#d9d5e7] text-violet-700 hover:bg-violet-50"
                                :disabled="saving || replacing"
                                @click="replaceInput?.click()"
                            >
                                <RefreshCw class="size-3.5" />
                                {{ replacing ? 'Replacing…' : 'Choose file' }}
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Footer -->
        <div class="flex shrink-0 flex-wrap items-center gap-2 border-t border-[#e8e4f0] bg-white px-5 py-3.5">
            <template v-if="item.deleted_at && canRestoreMedia">
                <Button type="button" variant="secondary" size="sm" class="h-9 rounded-lg" :disabled="saving" @click="onRestore">
                    Restore
                </Button>
            </template>
            <template v-else-if="!item.deleted_at && canDeleteMedia">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    class="h-9 gap-1.5 rounded-lg border-red-200 text-red-600 hover:bg-red-50"
                    :disabled="saving || replacing"
                    @click="onDelete"
                >
                    <Trash2 class="size-3.5" />
                    Delete
                </Button>
            </template>

            <div class="ml-auto flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" class="h-9 rounded-lg border-[#d9d5e7]" @click="emit('close')">
                    Cancel
                </Button>
                <Button
                    v-if="canUpdateMedia && !item.deleted_at"
                    type="button"
                    size="sm"
                    class="h-9 rounded-lg bg-violet-600 px-4 font-semibold text-white hover:bg-violet-700"
                    :disabled="saving || replacing || !dirty"
                    @click="save"
                >
                    {{ saving ? 'Saving…' : 'Save changes' }}
                </Button>
            </div>
        </div>

        <ConfirmDialog
            v-model:open="confirmOpen"
            :title="confirmTitle"
            :description="confirmDescription"
            :confirm-label="confirmLabel"
            :variant="confirmKind === 'delete' ? 'destructive' : 'default'"
            :loading="saving || replacing"
            @confirm="runConfirmedAction"
            @cancel="pendingReplaceFile = null"
        />
    </div>
</template>
