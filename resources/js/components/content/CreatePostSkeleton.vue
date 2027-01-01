<script setup lang="ts">
import Skeleton from '@/components/ui/skeleton/Skeleton.vue';
</script>

<template>
    <div
        class="grid min-h-0 flex-1 grid-cols-1 overflow-hidden xl:grid-cols-[272px_minmax(0,1fr)_352px]"
        role="status"
        aria-live="polite"
        aria-label="Loading editor"
    >
        <aside class="order-2 flex min-h-0 flex-col border-b border-[#EDEAF3] bg-white xl:order-1 xl:border-b-0 xl:border-r">
            <div class="flex h-[52px] shrink-0 items-center gap-2 border-b border-[#EDEAF3] px-3">
                <Skeleton class="h-8 w-16 rounded-lg" />
                <Skeleton class="h-4 w-14" />
                <Skeleton class="h-4 w-12" />
                <Skeleton class="ml-auto size-7 rounded-md" />
            </div>
            <div class="min-h-0 flex-1 space-y-4 px-3 pb-16 pt-3">
                <Skeleton class="h-9 w-full rounded-[2px]" />
                <Skeleton class="h-3 w-20" />
                <div class="grid grid-cols-3 gap-1">
                    <Skeleton v-for="n in 6" :key="`used-${n}`" class="h-[88px] rounded-[2px]" />
                </div>
                <div v-for="n in 6" :key="`group-${n}`" class="flex h-9 items-center justify-between">
                    <Skeleton class="h-3.5" :class="n % 2 === 0 ? 'w-16' : 'w-20'" />
                    <Skeleton class="size-4 rounded-sm" />
                </div>
            </div>
        </aside>

        <main class="order-1 flex min-h-0 flex-col bg-white xl:order-2">
            <div class="flex h-[52px] shrink-0 items-center gap-2 border-b border-[#EDEAF3] px-3">
                <Skeleton class="size-8 rounded-lg" />
                <Skeleton class="size-7 rounded-md" />
                <Skeleton class="size-7 rounded-md" />
                <span class="mx-1 h-5 w-px bg-[#E7E3EE]" />
                <Skeleton class="size-7 rounded-md" />
                <Skeleton class="ml-auto h-8 w-24 rounded-lg" />
                <Skeleton class="size-8 rounded-md" />
            </div>
            <div class="min-h-0 flex-1 px-8 pb-24 pt-10 md:px-12">
                <div class="mx-auto w-full max-w-[1100px] space-y-6">
                    <Skeleton class="h-10 w-[42%] rounded-md" />
                    <Skeleton class="h-5 w-[28%] rounded-md" />
                    <div class="mx-auto mt-16 max-w-[500px] rounded-2xl border border-dashed border-[#E8E0F4] bg-[#FBF9FF] px-8 py-11">
                        <Skeleton class="mx-auto mb-5 size-14 rounded-[14px]" />
                        <Skeleton class="mx-auto h-4 w-56" />
                        <Skeleton class="mx-auto mt-3 h-3 w-44" />
                        <Skeleton class="mx-auto mt-6 h-10 w-32 rounded-full" />
                    </div>
                </div>
            </div>
        </main>

        <aside class="order-3 flex min-h-0 flex-col border-t border-[#EDEAF3] bg-white xl:border-l xl:border-t-0">
            <div class="flex h-[52px] shrink-0 items-center gap-3 border-b border-[#EDEAF3] px-3">
                <Skeleton class="h-4 w-10" />
                <Skeleton class="h-4 w-10" />
                <Skeleton class="ml-auto size-7 rounded-md" />
            </div>
            <div class="min-h-0 flex-1 space-y-0 pb-16">
                <div class="flex h-11 items-center justify-between px-4">
                    <Skeleton class="h-4 w-20" />
                    <Skeleton class="size-4 rounded-sm" />
                </div>
                <div class="space-y-3 px-4 pb-5">
                    <div v-for="n in 4" :key="`row-${n}`" class="flex items-center gap-3">
                        <Skeleton class="h-3 w-[72px]" />
                        <Skeleton class="h-8 flex-1 rounded-md" />
                    </div>
                    <div class="flex items-center justify-between pt-1">
                        <Skeleton class="h-3 w-24" />
                        <Skeleton class="h-[22px] w-10 rounded-full" />
                    </div>
                    <div class="flex items-center justify-between">
                        <Skeleton class="h-3 w-28" />
                        <Skeleton class="h-[22px] w-10 rounded-full" />
                    </div>
                </div>
                <div v-for="n in 3" :key="`sec-${n}`" class="flex h-11 items-center justify-between border-t border-[#EEEBF4] px-4">
                    <Skeleton class="h-4" :class="n === 3 ? 'w-28' : 'w-20'" />
                    <Skeleton class="size-4 rounded-sm" />
                </div>
                <div class="border-t border-[#EEEBF4] px-4 py-4">
                    <Skeleton class="h-[148px] w-full rounded-xl" />
                </div>
                <div v-for="n in 2" :key="`tail-${n}`" class="flex h-11 items-center justify-between border-t border-[#EEEBF4] px-4">
                    <Skeleton class="h-4 w-16" />
                    <Skeleton class="size-4 rounded-sm" />
                </div>
            </div>
        </aside>
    </div>
</template>
