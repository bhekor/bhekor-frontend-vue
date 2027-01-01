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
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { formatDateTime } from '@/lib/datetime';
import { formatBytes } from '@/lib/format';
import { deleteMedia, replaceMedia, restoreMedia, updateMedia } from '@/lib/media-api';
import type { MediaItem, MediaVisibility } from '@/types/media';
import { Pencil, RefreshCw, Trash2 } from 'lucide-vue-next';
import { computed, nextTick, ref, watch } from 'vue';

const props = defineProps<{
    item: MediaItem | null;
}>();

const emit = defineEmits<{
    updated: [item: MediaItem];
    deleted: [id: string];
    restored: [item: MediaItem];
}>();

const { canUpdateMedia, canDeleteMedia, canRestoreMedia } = useCmsPermissions();

const altText = ref('');
const title = ref('');
const caption = ref('');
const description = ref('');
const visibility = ref<MediaVisibility>('private');
const visibilityOptions: SelectOption[] = [
    { value: 'private', label: 'Private' },
    { value: 'public', label: 'Public' },
];
const saving = ref(false);
const replacing = ref(false);
const error = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const flash = ref<string | null>(null);
const replaceInput = ref<HTMLInputElement | null>(null);
const confirmOpen = ref(false);
const confirmKind = ref<'delete' | 'replace'>('delete');
const pendingReplaceFile = ref<File | null>(null);

const dirty = computed(() => {
    if (!props.item) {
        return false;
    }
    return (
        (altText.value || '') !== (props.item.alt_text || '') ||
        (title.value || '') !== (props.item.title || '') ||
        (caption.value || '') !== (props.item.caption || '') ||
        (description.value || '') !== (props.item.description || '') ||
        visibility.value !== ((props.item.visibility as MediaVisibility) || 'private')
    );
});

const specs = computed(() => {
    if (!props.item) {
        return '';
    }
    const parts = [props.item.extension.toUpperCase(), formatBytes(props.item.size_bytes)];
    if (props.item.width && props.item.height) {
        parts.push(`${props.item.width} × ${props.item.height}`);
    }
    return parts.join(' • ');
});

const confirmTitle = computed(() => (confirmKind.value === 'replace' ? 'Replace this file?' : 'Delete media?'));
const confirmDescription = computed(() => {
    if (confirmKind.value === 'replace') {
        return 'Replace this file while keeping the same media ID and references? The previous file is removed only after a successful replace.';
    }
    const name = props.item?.title || props.item?.original_filename || 'this media';
    return `Delete “${name}”? This soft-deletes the media. You can restore it later from Trash.`;
});
const confirmLabel = computed(() => (confirmKind.value === 'replace' ? 'Replace' : 'Delete'));

watch(
    () => props.item,
    (item) => {
        altText.value = item?.alt_text ?? '';
        title.value = item?.title ?? '';
        caption.value = item?.caption ?? '';
        description.value = item?.description ?? '';
        visibility.value = (item?.visibility as MediaVisibility) || 'private';
        error.value = null;
        fieldErrors.value = {};
        flash.value = null;
    },
    { immediate: true },
);

async function focusEdit() {
    await nextTick();
    document.getElementById('picker-alt')?.focus();
}

