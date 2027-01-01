<script setup lang="ts">
/**
 * Base skeleton block with optional shimmer animation.
 * Default styling matches the Posts/Pages admin surfaces.
 */
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

const props = withDefaults(
    defineProps<{
        class?: HTMLAttributes['class'];
        shimmer?: boolean;
    }>(),
    {
        shimmer: true,
    },
);
</script>

<template>
    <div
        :class="
            cn(
                'relative overflow-hidden rounded-md bg-[#ebe7f3]',
                !shimmer && 'animate-pulse',
                props.class,
            )
        "
        aria-hidden="true"
    >
        <span
            v-if="shimmer"
            class="skeleton-shimmer pointer-events-none absolute inset-0 -translate-x-full"
        />
    </div>
</template>

<style scoped>
.skeleton-shimmer {
    background: linear-gradient(
        90deg,
        transparent 0%,
        rgba(255, 255, 255, 0.55) 45%,
        transparent 90%
    );
    animation: skeleton-shimmer 1.35s ease-in-out infinite;
}

@keyframes skeleton-shimmer {
    100% {
        transform: translateX(100%);
    }
}
</style>
