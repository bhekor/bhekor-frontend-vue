<script setup lang="ts">
import type { SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/vue3';
import { computed } from 'vue';

const page = usePage<SharedData>();
const faviconUrl = computed(() => page.props.cms?.favicon_url || '');
</script>

<template>
    <Head>
        <link v-if="faviconUrl" head-key="site-favicon" rel="icon" :href="faviconUrl" />
    </Head>
    <div class="h-svh overflow-hidden bg-[#F3F0FA]">
        <slot />
    </div>
</template>
