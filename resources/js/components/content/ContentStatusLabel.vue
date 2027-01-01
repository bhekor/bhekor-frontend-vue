<script setup lang="ts">
import { cn } from '@/lib/utils';
import type { ContentStatus } from '@/types/content';
import { computed } from 'vue';

const props = defineProps<{
    status: ContentStatus | string;
}>();

const label = computed(() => {
    switch (props.status) {
        case 'draft':
            return 'Draft';
        case 'pending_review':
            return 'Pending review';
        case 'scheduled':
            return 'Scheduled';
        case 'published':
            return 'Published';
        case 'archived':
            return 'Archived';
        case 'unpublished':
            return 'Unpublished';
        default:
            return props.status;
    }
});

const toneClass = computed(() => {
    switch (props.status) {
        case 'published':
            return 'text-emerald-700 dark:text-emerald-400';
        case 'scheduled':
            return 'text-amber-700 dark:text-amber-400';
        case 'pending_review':
            return 'text-sky-700 dark:text-sky-400';
        case 'archived':
            return 'text-rose-700 dark:text-rose-400';
        case 'unpublished':
            return 'text-rose-700 dark:text-rose-400';
        default:
            return 'text-muted-foreground';
    }
});
</script>

<template>
    <span :class="cn('text-sm font-medium capitalize', toneClass)">{{ label }}</span>
</template>
