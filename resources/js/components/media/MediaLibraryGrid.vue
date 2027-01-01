<script setup lang="ts">
import MediaPreview from '@/components/media/MediaPreview.vue';
import { cn } from '@/lib/utils';
import type { MediaItem } from '@/types/media';
import { Check, FileText, Film, Image as ImageIcon, Play } from 'lucide-vue-next';

defineProps<{
    items: MediaItem[];
    selectedId?: string | null;
    selectable?: boolean;
    selectedIds?: string[];
}>();

const emit = defineEmits<{
    select: [item: MediaItem];
    toggle: [item: MediaItem];
}>();

function isChecked(item: MediaItem, selectedIds?: string[]) {
    return selectedIds?.includes(item.id) ?? false;
}

function typeIcon(item: MediaItem) {
    if (item.category === 'video') {
        return Film;
    }
    if (item.category === 'document') {
        return FileText;
    }
    if (item.category === 'image') {
        return ImageIcon;
    }
    return Film;
}
</script>

<template>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
        <button
            v-for="item in items"
            :key="item.id"
            type="button"
            :aria-label="item.title || item.original_filename"
            :class="
                cn(
                    'group relative aspect-square overflow-hidden rounded-xl border bg-white transition',
                    isChecked(item, selectedIds)
                        ? 'border-violet-600 ring-2 ring-violet-200'
                        : selectedId === item.id
                          ? 'border-violet-300 ring-1 ring-violet-100'
                          : 'border-[#e5e1ed] hover:border-violet-300',
                )
            "
            @click="selectable ? emit('toggle', item) : emit('select', item)"
        >
            <MediaPreview :item="item" class="h-full w-full" :load-image="!item.deleted_at" />
            <div
                v-if="item.category === 'video'"
                class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25"
            >
                <span class="flex size-10 items-center justify-center rounded-full bg-white/90 text-violet-700 shadow">
                    <Play class="size-4 fill-current" />
                </span>
            </div>
            <span
                :class="
                    cn(
                        'absolute right-2 top-2 flex size-6 items-center justify-center rounded-full border shadow-sm transition',
                        isChecked(item, selectedIds)
                            ? 'border-violet-600 bg-violet-600 text-white'
                            : 'border-slate-200 bg-white/95 text-transparent group-hover:border-violet-300',
                    )
                "
                aria-hidden="true"
            >
                <Check class="size-3.5 stroke-[3]" />
            </span>
            <span
                class="absolute bottom-2 left-2 inline-flex items-center justify-center rounded-md bg-black/55 p-1 text-white"
            >
                <component :is="typeIcon(item)" class="size-3.5" />
            </span>
        </button>
    </div>
</template>
