<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
    kind: string;
    active?: boolean;
}>();

const ink = computed(() => (props.active ? '#6d28d9' : '#b7b1c9'));
const fill = computed(() => (props.active ? '#ddd6fe' : '#e8e4f2'));
const paper = computed(() => (props.active ? '#f5f3ff' : '#f7f6fb'));
</script>

<template>
    <svg viewBox="0 0 72 48" class="h-12 w-full" aria-hidden="true">
        <rect x="2" y="2" width="68" height="44" rx="6" :fill="paper" />
        <template v-if="kind === 'boxed' || kind === 'editorial' || kind === 'narrow'">
            <rect x="20" y="8" width="32" height="32" rx="3" :fill="fill" />
            <rect x="24" y="12" width="24" height="4" rx="1.5" :fill="ink" />
            <rect x="24" y="19" width="18" height="3" rx="1.5" :fill="ink" opacity="0.55" />
            <rect x="24" y="25" width="24" height="10" rx="2" :fill="ink" opacity="0.22" />
        </template>
        <template v-else-if="kind === 'wide'">
            <rect x="10" y="8" width="52" height="32" rx="3" :fill="fill" />
            <rect x="14" y="12" width="28" height="4" rx="1.5" :fill="ink" />
            <rect x="14" y="19" width="22" height="3" rx="1.5" :fill="ink" opacity="0.55" />
            <rect x="14" y="25" width="44" height="10" rx="2" :fill="ink" opacity="0.22" />
        </template>
        <template v-else-if="kind === 'full' || kind === 'full_width' || kind === 'fullwidth'">
            <rect x="6" y="8" width="60" height="32" rx="3" :fill="fill" />
            <rect x="10" y="12" width="32" height="4" rx="1.5" :fill="ink" />
            <rect x="10" y="19" width="24" height="3" rx="1.5" :fill="ink" opacity="0.55" />
            <rect x="10" y="25" width="52" height="10" rx="2" :fill="ink" opacity="0.22" />
        </template>
        <template v-else-if="kind === 'spaced'">
            <rect x="8" y="10" width="14" height="6" rx="2" :fill="ink" />
            <rect x="40" y="11" width="8" height="4" rx="1.5" :fill="ink" opacity="0.7" />
            <rect x="50" y="11" width="8" height="4" rx="1.5" :fill="ink" opacity="0.7" />
            <rect x="8" y="22" width="56" height="16" rx="3" :fill="fill" />
        </template>
        <template v-else-if="kind === 'centered'">
            <rect x="26" y="9" width="20" height="6" rx="2" :fill="ink" />
            <rect x="18" y="18" width="36" height="3" rx="1.5" :fill="ink" opacity="0.55" />
            <rect x="10" y="25" width="52" height="13" rx="3" :fill="fill" />
        </template>
        <template v-else-if="kind === 'compact'">
            <rect x="8" y="10" width="12" height="5" rx="1.5" :fill="ink" />
            <rect x="42" y="11" width="22" height="3" rx="1.5" :fill="ink" opacity="0.7" />
            <rect x="8" y="20" width="56" height="18" rx="3" :fill="fill" />
        </template>
        <template v-else-if="kind === 'forest' || kind === 'ink'">
            <circle cx="28" cy="24" r="9" :fill="kind === 'forest' ? '#0B3D2E' : '#111111'" />
            <circle cx="44" cy="24" r="9" :fill="kind === 'forest' ? '#B00020' : '#5C5C5C'" opacity="0.9" />
        </template>
        <template v-else-if="kind === 'tone_ink'">
            <rect x="8" y="16" width="56" height="16" rx="4" fill="#171628" />
            <rect x="14" y="22" width="18" height="4" rx="2" fill="#f5f3ff" />
            <rect x="36" y="22" width="22" height="4" rx="2" fill="#c4bdd8" />
        </template>
        <template v-else-if="kind === 'alert'">
            <rect x="8" y="16" width="56" height="16" rx="4" fill="#B00020" />
            <rect x="14" y="22" width="18" height="4" rx="2" fill="#fff" />
            <rect x="36" y="22" width="22" height="4" rx="2" fill="#fecaca" />
        </template>
        <template v-else-if="kind === 'latest_posts'">
            <rect x="8" y="8" width="34" height="32" rx="3" :fill="fill" />
            <rect x="46" y="8" width="18" height="14" rx="3" :fill="ink" opacity="0.35" />
            <rect x="46" y="26" width="18" height="14" rx="3" :fill="ink" opacity="0.2" />
        </template>
        <template v-else-if="kind === 'static_page' || kind === 'page'">
            <rect x="22" y="8" width="28" height="32" rx="3" :fill="fill" />
            <rect x="26" y="13" width="20" height="3" rx="1.5" :fill="ink" />
            <rect x="26" y="19" width="16" height="2.5" rx="1.25" :fill="ink" opacity="0.55" />
            <rect x="26" y="24" width="20" height="10" rx="2" :fill="ink" opacity="0.22" />
        </template>
        <template v-else>
            <rect x="10" y="12" width="22" height="24" rx="3" :fill="fill" />
            <rect x="36" y="12" width="26" height="10" rx="3" :fill="ink" opacity="0.35" />
            <rect x="36" y="26" width="26" height="10" rx="3" :fill="ink" opacity="0.2" />
        </template>
    </svg>
</template>
