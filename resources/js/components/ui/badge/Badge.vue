<script setup lang="ts">
/**
 * Compact label/pill for taxonomy chips, counts, and inline metadata.
 */
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';
import { badgeVariants, type BadgeVariants } from '.';

const props = defineProps<{
    variant?: BadgeVariants['variant'];
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <span :class="cn(badgeVariants({ variant }), props.class)">
        <slot />
    </span>
</template>
