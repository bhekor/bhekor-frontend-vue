<script setup lang="ts">
import { Button } from '@/components/ui/button';
import type { MenuItemNode } from '@/types/navigation';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, IndentDecrease, IndentIncrease, Pencil, Trash2 } from 'lucide-vue-next';
import { ref } from 'vue';

const props = defineProps<{
    items: MenuItemNode[];
    depth?: number;
    canManage?: boolean;
    siblingIds?: string[];
}>();

const emit = defineEmits<{
    edit: [item: MenuItemNode];
    remove: [item: MenuItemNode];
    move: [itemId: string, direction: 'up' | 'down'];
    indent: [itemId: string];
    outdent: [itemId: string];
}>();

const collapsed = ref<Record<string, boolean>>({});

function toggle(id: string) {
    collapsed.value = { ...collapsed.value, [id]: !collapsed.value[id] };
}

function siblingIndex(id: string): number {
    return (props.siblingIds ?? props.items.map((item) => item.id)).indexOf(id);
}

function canMoveUp(id: string): boolean {
    return siblingIndex(id) > 0;
}

function canMoveDown(id: string): boolean {
    const ids = props.siblingIds ?? props.items.map((item) => item.id);
    return siblingIndex(id) >= 0 && siblingIndex(id) < ids.length - 1;
}
</script>

<template>
    <ul class="space-y-1" :class="(depth ?? 0) > 0 ? 'ml-4 border-l border-sidebar-border/60 pl-3' : ''">
        <li v-for="item in items" :key="item.id" class="space-y-1">
            <div class="flex items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/40">
                <button
                    v-if="item.children?.length"
                    type="button"
                    class="mt-0.5 text-muted-foreground"
                    :aria-label="collapsed[item.id] ? 'Expand' : 'Collapse'"
                    @click="toggle(item.id)"
                >
                    <ChevronRight v-if="collapsed[item.id]" class="size-4" />
                    <ChevronDown v-else class="size-4" />
                </button>
                <span v-else class="mt-0.5 inline-block size-4" />

                <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium">
                        {{ item.label }}
                        <span v-if="!item.is_enabled" class="ml-2 text-xs text-muted-foreground">(disabled)</span>
                    </p>
                    <p class="truncate text-xs text-muted-foreground">
                        <span class="uppercase">{{ item.type }}</span>
                        <template v-if="item.type === 'content'">
                            ·
                            <span v-if="item.content?.available">{{ item.content.title }}</span>
                            <span v-else class="text-amber-700 dark:text-amber-200">content unavailable</span>
                        </template>
                        <template v-else-if="item.url"> · {{ item.url }}</template>
                    </p>
                </div>

                <div v-if="canManage" class="flex shrink-0 flex-wrap justify-end gap-0.5">
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        class="size-8"
                        :disabled="!canMoveUp(item.id)"
                        @click="emit('move', item.id, 'up')"
                    >
                        <ArrowUp class="size-3.5" />
                    </Button>
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        class="size-8"
                        :disabled="!canMoveDown(item.id)"
                        @click="emit('move', item.id, 'down')"
                    >
                        <ArrowDown class="size-3.5" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" class="size-8" @click="emit('outdent', item.id)">
                        <IndentDecrease class="size-3.5" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" class="size-8" @click="emit('indent', item.id)">
                        <IndentIncrease class="size-3.5" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" class="size-8" @click="emit('edit', item)">
                        <Pencil class="size-3.5" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" class="size-8" @click="emit('remove', item)">
                        <Trash2 class="size-3.5" />
                    </Button>
                </div>
            </div>

            <MenuItemTree
                v-if="item.children?.length && !collapsed[item.id]"
                :items="item.children"
                :depth="(depth ?? 0) + 1"
                :can-manage="canManage"
                :sibling-ids="item.children.map((child) => child.id)"
                @edit="emit('edit', $event)"
                @remove="emit('remove', $event)"
                @move="(id, direction) => emit('move', id, direction)"
                @indent="emit('indent', $event)"
                @outdent="emit('outdent', $event)"
            />
        </li>
    </ul>
</template>
