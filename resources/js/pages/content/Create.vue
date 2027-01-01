<script setup lang="ts">
import PostEditor from '@/components/content/PostEditor.vue';
import PostWorkspace from '@/components/content/PostWorkspace.vue';
import { usePage } from '@inertiajs/vue3';
import { computed } from 'vue';

defineProps<{ initialType?: string | null }>();

const page = usePage();
/** True fullscreen PostEditor is opt-in via `?editor=1`; default is the AppLayout workspace. */
const editorMode = computed(() => new URLSearchParams(page.url.split('?')[1] ?? '').get('editor') === '1');
</script>

<template>
    <PostEditor v-if="editorMode" mode="create" variant="fullscreen" :initial-type="initialType" />
    <PostWorkspace v-else mode="create" :initial-type="initialType" />
</template>
