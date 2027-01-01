<script setup lang="ts">
/**
 * Horizontal filter toolbar shell for list screens.
 * Slot content typically includes search, Select filters, and view toggles.
 */
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <section :class="cn('flex flex-wrap items-center gap-3', props.class)">
        <slot />
        <div v-if="$slots.actions" class="ml-auto flex items-center gap-2">
            <slot name="actions" />
        </div>
        <div v-if="$slots.panel" class="basis-full">
            <slot name="panel" />
        </div>
    </section>
</template>
