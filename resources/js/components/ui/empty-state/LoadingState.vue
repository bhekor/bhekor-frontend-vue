<script setup lang="ts">
/**
 * Lightweight loading panel for list screens.
 */
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

const props = withDefaults(
    defineProps<{
        message?: string;
        class?: HTMLAttributes['class'];
    }>(),
    {
        message: 'Loading…',
    },
);
</script>

<template>
    <div
        role="status"
        aria-live="polite"
        :class="
            cn(
                'rounded-[13px] border border-[#e5e3ed]/65 bg-white p-8 text-center text-sm text-slate-500',
                props.class,
            )
        "
    >
        <slot>{{ message }}</slot>
    </div>
</template>
