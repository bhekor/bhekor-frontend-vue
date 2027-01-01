<script setup lang="ts">
import { mediaFileUrl } from '@/lib/media-api';
import type { RichTextAlign, RichTextBlock, RichTextBlockType } from '@/types/richtext';
import {
    AlignCenter,
    AlignLeft,
    AlignRight,
    ChevronDown,
    ChevronUp,
    Code2,
    Columns2,
    Heading,
    Image as ImageIcon,
    List,
    ListOrdered,
    Minus,
    Quote,
    Trash2,
    Type,
} from 'lucide-vue-next';
import { computed, ref } from 'vue';

const props = defineProps<{
    block: RichTextBlock | null;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
}>();

const emit = defineEmits<{
    patch: [patch: Partial<RichTextBlock>];
    setLevel: [level: number];
    setListType: [type: 'bullet_list' | 'ordered_list'];
    setColumnCount: [count: number];
    replaceImage: [];
    moveUp: [];
    moveDown: [];
    remove: [];
}>();

const settingsOpen = ref(true);

const meta: Record<
    RichTextBlockType,
    { name: string; description: string; icon: typeof Type }
> = {
    paragraph: { name: 'Paragraph', description: 'Start with the building block of all narrative.', icon: Type },
    heading: { name: 'Heading', description: 'Introduce new sections and organize content.', icon: Heading },
    bullet_list: { name: 'List', description: 'Create a bulleted list.', icon: List },
    ordered_list: { name: 'Numbered list', description: 'Create an ordered list.', icon: ListOrdered },
    quote: { name: 'Quote', description: 'Give quoted text visual emphasis.', icon: Quote },
    code: { name: 'Code', description: 'Display code snippets that respect your spacing.', icon: Code2 },
    image: { name: 'Image', description: 'Insert an image to make a visual statement.', icon: ImageIcon },
    horizontal_rule: { name: 'Divider', description: 'Create a break between ideas.', icon: Minus },
    columns: { name: 'Columns', description: 'Add a block that displays content in multiple columns.', icon: Columns2 },
};

const current = computed(() => (props.block ? meta[props.block.type] : null));
const align = computed<RichTextAlign>(() => props.block?.align ?? (props.block?.type === 'image' ? 'center' : 'left'));
const headingLevel = computed(() => Math.min(6, Math.max(1, props.block?.level ?? 2)));
const columnCount = computed(() => props.block?.count ?? 2);
const showAlign = computed(() => {
    const type = props.block?.type;
    return type === 'paragraph' || type === 'heading' || type === 'quote' || type === 'image';
});
const imageUrl = computed(() => (props.block?.type === 'image' && props.block.media_id ? mediaFileUrl(props.block.media_id) : ''));
const imageWidth = computed(() => {
    const width = props.block?.width;
    return width && width >= 25 && width <= 100 ? width : 100;
});

const languages = [
    { value: '', label: 'Plain text' },
    { value: 'html', label: 'HTML' },
    { value: 'css', label: 'CSS' },
    { value: 'javascript', label: 'JavaScript' },
    { value: 'typescript', label: 'TypeScript' },
    { value: 'php', label: 'PHP' },
    { value: 'python', label: 'Python' },
    { value: 'json', label: 'JSON' },
    { value: 'sql', label: 'SQL' },
    { value: 'bash', label: 'Bash' },
];

const aligns: { value: RichTextAlign; label: string; icon: typeof AlignLeft }[] = [
    { value: 'left', label: 'Align left', icon: AlignLeft },
    { value: 'center', label: 'Align center', icon: AlignCenter },
    { value: 'right', label: 'Align right', icon: AlignRight },
];
</script>

