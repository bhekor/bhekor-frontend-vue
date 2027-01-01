<script setup lang="ts">
import ContentPicker from '@/components/navigation/ContentPicker.vue';
import { Checkbox } from '@/components/ui/checkbox';
import type { ContentItem } from '@/types/content';
import type { MenuItemNode, MenuItemType } from '@/types/navigation';
import {
    ArrowDown,
    ArrowUp,
    ChevronDown,
    FileText,
    Folder,
    GripVertical,
    Home,
    IndentDecrease,
    IndentIncrease,
    Link2,
    Mail,
    Tag,
    Trash2,
} from 'lucide-vue-next';
import { ref, type Component } from 'vue';

defineOptions({
    name: 'MenuEditorTree',
});

const props = withDefaults(
    defineProps<{
        items: MenuItemNode[];
        depth?: number;
        canManage?: boolean;
        bulkMode?: boolean;
        selectedIds?: string[];
        expandedIds?: string[];
        draggedId?: string | null;
        dropHint?: { targetId: string; position: 'before' | 'after' | 'child' } | null;
    }>(),
    {
        depth: 0,
        canManage: false,
        bulkMode: false,
        selectedIds: () => [],
        expandedIds: () => [],
        draggedId: null,
        dropHint: null,
    },
);

const emit = defineEmits<{
    'toggle-expand': [itemId: string];
    'toggle-select': [itemId: string, checked: boolean];
    'update-item': [itemId: string, patch: Partial<MenuItemNode>];
    'remove-item': [item: MenuItemNode];
    move: [itemId: string, direction: 'up' | 'down'];
    indent: [itemId: string];
    outdent: [itemId: string];
    'drag-start': [itemId: string, clientX: number];
    'drag-over': [targetId: string, position: 'before' | 'after' | 'child'];
    'drag-end': [];
    drop: [targetId: string, position: 'before' | 'after' | 'child'];
}>();

const dragStartX = ref(0);

function itemIcon(item: MenuItemNode): Component {
    if (item.children && item.children.length > 0) return Folder;
    const normalized = item.label.trim().toLowerCase();
    const slug = (item.content?.slug ?? item.url ?? '').trim().toLowerCase();
    if (normalized === 'home' || slug === '/' || slug === 'home') return Home;
    if (normalized === 'contact' || normalized === 'contact us' || slug.includes('contact')) return Mail;
    if (item.type === 'external' || item.type === 'custom') return Link2;
    if (item.type === 'taxonomy') return Tag;
    return FileText;
}

function itemTypeBadge(item: MenuItemNode): string {
    if (item.type === 'content') {
        const type = item.content?.content_type;
        if (type === 'post') return 'Post';
        if (type === 'page' || !type) return 'Page';
        return type.charAt(0).toUpperCase() + type.slice(1).replace(/_/g, ' ');
    }
    if (item.type === 'taxonomy') {
        const tax = item.term?.taxonomy;
        if (tax === 'tag') return 'Tag';
        return 'Category';
    }
    if (item.type === 'external') return 'External';
    return 'Custom Link';
}

function isExpanded(id: string): boolean {
    return props.expandedIds.includes(id);
}

function isSelected(id: string): boolean {
    return props.selectedIds.includes(id);
}

function canMoveUp(index: number): boolean {
    return index > 0;
}

function canMoveDown(index: number): boolean {
    return index >= 0 && index < props.items.length - 1;
}

function onDragStart(event: DragEvent, item: MenuItemNode) {
    if (!props.canManage) {
        event.preventDefault();
        return;
    }
    dragStartX.value = event.clientX;
    if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', item.id);
    }
    emit('drag-start', item.id, event.clientX);
}

function computeDropPosition(event: DragEvent): 'before' | 'after' | 'child' {
    const el = event.currentTarget as HTMLElement | null;
    if (!el) return 'after';
    const rect = el.getBoundingClientRect();
    const offsetY = event.clientY - rect.top;
    const offsetX = event.clientX - rect.left;

    // Dragging into the right ~30% of the lower/middle area nests as a child
    if (offsetX > 72 && offsetY > rect.height * 0.35) {
        return 'child';
    }
    return offsetY < rect.height * 0.45 ? 'before' : 'after';
}

