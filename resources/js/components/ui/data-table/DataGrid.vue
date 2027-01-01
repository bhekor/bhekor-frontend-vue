<script setup lang="ts">
/**
 * Responsive card grid shell for alternate list presentations.
 */
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <section :class="cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3', props.class)">
        <slot />
    </section>
</template>
