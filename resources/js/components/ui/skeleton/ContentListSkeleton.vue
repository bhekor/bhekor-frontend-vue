<script setup lang="ts">
/**
 * Table/grid shimmer placeholder for Posts and Pages list screens.
 * Mirrors the locked list/grid chrome without inventing a new layout.
 */
import Skeleton from '@/components/ui/skeleton/Skeleton.vue';
import { computed } from 'vue';

const props = withDefaults(
    defineProps<{
        view?: 'list' | 'grid';
        variant?: 'posts' | 'pages';
        rows?: number;
    }>(),
    {
        view: 'list',
        variant: 'posts',
        rows: 6,
    },
);

const rowIndexes = computed(() => Array.from({ length: Math.max(1, props.rows) }, (_, index) => index));
</script>

<template>
    <section
        v-if="view === 'list'"
        class="overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white"
        role="status"
        aria-live="polite"
        aria-label="Loading content"
    >
        <div class="overflow-x-auto">
            <table class="w-full min-w-[1050px] table-fixed text-left text-[13px]">
                <colgroup v-if="variant === 'posts'">
                    <col class="w-12" />
                    <col class="w-[34%]" />
                    <col class="w-[10%]" />
                    <col class="w-[15%]" />
                    <col class="w-[12%]" />
                    <col class="w-[11%]" />
                    <col class="w-[12%]" />
                    <col class="w-14" />
                </colgroup>
                <colgroup v-else>
                    <col class="w-12" />
                    <col class="w-[38%]" />
                    <col class="w-[15%]" />
                    <col class="w-[13%]" />
                    <col class="w-[22%]" />
                    <col class="w-[12%]" />
                </colgroup>
                <thead class="h-[44px] border-b border-[#e8e5ef]/70 bg-[#fcfbfe]">
                    <tr>
                        <th class="px-4"><Skeleton class="size-[18px] rounded-[6px]" /></th>
                        <th class="px-3"><Skeleton class="h-3.5 w-16" /></th>
                        <th class="px-3"><Skeleton class="h-3.5 w-20" /></th>
                        <th class="px-3"><Skeleton class="h-3.5 w-14" /></th>
                        <th class="px-3"><Skeleton class="h-3.5 w-16" /></th>
                        <th v-if="variant === 'posts'" class="px-3"><Skeleton class="h-3.5 w-14" /></th>
                        <th v-if="variant === 'posts'" class="px-3"><Skeleton class="h-3.5 w-12" /></th>
                        <th class="px-3"><Skeleton class="mx-auto h-3.5 w-12" /></th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="index in rowIndexes"
                        :key="index"
                        class="border-b border-[#ebe9f1]/75 last:border-0"
                        :class="variant === 'posts' ? 'h-[68px]' : 'h-[62px]'"
                    >
                        <td class="px-4"><Skeleton class="size-[18px] rounded-[6px]" /></td>
                        <td class="px-3">
                            <div class="flex min-w-0 items-center gap-3">
                                <Skeleton
                                    class="shrink-0 rounded-[8px]"
                                    :class="variant === 'posts' ? 'h-[48px] w-[78px]' : 'h-[48px] w-[88px]'"
                                />
                                <div class="min-w-0 flex-1 space-y-2">
                                    <Skeleton class="h-4 w-[70%]" />
                                    <Skeleton class="h-3 w-[45%]" />
                                </div>
                            </div>
                        </td>
                        <td class="px-3"><Skeleton class="h-7 w-[88px] rounded-[8px]" /></td>
                        <td class="px-3"><Skeleton class="h-7 w-[72px] rounded-full" /></td>
                        <td class="px-3">
                            <div class="flex items-center gap-2.5">
                                <Skeleton class="size-8 shrink-0 rounded-full" />
                                <div class="min-w-0 flex-1 space-y-1.5">
                                    <Skeleton class="h-3 w-[70%]" />
                                    <Skeleton class="h-3 w-[50%]" />
                                </div>
                            </div>
                        </td>
                        <template v-if="variant === 'posts'">
                            <td class="px-3"><Skeleton class="h-7 w-[86px] rounded-full" /></td>
                            <td class="px-3"><Skeleton class="h-8 w-[72px]" /></td>
                            <td class="px-3"><Skeleton class="ml-auto size-8 rounded-md" /></td>
                        </template>
                        <td v-else class="px-2">
                            <div class="flex items-center justify-center gap-1">
                                <Skeleton class="size-8 rounded-md" />
                                <Skeleton class="size-8 rounded-md" />
                                <Skeleton class="size-8 rounded-md" />
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </section>

    <section
        v-else
        class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        role="status"
        aria-live="polite"
        aria-label="Loading content"
    >
        <article
            v-for="index in rowIndexes"
            :key="index"
            class="overflow-hidden rounded-[13px] border border-[#e2dfeb]/70 bg-white"
        >
            <Skeleton class="h-36 w-full rounded-none" />
            <div class="space-y-3 p-4">
                <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0 flex-1 space-y-2">
                        <Skeleton class="h-4 w-[80%]" />
                        <Skeleton class="h-3 w-[55%]" />
                    </div>
                    <Skeleton class="size-4 shrink-0 rounded-[5px]" />
                </div>
                <div class="flex items-center justify-between">
                    <Skeleton class="h-6 w-20 rounded-md" />
                    <Skeleton class="h-3 w-14" />
                </div>
            </div>
        </article>
    </section>
</template>
