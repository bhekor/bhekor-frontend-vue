<script setup lang="ts">
import MediaPreview from '@/components/media/MediaPreview.vue';
import { formatDateTime } from '@/lib/datetime';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MediaItem } from '@/types/media';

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
</script>

<template>
    <div class="overflow-hidden rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
        <table class="w-full min-w-[640px] text-left text-sm">
            <thead class="border-b bg-muted/40 text-muted-foreground">
                <tr>
                    <th class="px-3 py-2 font-medium">Preview</th>
                    <th class="px-3 py-2 font-medium">Name</th>
                    <th class="px-3 py-2 font-medium">Type</th>
                    <th class="px-3 py-2 font-medium">Size</th>
                    <th class="px-3 py-2 font-medium">Uploaded</th>
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="item in items"
                    :key="item.id"
                    :class="
                        cn(
                            'cursor-pointer border-b last:border-0 hover:bg-violet-50/60',
                            selectedId === item.id || isChecked(item, selectedIds) ? 'bg-violet-50' : '',
                        )
                    "
                    @click="selectable ? emit('toggle', item) : emit('select', item)"
                >
                    <td class="px-3 py-2">
                        <MediaPreview :item="item" class="size-12 rounded-md" :load-image="!item.deleted_at" />
                    </td>
                    <td class="px-3 py-2">
                        <p class="font-medium">{{ item.title || item.original_filename }}</p>
                        <p class="text-xs text-muted-foreground">{{ item.original_filename }}</p>
                    </td>
                    <td class="px-3 py-2 uppercase">{{ item.extension }}</td>
                    <td class="whitespace-nowrap px-3 py-2">{{ formatBytes(item.size_bytes) }}</td>
                    <td class="whitespace-nowrap px-3 py-2">{{ formatDateTime(item.created_at) }}</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>
