<script setup lang="ts">
/**
 * Empty-list placeholder for admin tables and grids.
 */
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

const props = defineProps<{
    title?: string;
    description?: string;
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div
        :class="
            cn(
                'flex flex-col items-center justify-center rounded-[13px] border border-dashed border-[#e2dfeb] bg-white px-6 py-14 text-center',
                props.class,
            )
        "
    >
        <div v-if="$slots.icon" class="mb-4 text-violet-600">
            <slot name="icon" />
        </div>
        <h2 class="text-base font-semibold text-[#171626]">{{ title ?? 'Nothing here yet' }}</h2>
        <p class="mt-1 max-w-md text-sm text-slate-600">
            <slot>{{ description ?? 'Create an item to get started.' }}</slot>
        </p>
        <div v-if="$slots.action" class="mt-5">
            <slot name="action" />
        </div>
    </div>
</template>
