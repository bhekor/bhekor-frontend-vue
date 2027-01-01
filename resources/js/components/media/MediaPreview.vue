<script setup lang="ts">
import { mediaFileUrl } from '@/lib/media-api';
import type { MediaItem } from '@/types/media';
import { File, FileAudio, FileText, Film, Image as ImageIcon } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

const props = withDefaults(
    defineProps<{
        item: Pick<MediaItem, 'id' | 'mime_type' | 'category' | 'title' | 'alt_text' | 'original_filename'>;
        class?: string;
        /** When false, show type icon only (e.g. while browsing deleted-only lists without file). */
        loadImage?: boolean;
    }>(),
    {
        loadImage: true,
    },
);

const failed = ref(false);
const isImage = computed(() => props.item.category === 'image' || props.item.mime_type.startsWith('image/'));
const src = computed(() => (props.loadImage && isImage.value && !failed.value ? mediaFileUrl(props.item.id) : null));

watch(
    () => props.item.id,
    () => {
        failed.value = false;
    },
);

const icon = computed(() => {
    switch (props.item.category) {
        case 'image':
            return ImageIcon;
        case 'video':
            return Film;
        case 'audio':
            return FileAudio;
        case 'document':
            return FileText;
        default:
            return File;
    }
});
</script>

<template>
    <div :class="['flex items-center justify-center overflow-hidden bg-muted/40', props.class]">
        <img
            v-if="src"
            :src="src"
            :alt="item.alt_text || item.title || item.original_filename"
            class="h-full w-full object-cover"
            loading="lazy"
            @error="failed = true"
        />
        <component :is="icon" v-else class="size-10 text-muted-foreground" />
    </div>
</template>
