<script setup lang="ts">
import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { computed, ref } from 'vue';

const page = usePage<SharedData>();
const failedUrl = ref<string>();
const source = computed(() => {
    const icon = page.props.cms?.favicon_url;
    return icon && icon !== failedUrl.value ? icon : '/branble-icon.svg';
});
</script>

<template>
    <img :src="source" alt="" class="block max-h-full max-w-full shrink-0 object-contain" @error="failedUrl = source" />
</template>
