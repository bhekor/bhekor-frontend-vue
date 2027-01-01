<script setup lang="ts">
import BrandIcon from '@/components/BrandIcon.vue';
import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { computed } from 'vue';

interface Props {
    class?: string;
    compact?: boolean;
}

defineProps<Props>();

const page = usePage<SharedData>();
const siteName = computed(() => page.props.cms?.site_name?.trim() || 'Branble CMS');
</script>

<template>
    <div class="flex min-w-0 items-center gap-2.5">
        <BrandIcon class="size-10 rounded-[10px] group-data-[collapsible=icon]:size-8" />
        <div v-if="!compact" class="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:sr-only">
            <span class="truncate text-[17px] font-bold tracking-tight text-white">{{ siteName }}</span>
        </div>
    </div>
</template>
