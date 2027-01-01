<script setup lang="ts">
import MediaPicker from '@/components/media/MediaPicker.vue';
import { mediaFileUrl } from '@/lib/media-api';
import type { BuilderViewport } from '@/types/builder-document';
import type { ContentMediaAssociation } from '@/types/media';
import { ImagePlus, Link2 } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

const props = defineProps<{ value: unknown; inherited: boolean; viewport: BuilderViewport; disabled?: boolean }>();
const emit = defineEmits<{ change: [image: string | { media_id: string }]; clear: [] }>();
const open = ref(false);
const error = ref('');
const draft = ref('');
const id = computed(() => {
    const image = props.value;
    return image && typeof image === 'object' && 'media_id' in image && typeof image.media_id === 'string' ? image.media_id : '';
});
const selected = computed<ContentMediaAssociation[]>(() => (id.value ? [{ id: id.value, role: 'attachment', sort_order: 0 }] : []));
const url = computed(() =>
    typeof props.value === 'string' && props.value !== 'none' ? props.value.replace(/^url\(\s*(['"]?)(.*?)\1\s*\)$/i, '$2') : '',
);
const preview = computed(() => (id.value ? mediaFileUrl(id.value) : valid(url.value) ? url.value : ''));
watch(
    () => props.value,
    () => {
        draft.value = url.value;
        error.value = '';
    },
    { immediate: true },
);

function valid(value: string) {
    return /^(?:https?:\/\/|\/(?!\/))[^\s<>"'\\]+$/i.test(value);
}
function apply() {
    const value = draft.value.trim();
    if (!valid(value)) {
        error.value = 'Use an HTTPS, HTTP or site-relative image URL.';
        return;
    }
    error.value = '';
    emit('change', value);
}
function choose(items: ContentMediaAssociation[]) {
    const item = items[0];
    if (!item || props.disabled) return;
    if (item.mime_type && !item.mime_type.startsWith('image/')) {
        error.value = 'Please select an image file.';
        return;
    }
    emit('change', { media_id: item.id });
}
</script>

<template>
    <fieldset :disabled="disabled" class="min-w-0 space-y-2 text-xs">
        <legend class="w-full font-medium">Background image <span v-if="inherited" class="float-right text-violet-700">Inherited</span></legend>
        <button
            type="button"
            class="flex w-full flex-col items-center gap-2 overflow-hidden rounded-lg border border-dashed border-violet-300 bg-violet-50 pb-3 font-semibold text-violet-700 hover:bg-violet-100"
            @click="open = true"
        >
            <img
                v-if="preview"
                :src="preview"
                alt="Background preview"
                class="h-28 w-full object-cover"
                referrerpolicy="no-referrer"
                @error="error = 'Unable to load this image.'"
            />
            <ImagePlus v-else class="mt-4 size-5" />
            {{ preview ? 'Replace image' : 'Upload or select from library' }}
        </button>
        <p v-if="id" class="text-[11px] text-slate-500">Only public library images appear on the live site.</p>
        <div class="flex items-center gap-2 rounded-md border bg-white px-2 focus-within:border-violet-500">
            <Link2 class="size-4 shrink-0 text-slate-500" />
            <input
                v-model="draft"
                aria-label="Background image URL"
                placeholder="Paste image URL"
                class="h-8 min-w-0 flex-1 border-0 bg-transparent p-0 text-xs focus:ring-0"
                @keydown.enter.prevent="apply"
                @input="error = ''"
            />
            <button type="button" class="font-semibold text-violet-700" :disabled="!draft.trim()" @click="apply">Apply</button>
        </div>
        <p v-if="error" role="alert" class="text-red-700">{{ error }}</p>
        <div class="flex justify-between">
            <button
                v-if="value && value !== 'none'"
                type="button"
                class="text-red-600"
                @click="viewport === 'desktop' ? emit('clear') : emit('change', 'none')"
            >
                Remove image
            </button>
            <button v-if="viewport !== 'desktop' && !inherited && value" type="button" class="text-violet-700" @click="emit('clear')">
                Reset to inherited
            </button>
        </div>
        <MediaPicker v-model:open="open" initial-category="image" :multiple="false" :selected="selected" @confirm="choose" />
    </fieldset>
</template>
