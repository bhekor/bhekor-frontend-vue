<script setup lang="ts">
import type { RichTextBlock, RichTextBlockType } from '@/types/richtext';
import { onClickOutside } from '@vueuse/core';
import {
    ChevronDown,
    ChevronUp,
    Code2,
    Columns2,
    GripVertical,
    Heading,
    Image as ImageIcon,
    List,
    ListOrdered,
    Minus,
    Quote,
    Type,
} from 'lucide-vue-next';
import { computed, ref } from 'vue';

const props = defineProps<{
    block: RichTextBlock;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
}>();

const emit = defineEmits<{
    transform: [type: RichTextBlockType];
    setLevel: [level: number];
    setListType: [type: 'bullet_list' | 'ordered_list'];
    setColumnCount: [count: number];
    moveUp: [];
    moveDown: [];
    dragStart: [event: DragEvent];
}>();

const transformOpen = ref(false);
const headingOpen = ref(false);
const transformRoot = ref<HTMLElement | null>(null);
const headingRoot = ref<HTMLElement | null>(null);

onClickOutside(transformRoot, () => {
    transformOpen.value = false;
});
onClickOutside(headingRoot, () => {
    headingOpen.value = false;
});

const transforms: { type: RichTextBlockType; label: string; icon: typeof Type }[] = [
    { type: 'paragraph', label: 'Paragraph', icon: Type },
    { type: 'heading', label: 'Heading', icon: Heading },
    { type: 'bullet_list', label: 'List', icon: List },
    { type: 'ordered_list', label: 'Numbered list', icon: ListOrdered },
    { type: 'quote', label: 'Quote', icon: Quote },
    { type: 'code', label: 'Code', icon: Code2 },
    { type: 'columns', label: 'Columns', icon: Columns2 },
    { type: 'image', label: 'Image', icon: ImageIcon },
    { type: 'horizontal_rule', label: 'Divider', icon: Minus },
];

const headingPreview: Record<number, string> = {
    1: 'text-[22px] font-bold',
    2: 'text-[18px] font-bold',
    3: 'text-[16px] font-semibold',
    4: 'text-[15px] font-semibold',
    5: 'text-[13px] font-semibold',
    6: 'text-[12px] font-semibold uppercase tracking-wide',
};

const currentTransform = computed(() => transforms.find((item) => item.type === props.block.type) ?? transforms[0]);
const headingLevel = computed(() => Math.min(6, Math.max(1, props.block.level ?? 2)));
const columnCount = computed(() => props.block.count ?? 2);

function pickTransform(type: RichTextBlockType) {
    transformOpen.value = false;
    emit('transform', type);
}
</script>