function onDragOver(event: DragEvent, item: MenuItemNode) {
    if (!props.canManage || !props.draggedId || props.draggedId === item.id) return;
    event.preventDefault();
    if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'move';
    }
    emit('drag-over', item.id, computeDropPosition(event));
}

function onDrop(event: DragEvent, item: MenuItemNode) {
    if (!props.canManage || !props.draggedId || props.draggedId === item.id) return;
    event.preventDefault();
    emit('drop', item.id, computeDropPosition(event));
}

function onContentSelect(item: MenuItemNode, content: ContentItem) {
    emit('update-item', item.id, {
        content_id: content.id,
        content: {
            id: content.id,
            title: content.title,
            slug: content.slug,
            status: content.status,
            content_type: content.content_type,
            available: true,
        },
    });
}
</script>

<template>
    <ul :class="depth > 0 ? 'relative mt-2 space-y-2 pl-9' : 'space-y-2'">
        <li
            v-for="(item, index) in items"
            :key="item.id"
            class="relative"
        >
            <!-- Tree connector lines for nested items -->
            <template v-if="depth > 0">
                <span
                    aria-hidden="true"
                    class="pointer-events-none absolute -left-5 -top-2 w-px bg-[#d6d1e6]"
                    :class="index === items.length - 1 ? 'h-[30px]' : 'bottom-0'"
                />
                <span
                    aria-hidden="true"
                    class="pointer-events-none absolute -left-5 top-[21px] h-px w-5 bg-[#d6d1e6]"
                />
            </template>

            <!-- Drop indicator: before -->
            <div
                v-if="dropHint?.targetId === item.id && dropHint.position === 'before'"
                class="mb-1.5 h-0.5 rounded-full bg-[#7c2ae8]"
            />

            <div
                class="overflow-hidden rounded-[9px] border bg-white transition-all"
                :class="[
                    draggedId === item.id ? 'opacity-45 border-[#8b5cf6]' : 'border-[#e2dfed] hover:border-[#cfc8e8]',
                    dropHint?.targetId === item.id && dropHint.position === 'child' ? 'ring-2 ring-[#8b5cf6]/60 border-[#7c2ae8]' : '',
                ]"
            >
                <div
                    :draggable="canManage"
                    class="flex min-h-[44px] items-center gap-2.5 px-3 py-2 select-none"
                    @dragstart="onDragStart($event, item)"
                    @dragover="onDragOver($event, item)"
                    @drop="onDrop($event, item)"
                    @dragend="emit('drag-end')"
                >
                    <span
                        class="flex shrink-0 items-center text-[#524e68]"
                        :class="canManage ? 'cursor-grab active:cursor-grabbing' : 'opacity-40'"
                        title="Drag to reorder"
                    >
                        <GripVertical class="size-4" />
                    </span>

                    <Checkbox
                        v-if="bulkMode"
                        size="sm"
                        :checked="isSelected(item.id)"
                        @update:checked="emit('toggle-select', item.id, $event === true)"
                    />

                    <component :is="itemIcon(item)" class="size-[17px] shrink-0 text-[#28253c] stroke-[1.8]" />

                    <div class="min-w-0 flex-1">
                        <span class="block truncate text-[13.5px] font-semibold text-[#171628]">
                            {{ item.label }}
                            <span v-if="!item.is_enabled" class="ml-1.5 text-[11px] font-medium text-[#7b7790]">(Disabled)</span>
                        </span>
                    </div>

                    <span class="shrink-0 rounded-full bg-[#efe7ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#6d28d9]">
                        {{ itemTypeBadge(item) }}
                    </span>

                    <button
                        type="button"
                        class="rounded-md p-1 text-[#4a4761] transition-colors hover:bg-[#f4effd] hover:text-[#6d28d9]"
                        :aria-expanded="isExpanded(item.id)"
                        :aria-label="`Configure ${item.label}`"
                        @click="emit('toggle-expand', item.id)"
                    >
                        <ChevronDown class="size-4 transition-transform duration-150" :class="isExpanded(item.id) ? 'rotate-180' : ''" />
                    </button>
                </div>

                <!-- Inline Item Configuration Drawer -->
                <div v-if="isExpanded(item.id)" class="space-y-3 border-t border-[#efedf6] bg-[#fcfbfe] px-3.5 py-3">
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="space-y-1">
                            <label class="block text-[11.5px] font-semibold text-[#2d2b42]">Navigation Label</label>
                            <input
                                :value="item.label"
                                type="text"
                                :disabled="!canManage"
                                class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                                @input="emit('update-item', item.id, { label: ($event.target as HTMLInputElement).value })"
                            />
                        </div>
                        <div class="space-y-1">
                            <label class="block text-[11.5px] font-semibold text-[#2d2b42]">Item Type</label>
                            <select
                                :value="item.type"
                                :disabled="!canManage"
                                class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                                @change="emit('update-item', item.id, { type: ($event.target as HTMLSelectElement).value as MenuItemType })"
                            >
                                <option value="content">Page / Post Content</option>
                                <option value="taxonomy">Category / Tag Term</option>
                                <option value="custom">Custom Link / Path</option>
                                <option value="external">External URL</option>
                            </select>
                        </div>
                    </div>

                    <div v-if="item.type === 'content'" class="space-y-1.5">
                        <label class="block text-[11.5px] font-semibold text-[#2d2b42]">
                            Linked Content
                            <span v-if="item.content?.available" class="ml-1 font-normal text-[#6d28d9]">
                                ({{ item.content.title }} · {{ item.content.slug }})
                            </span>
                        </label>
                        <ContentPicker :model-value="item.content_id" :disabled="!canManage" @select="onContentSelect(item, $event)" />
                    </div>

                    <div v-else-if="item.type === 'taxonomy'" class="space-y-1">
                        <label class="block text-[11.5px] font-semibold text-[#2d2b42]">
                            Term UUID
                            <span v-if="item.term?.available" class="ml-1 font-normal text-[#6d28d9]">
                                ({{ item.term.name }})
                            </span>
                        </label>
                        <input
                            :value="item.term_id ?? ''"
                            type="text"
                            :disabled="!canManage"
                            placeholder="Term public UUID"
                            class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                            @input="emit('update-item', item.id, { term_id: ($event.target as HTMLInputElement).value || null })"
                        />
                    </div>

                    <div v-else class="space-y-1">
                        <label class="block text-[11.5px] font-semibold text-[#2d2b42]">
                            {{ item.type === 'external' ? 'External URL' : 'URL / Path' }}
                        </label>
                        <input
                            :value="item.url ?? ''"
                            type="text"
                            :disabled="!canManage"
                            :placeholder="item.type === 'external' ? 'https://example.com' : '/about'"
                            class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                            @input="emit('update-item', item.id, { url: ($event.target as HTMLInputElement).value })"
                        />
                    </div>

                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="space-y-1">
                            <label class="block text-[11.5px] font-semibold text-[#2d2b42]">CSS Classes (optional)</label>
                            <input
                                :value="item.css_class ?? ''"
                                type="text"
                                :disabled="!canManage"
                                placeholder="e.g. nav-cta highlight"
                                class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                                @input="emit('update-item', item.id, { css_class: ($event.target as HTMLInputElement).value || null })"
                            />
                        </div>
                        <div class="flex flex-col justify-end gap-2 pb-1">
                            <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[#2c2a40]">
                                <Checkbox
                                    size="sm"
                                    :checked="item.target === '_blank'"
                                    :disabled="!canManage"
                                    @update:checked="emit('update-item', item.id, { target: $event === true ? '_blank' : '_self' })"
                                />
                                Open link in a new tab
                            </label>
                            <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[#2c2a40]">
                                <Checkbox
                                    size="sm"
                                    :checked="item.is_enabled"
                                    :disabled="!canManage"
                                    @update:checked="emit('update-item', item.id, { is_enabled: $event === true })"
                                />
                                Visible on site
                            </label>
                        </div>
                    </div>

                    <div v-if="canManage" class="flex flex-wrap items-center justify-between gap-2 border-t border-[#eeecf5] pt-2.5">
                        <div class="flex flex-wrap items-center gap-1">
                            <button
                                type="button"
                                class="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#e0dce9] bg-white px-2 text-[11.5px] font-medium text-[#2c2a40] hover:bg-[#f6f2ff] disabled:opacity-40"
                                :disabled="!canMoveUp(index)"
                                @click="emit('move', item.id, 'up')"
                            >
                                <ArrowUp class="size-3" /> Up
                            </button>
                            <button
                                type="button"
                                class="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#e0dce9] bg-white px-2 text-[11.5px] font-medium text-[#2c2a40] hover:bg-[#f6f2ff] disabled:opacity-40"
                                :disabled="!canMoveDown(index)"
                                @click="emit('move', item.id, 'down')"
                            >
                                <ArrowDown class="size-3" /> Down
                            </button>
                            <button
                                type="button"
                                class="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#e0dce9] bg-white px-2 text-[11.5px] font-medium text-[#2c2a40] hover:bg-[#f6f2ff] disabled:opacity-40"
                                :disabled="depth === 0"
                                @click="emit('outdent', item.id)"
                            >
                                <IndentDecrease class="size-3" /> Outdent
                            </button>
                            <button
                                type="button"
                                class="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#e0dce9] bg-white px-2 text-[11.5px] font-medium text-[#2c2a40] hover:bg-[#f6f2ff] disabled:opacity-40"
                                :disabled="!canMoveUp(index)"
                                @click="emit('indent', item.id)"
                            >
                                <IndentIncrease class="size-3" /> Nest
                            </button>
                        </div>

                        <div class="flex items-center gap-3">
                            <button
                                type="button"
                                class="inline-flex items-center gap-1 text-[12px] font-semibold text-[#dc2626] hover:underline"
                                @click="emit('remove-item', item)"
                            >
                                <Trash2 class="size-3.5" /> Remove
                            </button>
                            <button
                                type="button"
                                class="text-[12px] font-semibold text-[#6d28d9] hover:underline"
                                @click="emit('toggle-expand', item.id)"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Drop indicator: after or child -->
            <div
                v-if="dropHint?.targetId === item.id && dropHint.position === 'after'"
                class="mt-1.5 h-0.5 rounded-full bg-[#7c2ae8]"
            />
            <div
                v-if="dropHint?.targetId === item.id && dropHint.position === 'child'"
                class="ml-9 mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#7c2ae8]"
            >
                <span class="h-0.5 flex-1 rounded-full bg-[#7c2ae8]" />
                <span>Nest as sub-item</span>
            </div>

            <MenuEditorTree
                v-if="item.children && item.children.length > 0"
                :items="item.children"
                :depth="depth + 1"
                :can-manage="canManage"
                :bulk-mode="bulkMode"
                :selected-ids="selectedIds"
                :expanded-ids="expandedIds"
                :dragged-id="draggedId"
                :drop-hint="dropHint"
                @toggle-expand="emit('toggle-expand', $event)"
                @toggle-select="(id, checked) => emit('toggle-select', id, checked)"
                @update-item="(id, patch) => emit('update-item', id, patch)"
                @remove-item="emit('remove-item', $event)"
                @move="(id, dir) => emit('move', id, dir)"
                @indent="emit('indent', $event)"
                @outdent="emit('outdent', $event)"
                @drag-start="(id, x) => emit('drag-start', id, x)"
                @drag-over="(id, pos) => emit('drag-over', id, pos)"
                @drag-end="emit('drag-end')"
                @drop="(id, pos) => emit('drop', id, pos)"
            />
        </li>
    </ul>
</template>
