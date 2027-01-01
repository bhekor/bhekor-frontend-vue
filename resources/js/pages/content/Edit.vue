<script setup lang="ts">
import PostEditor from '@/components/content/PostEditor.vue';
import PostWorkspace from '@/components/content/PostWorkspace.vue';
import { usePage } from '@inertiajs/vue3';
import { computed } from 'vue';

defineProps<{ contentId: string }>();

const page = usePage();
/** True fullscreen PostEditor is opt-in via `?editor=1`; default is the AppLayout workspace with the embedded editor. */
const editorMode = computed(() => new URLSearchParams(page.url.split('?')[1] ?? '').get('editor') === '1');
</script>

<template>
    <PostEditor v-if="editorMode" mode="edit" variant="fullscreen" :content-id="contentId" />
    <PostWorkspace v-else mode="edit" :content-id="contentId" />
</template>
