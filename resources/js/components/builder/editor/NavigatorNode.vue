<script setup lang="ts">
import type { BuilderElement } from '@/types/builder-document';
import { ChevronDown, ChevronRight } from 'lucide-vue-next';
import { computed } from 'vue';

const props = defineProps<{
    element: BuilderElement;
    depth: number;
    selectedId: string | null;
    expanded: Set<string>;
}>();

const emit = defineEmits<{
    select: [id: string];
    toggle: [id: string];
}>();

const hasChildren = computed(() => (props.element.children?.length ?? 0) > 0);
const isOpen = computed(() => props.expanded.has(props.element.id));
const isSelected = computed(() => props.selectedId === props.element.id);

const label = computed(() => {
    const short = props.element.type.replace(/^core\./, '');
    if (props.element.type === 'core.heading' || props.element.type === 'core.text') {
        const text = String(props.element.settings?.text ?? '');
        return text ? `${short}: ${text.slice(0, 24)}` : short;
    }
    return short;
});
</script>

<template>
    <div>
        <button
            type="button"
            class="flex w-full items-center gap-1 rounded-md px-2 py-1 text-left text-sm"
            :class="isSelected ? 'bg-muted font-medium' : 'hover:bg-muted/60'"
            :style="{ paddingLeft: `${8 + depth * 12}px` }"
            @click="emit('select', element.id)"
        >
            <span v-if="hasChildren" class="inline-flex size-4 items-center justify-center" @click.stop="emit('toggle', element.id)">
                <ChevronDown v-if="isOpen" class="size-3.5" />
                <ChevronRight v-else class="size-3.5" />
            </span>
            <span v-else class="inline-block size-4" />
            <span class="truncate">{{ label }}</span>
        </button>
        <div v-if="hasChildren && isOpen">
            <NavigatorNode
                v-for="child in element.children"
                :key="child.id"
                :element="child"
                :depth="depth + 1"
                :selected-id="selectedId"
                :expanded="expanded"
                @select="emit('select', $event)"
                @toggle="emit('toggle', $event)"
            />
        </div>
    </div>
</template>
