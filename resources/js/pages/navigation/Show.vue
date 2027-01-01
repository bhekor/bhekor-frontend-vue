<script setup lang="ts">
import NavigationWorkspace from '@/components/navigation/NavigationWorkspace.vue';

defineProps<{
    menuId: string;
}>();
</script>

<template>
    <NavigationWorkspace :initial-menu-id="menuId" />
</template>