async function save() {
    if (!props.item || !canUpdateMedia.value || props.item.deleted_at) {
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
    if (!props.item || !canUpdateMedia.value || props.item.deleted_at) {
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
    if (!props.item || !canDeleteMedia.value || props.item.deleted_at) {
        return;
    }
    pendingReplaceFile.value = null;
    confirmKind.value = 'delete';
    confirmOpen.value = true;
}

async function onRestore() {
    if (!props.item || !canRestoreMedia.value || !props.item.deleted_at) {
        return;
    }
    saving.value = true;
    error.value = null;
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
            flash.value = 'File replaced.';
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
</script>

<template>
    <aside v-if="item" class="flex h-full min-h-0 flex-col overflow-hidden bg-white">
        <div class="border-b border-[#e8e4f0] px-4 py-3">
            <h3 class="text-sm font-bold text-slate-900">Attachment Details</h3>
        </div>

        <div class="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <MediaPreview :item="item" class="aspect-video w-full rounded-xl" :load-image="!item.deleted_at" />

            <div class="space-y-1">
                <p class="truncate text-sm font-semibold text-slate-900">{{ item.original_filename }}</p>
                <p class="text-xs text-slate-500">{{ specs }}</p>
                <p v-if="item.created_at" class="text-xs text-slate-500">Uploaded on {{ formatDateTime(item.created_at) }}</p>
            </div>

            <div class="flex flex-wrap gap-2">
                <template v-if="!item.deleted_at">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        class="h-8 gap-1.5 rounded-lg border-[#d9d5e7] text-violet-700"
                        :disabled="!canUpdateMedia || saving || replacing"
                        @click="dirty ? save() : focusEdit()"
                    >
                        <Pencil class="size-3.5" />
                        {{ dirty ? (saving ? 'Saving…' : 'Save') : 'Edit' }}
                    </Button>
                    <Button
                        v-if="canUpdateMedia"
                        type="button"
                        variant="outline"
                        size="sm"
                        class="h-8 gap-1.5 rounded-lg border-[#d9d5e7]"
                        :disabled="saving || replacing"
                        @click="replaceInput?.click()"
                    >
                        <RefreshCw class="size-3.5" />
                        {{ replacing ? 'Replacing…' : 'Replace' }}
                    </Button>
                    <Button
                        v-if="canDeleteMedia"
                        type="button"
                        variant="outline"
                        size="sm"
                        class="h-8 gap-1.5 rounded-lg border-red-200 text-red-600 hover:bg-red-50"
                        :disabled="saving || replacing"
                        @click="onDelete"
                    >
                        <Trash2 class="size-3.5" />
                        Delete
                    </Button>
                </template>
                <Button
                    v-else-if="canRestoreMedia"
                    type="button"
                    variant="secondary"
                    size="sm"
                    class="h-8"
                    :disabled="saving"
                    @click="onRestore"
                >
                    Restore
                </Button>
            </div>

            <input ref="replaceInput" type="file" class="hidden" @change="onReplace" />

            <p v-if="error" class="text-sm text-destructive" role="alert">{{ error }}</p>
            <p v-if="flash" class="text-sm text-emerald-600">{{ flash }}</p>

            <fieldset :disabled="!canUpdateMedia || saving || replacing || !!item.deleted_at" class="space-y-3">
                <div class="grid gap-1.5">
                    <Label for="picker-alt" class="text-xs font-semibold text-slate-700">Alt Text</Label>
                    <Input
                        id="picker-alt"
                        v-model="altText"
                        class="h-9 rounded-lg border-[#e0dce9] bg-[#f8f7fb] focus-visible:ring-violet-200"
                        @keydown.enter.prevent="save"
                    />
                    <InputError :message="fieldErrors.alt_text" />
                </div>
                <div class="grid gap-1.5">
                    <Label for="picker-title" class="text-xs font-semibold text-slate-700">Title</Label>
                    <Input
                        id="picker-title"
                        v-model="title"
                        class="h-9 rounded-lg border-[#e0dce9] bg-[#f8f7fb] focus-visible:ring-violet-200"
                        @keydown.enter.prevent="save"
                    />
                    <InputError :message="fieldErrors.title" />
                </div>
                <div class="grid gap-1.5">
                    <Label for="picker-caption" class="text-xs font-semibold text-slate-700">Caption</Label>
                    <Input
                        id="picker-caption"
                        v-model="caption"
                        class="h-9 rounded-lg border-[#e0dce9] bg-[#f8f7fb] focus-visible:ring-violet-200"
                        @keydown.enter.prevent="save"
                    />
                    <InputError :message="fieldErrors.caption" />
                </div>
                <div class="grid gap-1.5">
                    <Label for="picker-description" class="text-xs font-semibold text-slate-700">Description</Label>
                    <Textarea
                        id="picker-description"
                        v-model="description"
                        :rows="3"
                        class="rounded-lg border-[#e0dce9] bg-[#f8f7fb] focus-visible:ring-violet-200"
                    />
                    <InputError :message="fieldErrors.description" />
                </div>
                <div class="grid gap-1.5">
                    <Label for="picker-visibility" class="text-xs font-semibold text-slate-700">Visibility</Label>
                    <Select
                        id="picker-visibility"
                        :model-value="visibility"
                        :options="visibilityOptions"
                        aria-label="Visibility"
                        class="w-full min-w-0"
                        @update:model-value="visibility = $event === 'public' ? 'public' : 'private'"
                        @change="visibility = $event === 'public' ? 'public' : 'private'"
                    />
                    <p v-if="visibility === 'private'" class="text-[11px] text-amber-700">
                        Private files are hidden on the public website until set to Public and saved.
                    </p>
                    <InputError :message="fieldErrors.visibility" />
                </div>
            </fieldset>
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
    </aside>

    <aside v-else class="flex h-full min-h-[160px] items-center justify-center bg-white px-6 text-center">
        <p class="text-sm text-slate-500">Select a file to view attachment details.</p>
    </aside>
</template>
