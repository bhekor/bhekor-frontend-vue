<script setup lang="ts">
import NavigatorNode from '@/components/builder/editor/NavigatorNode.vue';
import type { BuilderElement } from '@/types/builder-document';
import { ref, watch } from 'vue';

const props = defineProps<{
    root: BuilderElement;
    selectedId: string | null;
}>();

const emit = defineEmits<{
    select: [id: string];
}>();

const expanded = ref<Set<string>>(new Set([props.root.id]));

watch(
    () => props.root.id,
    (id) => {
        expanded.value = new Set([id]);
    },
);

function toggle(id: string) {
    const next = new Set(expanded.value);
    if (next.has(id)) {
        next.delete(id);
    } else {
        next.add(id);
    }
    expanded.value = next;
}
</script>

<template>
    <div class="p-2">
        <NavigatorNode :element="root" :depth="0" :selected-id="selectedId" :expanded="expanded" @select="emit('select', $event)" @toggle="toggle" />
    </div>
</template>
