<script setup lang="ts">
import type { DragPayload } from '@/composables/useBuilderEditor';
import { canAcceptChild } from '@/lib/builder-document';
import type { BuilderWidget } from '@/types/builder';
import type { BuilderElement } from '@/types/builder-document';
import { computed, ref } from 'vue';

const props = defineProps<{
    element: BuilderElement;
    selectedId: string | null;
    widgets: BuilderWidget[];
    disabled?: boolean;
}>();

const emit = defineEmits<{
    select: [id: string];
    drop: [payload: DragPayload, parentId: string, index: number];
}>();

const dropIndex = ref<number | null>(null);
const acceptsChildren = computed(() => canAcceptChild(props.element.type, props.widgets));
const isSelected = computed(() => props.selectedId === props.element.id);

function parsePayload(event: DragEvent): DragPayload | null {
    const raw = event.dataTransfer?.getData('application/x-bhekor-builder');
    if (!raw) {
        return null;
    }
    try {
        return JSON.parse(raw) as DragPayload;
    } catch {
        return null;
    }
}

function onDragStart(event: DragEvent) {
    if (props.disabled) {
        event.preventDefault();
        return;
    }
    event.dataTransfer?.setData('application/x-bhekor-builder', JSON.stringify({ kind: 'move', id: props.element.id }));
    event.dataTransfer!.effectAllowed = 'move';
    event.stopPropagation();
}

function onDragOver(event: DragEvent, index: number) {
    if (!acceptsChildren.value || props.disabled) {
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    dropIndex.value = index;
}

function onDragLeave() {
    dropIndex.value = null;
}

function onDrop(event: DragEvent, index: number) {
    if (!acceptsChildren.value || props.disabled) {
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    const payload = parsePayload(event);
    dropIndex.value = null;
    if (payload) {
        emit('drop', payload, props.element.id, index);
    }
}

function onDropInto(event: DragEvent) {
    if (!acceptsChildren.value || props.disabled) {
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    const payload = parsePayload(event);
    dropIndex.value = null;
    if (payload) {
        const index = props.element.children?.length ?? 0;
        emit('drop', payload, props.element.id, index);
    }
}

function summary(): string {
    if (props.element.type === 'core.heading' || props.element.type === 'core.text') {
        return String(props.element.settings?.text ?? '');
    }
    if (props.element.type === 'core.image') {
        return String(props.element.settings?.alt || props.element.settings?.src || 'Image');
    }
    return props.element.type.replace(/^core\./, '');
}
</script>

<template>
    <div
        class="rounded-md border border-dashed p-2 transition-colors"
        :class="[
            isSelected ? 'border-foreground bg-muted/40 ring-1 ring-foreground/20' : 'border-sidebar-border/80 bg-background/60',
            disabled ? '' : 'cursor-pointer',
        ]"
        :draggable="!disabled && element.id !== undefined"
        @click.stop="emit('select', element.id)"
        @dragstart="onDragStart"
        @dragover="acceptsChildren ? onDragOver($event, element.children?.length ?? 0) : undefined"
        @dragleave="onDragLeave"
        @drop="onDropInto"
    >
        <div class="mb-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span class="font-medium text-foreground">{{ element.type.replace(/^core\./, '') }}</span>
            <span class="truncate">{{ summary() }}</span>
        </div>

        <div v-if="acceptsChildren" class="min-h-10 space-y-1 rounded-md bg-muted/20 p-1">
            <div
                class="h-1 rounded"
                :class="dropIndex === 0 ? 'bg-foreground/40' : 'bg-transparent'"
                @dragover="onDragOver($event, 0)"
                @drop="onDrop($event, 0)"
            />
            <template v-for="(child, index) in element.children ?? []" :key="child.id">
                <CanvasElement
                    :element="child"
                    :selected-id="selectedId"
                    :widgets="widgets"
                    :disabled="disabled"
                    @select="emit('select', $event)"
                    @drop="(payload, parentId, at) => emit('drop', payload, parentId, at)"
                />
                <div
                    class="h-1 rounded"
                    :class="dropIndex === index + 1 ? 'bg-foreground/40' : 'bg-transparent'"
                    @dragover="onDragOver($event, index + 1)"
                    @drop="onDrop($event, index + 1)"
                />
            </template>
            <p v-if="!(element.children && element.children.length)" class="px-2 py-3 text-center text-xs text-muted-foreground">Drop widgets here</p>
        </div>
    </div>
</template>