<template>
    <div
        class="inline-flex h-11 items-center rounded-lg bg-white px-1 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_8px_24px_rgba(15,15,15,0.12)]"
    >
        <button
            type="button"
            class="grid size-9 cursor-grab place-items-center rounded-md text-[#1e1e1e] hover:bg-[#f2f2f2] active:cursor-grabbing"
            aria-label="Drag to reorder"
            draggable="true"
            @mousedown.stop
            @dragstart="emit('dragStart', $event)"
        >
            <GripVertical class="size-4 stroke-[1.75]" />
        </button>
        <button
            type="button"
            class="grid size-9 place-items-center rounded-md text-[#1e1e1e] hover:bg-[#f2f2f2] disabled:opacity-30"
            aria-label="Move up"
            :disabled="!canMoveUp"
            @mousedown.prevent
            @click.stop="emit('moveUp')"
        >
            <ChevronUp class="size-4 stroke-[1.75]" />
        </button>
        <button
            type="button"
            class="grid size-9 place-items-center rounded-md text-[#1e1e1e] hover:bg-[#f2f2f2] disabled:opacity-30"
            aria-label="Move down"
            :disabled="!canMoveDown"
            @mousedown.prevent
            @click.stop="emit('moveDown')"
        >
            <ChevronDown class="size-4 stroke-[1.75]" />
        </button>
        <span class="mx-1 h-6 w-px bg-[#ececec]" />
        <div ref="transformRoot" class="relative" @mousedown.prevent>
            <button
                type="button"
                class="inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-[#1e1e1e] transition-colors hover:bg-[#f2f2f2]"
                :class="transformOpen ? 'bg-[#f2f2f2]' : ''"
                :aria-expanded="transformOpen"
                aria-label="Change block type"
                @click.stop="transformOpen = !transformOpen; headingOpen = false"
            >
                <component :is="currentTransform.icon" class="size-4 stroke-[1.75]" />
                <ChevronDown class="size-3.5 text-[#6b6b6b]" />
            </button>
            <div
                v-if="transformOpen"
                class="absolute left-0 top-[calc(100%+8px)] z-30 w-[248px] rounded-xl bg-white p-2 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]"
            >
                <p class="px-2 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8a8a8a]">Transform to</p>
                <div class="grid grid-cols-3 gap-1">
                    <button
                        v-for="item in transforms"
                        :key="item.type"
                        type="button"
                        class="flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium text-[#3a3a3a] transition-colors hover:bg-[#f6f3ff] hover:text-[#6D28D9]"
                        :class="item.type === block.type ? 'bg-[#f3edff] text-[#6D28D9]' : ''"
                        @click.stop="pickTransform(item.type)"
                    >
                        <component :is="item.icon" class="size-5 stroke-[1.6]" />
                        {{ item.label }}
                    </button>
                </div>
            </div>
        </div>

        <div class="inline-flex items-center" @mousedown.prevent>
        <span class="mx-1 h-6 w-px bg-[#ececec]" />

        <template v-if="block.type === 'heading'">
            <div ref="headingRoot" class="relative">
                <button
                    type="button"
                    class="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-semibold text-[#1e1e1e] transition-colors hover:bg-[#f2f2f2]"
                    :class="headingOpen ? 'bg-[#f2f2f2]' : ''"
                    :aria-expanded="headingOpen"
                    @click.stop="headingOpen = !headingOpen; transformOpen = false"
                >
                    H{{ headingLevel }}
                    <ChevronDown class="size-3.5 text-[#6b6b6b]" />
                </button>
                <div
                    v-if="headingOpen"
                    class="absolute left-0 top-[calc(100%+8px)] z-30 w-[200px] overflow-hidden rounded-xl bg-white py-1.5 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]"
                >
                    <button
                        v-for="level in [1, 2, 3, 4, 5, 6]"
                        :key="level"
                        type="button"
                        class="flex w-full items-center gap-3 px-3 py-1.5 text-left text-[#1e1e1e] hover:bg-[#f6f3ff]"
                        :class="headingLevel === level ? 'bg-[#f3edff] text-[#6D28D9]' : ''"
                        @click.stop="emit('setLevel', level); headingOpen = false"
                    >
                        <span class="w-7 text-[11px] font-semibold text-[#8a8a8a]">H{{ level }}</span>
                        <span :class="headingPreview[level]">Heading</span>
                    </button>
                </div>
            </div>
        </template>

        <template v-else-if="block.type === 'bullet_list' || block.type === 'ordered_list'">
            <button
                type="button"
                class="grid size-9 place-items-center rounded-md transition-colors hover:bg-[#f2f2f2]"
                :class="block.type === 'bullet_list' ? 'bg-[#f3edff] text-[#6D28D9]' : 'text-[#1e1e1e]'"
                aria-label="Bulleted list"
                @click.stop="emit('setListType', 'bullet_list')"
            >
                <List class="size-4 stroke-[1.75]" />
            </button>
            <button
                type="button"
                class="grid size-9 place-items-center rounded-md transition-colors hover:bg-[#f2f2f2]"
                :class="block.type === 'ordered_list' ? 'bg-[#f3edff] text-[#6D28D9]' : 'text-[#1e1e1e]'"
                aria-label="Numbered list"
                @click.stop="emit('setListType', 'ordered_list')"
            >
                <ListOrdered class="size-4 stroke-[1.75]" />
            </button>
        </template>

        <template v-else-if="block.type === 'columns'">
            <button
                v-for="count in [2, 3, 4]"
                :key="count"
                type="button"
                class="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors hover:bg-[#f2f2f2]"
                :class="columnCount === count ? 'bg-[#f3edff] text-[#6D28D9]' : 'text-[#3a3a3a]'"
                :aria-label="`${count} columns`"
                @click.stop="emit('setColumnCount', count)"
            >
                <span class="flex h-3.5 items-stretch gap-px">
                    <span v-for="n in count" :key="n" class="w-[5px] rounded-[1px] bg-current opacity-80" />
                </span>
                {{ count }}
            </button>
        </template>
        </div>
    </div>
</template>
