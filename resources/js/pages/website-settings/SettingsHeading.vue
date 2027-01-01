<script setup lang="ts">
import { adminUrl } from '@/lib/admin-url';
import { Link } from '@inertiajs/vue3';
import { ChevronRight, Settings } from 'lucide-vue-next';
defineProps<{ title: string; description: string }>();
</script>
<template>
    <div class="mb-5 flex items-center gap-4">
        <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
            ><Settings class="size-[22px]"
        /></span>
        <div>
            <h1 class="flex flex-wrap items-center gap-2 text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">
                <Link :href="adminUrl('/website-settings')" class="hover:text-violet-700">Settings</Link
                ><ChevronRight class="size-4 text-[#16152b]" />{{ title }}
            </h1>
            <p class="mt-1 text-[15px] text-[#25243e]">{{ description }}</p>
        </div>
    </div>
</template>
