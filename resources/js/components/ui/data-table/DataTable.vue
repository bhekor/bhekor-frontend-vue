<script setup lang="ts">
/**
 * Bordered table shell for admin list views.
 * Column markup stays in the default slot so callers control structure.
 */
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

const props = withDefaults(
    defineProps<{
        minWidth?: string;
        class?: HTMLAttributes['class'];
        tableClass?: HTMLAttributes['class'];
    }>(),
    {
        minWidth: '1050px',
    },
);
</script>

<template>
    <section :class="cn('overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white', props.class)">
        <div class="overflow-x-auto">
            <table :class="cn('w-full table-fixed text-left text-[13px]', props.tableClass)" :style="{ minWidth }">
                <slot />
            </table>
        </div>
    </section>
</template>
