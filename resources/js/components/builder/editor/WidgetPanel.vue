<script setup lang="ts">
import { widgetUiMeta } from '@/lib/builder-widgets-ui';
import type { BuilderWidget } from '@/types/builder';
import {
    AlertTriangle,
    Box,
    Heading,
    Image,
    Images,
    LayoutGrid,
    Link2,
    List,
    Minus,
    Puzzle,
    Quote,
    SeparatorHorizontal,
    Star,
    Type,
    Video,
} from 'lucide-vue-next';
import { computed, type Component } from 'vue';

const props = defineProps<{
    widgets: BuilderWidget[];
    disabled?: boolean;
}>();

const grouped = computed(() => {
    const map = new Map<string, BuilderWidget[]>();
    for (const widget of props.widgets) {
        const packageLabel = widget.package_key ? `package:${widget.package_key}` : null;
        const groupKey = packageLabel ? `${widget.category} · ${packageLabel}` : widget.category;
        const list = map.get(groupKey) ?? [];
        list.push(widget);
        map.set(groupKey, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
});

const icons: Record<string, Component> = {
    box: Box,
    grid: LayoutGrid,
    spacer: SeparatorHorizontal,
    divider: Minus,
    heading: Heading,
    text: Type,
    image: Image,
    button: Link2,
    icon: Star,
    gallery: Images,
    video: Video,
    alert: AlertTriangle,
    list: List,
    quote: Quote,
    puzzle: Puzzle,
};

function iconFor(type: string): Component {
    return icons[widgetUiMeta(type).icon] ?? Puzzle;
}

function onDragStart(event: DragEvent, type: string) {
    if (props.disabled) {
        event.preventDefault();
        return;
    }
    event.dataTransfer?.setData('application/x-bhekor-builder', JSON.stringify({ kind: 'new', type }));
    event.dataTransfer!.effectAllowed = 'copy';
}
</script>

<template>
    <div class="space-y-4 p-3">
        <p class="text-xs text-muted-foreground">Drag a widget onto the canvas or into a container.</p>
        <section v-for="[category, items] in grouped" :key="category" class="space-y-2">
            <h3 class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{{ category }}</h3>
            <ul class="space-y-1.5">
                <li
                    v-for="widget in items"
                    :key="widget.type"
                    class="flex cursor-grab items-start gap-2 rounded-lg border border-sidebar-border/70 bg-background px-2.5 py-2 text-sm active:cursor-grabbing"
                    :class="disabled ? 'pointer-events-none opacity-50' : 'hover:border-foreground/30'"
                    draggable="true"
                    @dragstart="onDragStart($event, widget.type)"
                >
                    <component :is="iconFor(widget.type)" class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div class="min-w-0">
                        <div class="font-medium">{{ widget.name }}</div>
                        <div class="text-xs text-muted-foreground">{{ widgetUiMeta(widget.type).hint }}</div>
                    </div>
                </li>
            </ul>
        </section>
    </div>
</template>