<template>
    <div v-if="!block || !current" class="p-4">
        <h2 class="text-[14px] font-bold text-[#1B1730]">Block Settings</h2>
        <p class="mt-2 text-[13px] leading-5 text-[#6F6A80]">Select a block in the editor to change its settings.</p>
    </div>
    <div v-else class="divide-y divide-[#EEEBF4]">
        <div class="flex items-start gap-3 px-4 py-4">
            <span class="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-[#F3EDFF] text-[#7C3AED]">
                <component :is="current.icon" class="size-4 stroke-[1.75]" />
            </span>
            <div class="min-w-0">
                <h2 class="text-[14px] font-bold text-[#1B1730]">{{ current.name }}</h2>
                <p class="mt-0.5 text-[12px] leading-4 text-[#8A849B]">{{ current.description }}</p>
            </div>
        </div>

        <section>
            <button type="button" class="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold" @click="settingsOpen = !settingsOpen">
                Settings
                <ChevronDown class="ml-auto size-4 text-[#8B8699] transition" :class="settingsOpen ? 'rotate-180' : ''" />
            </button>
            <div v-if="settingsOpen" class="space-y-4 px-4 pb-4">
                <div v-if="showAlign">
                    <p class="mb-2 text-[12px] font-semibold text-[#6F6A80]">Alignment</p>
                    <div class="inline-flex rounded-lg border border-[#E6E1EE] bg-white p-0.5">
                        <button
                            v-for="item in aligns"
                            :key="item.value"
                            type="button"
                            class="grid size-8 place-items-center rounded-md text-[#3A3550] transition-colors hover:bg-[#F6F3FB]"
                            :class="align === item.value ? 'bg-[#F3EDFF] text-[#7C3AED]' : ''"
                            :aria-label="item.label"
                            :aria-pressed="align === item.value"
                            @click="emit('patch', { align: item.value })"
                        >
                            <component :is="item.icon" class="size-4 stroke-[1.75]" />
                        </button>
                    </div>
                </div>

                <div v-if="block.type === 'image'">
                    <div class="mb-2 flex items-center justify-between">
                        <p class="text-[12px] font-semibold text-[#6F6A80]">Width</p>
                        <span class="text-[12px] font-semibold tabular-nums text-[#7C3AED]">{{ imageWidth }}%</span>
                    </div>
                    <div class="grid grid-cols-4 gap-1">
                        <button
                            v-for="size in [25, 50, 75, 100]"
                            :key="size"
                            type="button"
                            class="h-8 rounded-md border text-[12px] font-semibold"
                            :class="
                                imageWidth === size
                                    ? 'border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]'
                                    : 'border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]'
                            "
                            @click="emit('patch', { width: size })"
                        >
                            {{ size }}%
                        </button>
                    </div>
                    <input
                        type="range"
                        min="25"
                        max="100"
                        step="5"
                        aria-label="Image width"
                        class="mt-3 block h-2 w-full cursor-pointer appearance-none rounded-full bg-[#E6E1EE] accent-[#7C3AED]"
                        :value="imageWidth"
                        @input="emit('patch', { width: Number(($event.target as HTMLInputElement).value) })"
                    />
                </div>

                <div v-if="block.type === 'heading'">
                    <p class="mb-2 text-[12px] font-semibold text-[#6F6A80]">Level</p>
                    <div class="grid grid-cols-6 gap-1">
                        <button
                            v-for="level in [1, 2, 3, 4, 5, 6]"
                            :key="level"
                            type="button"
                            class="h-8 rounded-md border text-[12px] font-semibold transition-colors"
                            :class="
                                headingLevel === level
                                    ? 'border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]'
                                    : 'border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]'
                            "
                            @click="emit('setLevel', level)"
                        >
                            H{{ level }}
                        </button>
                    </div>
                </div>

                <div v-if="block.type === 'bullet_list' || block.type === 'ordered_list'">
                    <p class="mb-2 text-[12px] font-semibold text-[#6F6A80]">List style</p>
                    <div class="grid grid-cols-2 gap-1">
                        <button
                            type="button"
                            class="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border text-[12px] font-semibold"
                            :class="
                                block.type === 'bullet_list'
                                    ? 'border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]'
                                    : 'border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]'
                            "
                            @click="emit('setListType', 'bullet_list')"
                        >
                            <List class="size-4 stroke-[1.75]" />
                            Bulleted
                        </button>
                        <button
                            type="button"
                            class="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border text-[12px] font-semibold"
                            :class="
                                block.type === 'ordered_list'
                                    ? 'border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]'
                                    : 'border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]'
                            "
                            @click="emit('setListType', 'ordered_list')"
                        >
                            <ListOrdered class="size-4 stroke-[1.75]" />
                            Numbered
                        </button>
                    </div>
                </div>

                <div v-if="block.type === 'code'">
                    <label class="mb-2 block text-[12px] font-semibold text-[#6F6A80]" for="block-language">Language</label>
                    <div class="relative">
                        <select
                            id="block-language"
                            class="h-8 w-full appearance-none rounded-md border border-[#E6E1EE] bg-white px-2 pr-7 text-[12px] outline-none"
                            :value="block.language ?? ''"
                            @change="emit('patch', { language: ($event.target as HTMLSelectElement).value || null })"
                        >
                            <option v-for="lang in languages" :key="lang.value" :value="lang.value">{{ lang.label }}</option>
                        </select>
                        <ChevronDown class="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-[#8B8699]" />
                    </div>
                </div>

                <div v-if="block.type === 'columns'">
                    <p class="mb-2 text-[12px] font-semibold text-[#6F6A80]">Columns</p>
                    <div class="grid grid-cols-3 gap-1">
                        <button
                            v-for="count in [2, 3, 4]"
                            :key="count"
                            type="button"
                            class="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border text-[12px] font-semibold"
                            :class="
                                columnCount === count
                                    ? 'border-[#C4B5FD] bg-[#F3EDFF] text-[#7C3AED]'
                                    : 'border-[#E6E1EE] bg-white text-[#3A3550] hover:bg-[#F6F3FB]'
                            "
                            :aria-label="`${count} columns`"
                            @click="emit('setColumnCount', count)"
                        >
                            <span class="flex h-3.5 items-stretch gap-px">
                                <span v-for="n in count" :key="n" class="w-[5px] rounded-[1px] bg-current opacity-80" />
                            </span>
                            {{ count }}
                        </button>
                    </div>
                </div>

                <div v-if="block.type === 'image'" class="space-y-3">
                    <div v-if="imageUrl" class="overflow-hidden rounded-xl border border-[#E6E1EE] bg-[#F8F6FC]">
                        <img :src="imageUrl" :alt="block.alt || ''" class="max-h-36 w-full object-cover" />
                    </div>
                    <button
                        type="button"
                        class="inline-flex h-8 items-center rounded-lg border border-[#DDD6EE] bg-white px-3 text-[12px] font-semibold text-[#4B445F] hover:bg-[#F6F3FB]"
                        @click="emit('replaceImage')"
                    >
                        {{ block.media_id ? 'Replace image' : 'Select image' }}
                    </button>
                    <div>
                        <label class="mb-1.5 block text-[12px] font-semibold text-[#6F6A80]" for="block-alt">Alt text</label>
                        <input
                            id="block-alt"
                            :value="block.alt || ''"
                            class="h-8 w-full rounded-md border border-[#E6E1EE] bg-white px-2 text-[12px] outline-none"
                            placeholder="Describe the image"
                            @input="emit('patch', { alt: ($event.target as HTMLInputElement).value })"
                        />
                        <p class="mt-1 text-[11px] leading-4 text-[#8A849B]">Describe the purpose of the image. Leave empty if the image is decorative.</p>
                    </div>
                </div>

                <p v-if="block.type === 'horizontal_rule'" class="text-[13px] leading-5 text-[#6F6A80]">
                    The divider has no extra settings. Use it to separate sections of content.
                </p>
            </div>
        </section>

        <div class="flex flex-wrap items-center gap-1 px-4 py-3">
            <button
                type="button"
                class="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] font-semibold text-[#3A3550] hover:bg-[#F6F3FB] disabled:opacity-30"
                :disabled="!canMoveUp"
                @click="emit('moveUp')"
            >
                <ChevronUp class="size-3.5" />
                Move up
            </button>
            <button
                type="button"
                class="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] font-semibold text-[#3A3550] hover:bg-[#F6F3FB] disabled:opacity-30"
                :disabled="!canMoveDown"
                @click="emit('moveDown')"
            >
                <ChevronDown class="size-3.5" />
                Move down
            </button>
            <button
                type="button"
                class="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] font-semibold text-[#B42318] hover:bg-[#FDECEC]"
                @click="emit('remove')"
            >
                <Trash2 class="size-3.5" />
                Remove
            </button>
        </div>
    </div>
</template>
