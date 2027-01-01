<script setup lang="ts">
import { Skeleton } from '@/components/ui/skeleton';
import { computed } from 'vue';

const props = defineProps<{ count?: number; layout?: 'overview' | 'form' | 'general' | 'seo' | 'reading' }>();

// Each inner array describes one column, with a row count per card.
const columns = computed(() => {
    switch (props.layout) {
        case 'overview':
            return [[6, 7]];
        case 'form':
            return [[5]];
        case 'general':
            return [
                [4, 5],
                [4, 4],
            ];
        case 'seo':
            return [
                [3, 3, 2],
                [3, 3, 2],
            ];
        case 'reading':
            return [
                [5, 5],
                [3, 3, 1],
            ];
        default:
            return [
                [4, 4],
                [4, 4],
            ];
    }
});
</script>

<template>
    <div
        role="status"
        class="settings-loading grid min-w-0 content-start gap-4"
        :class="{
            'xl:grid-cols-[minmax(0,2.25fr)_minmax(360px,1fr)]': layout === 'overview',
            'xl:grid-cols-[minmax(0,1.62fr)_minmax(360px,1fr)]': layout === 'general',
            'xl:grid-cols-2': !layout || layout === 'reading' || layout === 'seo',
        }"
    >
        <span class="sr-only">Loading settings…</span>
        <div v-if="layout === 'overview'">
            <div class="mb-5 flex items-center gap-4">
                <Skeleton class="size-11 rounded-xl" />
                <div class="flex-1 space-y-2"><Skeleton class="h-6 w-28" /><Skeleton class="h-4 w-3/4" /></div>
            </div>
            <div class="grid gap-3.5 sm:grid-cols-2">
                <div v-for="item in count" :key="item" class="settings-surface flex min-h-[84px] items-center gap-3 rounded-xl bg-white p-3">
                    <Skeleton class="size-[50px] rounded-xl" />
                    <div class="flex-1 space-y-2"><Skeleton class="h-4 w-1/2" /><Skeleton class="h-3 w-5/6" /></div>
                </div>
            </div>
        </div>
        <div v-for="(cards, column) in columns" :key="column" class="grid content-start gap-3.5">
            <div v-for="(rows, idx) in cards" :key="idx" class="settings-surface rounded-[14px] bg-white p-4">
                <div class="mb-4 flex items-center gap-3">
                    <Skeleton class="size-10 rounded-[10px]" />
                    <div class="flex-1 space-y-2"><Skeleton class="h-4 w-2/5" /><Skeleton class="h-3 w-3/4" /></div>
                </div>
                <div class="space-y-2">
                    <div v-for="row in rows" :key="row" class="grid grid-cols-[1fr_1.8fr] items-center gap-3">
                        <Skeleton class="h-3" :class="row % 2 ? 'w-3/4' : 'w-1/2'" />
                        <Skeleton class="rounded-[9px]" :class="layout === 'overview' ? 'h-6 w-4/5' : 'h-[37px]'" />
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
<style scoped>
@media (prefers-reduced-motion: reduce) {
    .settings-loading :deep(.skeleton-shimmer) {
        animation: none;
    }
}
</style>
