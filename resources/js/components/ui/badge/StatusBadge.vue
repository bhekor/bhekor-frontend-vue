<script setup lang="ts">
/**
 * Editorial status indicator with colored dot, aligned to Posts list styling.
 */
import { cn } from '@/lib/utils';
import { computed, type HTMLAttributes } from 'vue';
import Badge from './Badge.vue';

const props = defineProps<{
    status: string;
    label?: string;
    class?: HTMLAttributes['class'];
}>();

const normalized = computed(() => props.status.toLowerCase());

const displayLabel = computed(() => {
    if (props.label) {
        return props.label;
    }
    if (normalized.value === 'published') return 'Published';
    if (normalized.value === 'scheduled') return 'Scheduled';
    if (normalized.value === 'pending_review') return 'Pending review';
    if (normalized.value === 'archived') return 'Archived';
    if (normalized.value === 'trash' || normalized.value === 'deleted') return 'Trash';
    return 'Draft';
});

const variant = computed(() => {
    if (normalized.value === 'published') return 'success' as const;
    if (normalized.value === 'scheduled') return 'warning' as const;
    return 'neutral' as const;
});

const dotClass = computed(() => {
    if (normalized.value === 'published') return 'bg-[#20a64a]';
    if (normalized.value === 'scheduled') return 'bg-[#e7a20c]';
    return 'bg-[#89879c]';
});
</script>

<template>
    <Badge :variant="variant" :class="cn('whitespace-nowrap', props.class)">
        <span class="size-2 shrink-0 rounded-full" :class="dotClass" aria-hidden="true" />
        {{ displayLabel }}
    </Badge>
</template>
