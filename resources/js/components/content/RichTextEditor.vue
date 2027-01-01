<script setup lang="ts">
import MediaPicker from '@/components/media/MediaPicker.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { ContentMediaAssociation } from '@/types/media';
import { emptyRichTextDocument, ensureRichTextDocument, type RichTextAlign, type RichTextBlock, type RichTextDocument } from '@/types/richtext';
import { computed, ref, watch } from 'vue';

const props = defineProps<{
    modelValue: RichTextDocument | null | undefined;
    disabled?: boolean;
}>();

const emit = defineEmits<{
    'update:modelValue': [value: RichTextDocument];
}>();

const doc = ref<RichTextDocument>(ensureRichTextDocument(props.modelValue ?? emptyRichTextDocument()));
const mediaOpen = ref(false);
const imageBlockIndex = ref<number | null>(null);

watch(
    () => props.modelValue,
    (value) => {
        doc.value = ensureRichTextDocument(value ?? emptyRichTextDocument());
    },
    { deep: true },
);

function commit() {
    emit('update:modelValue', {
        format: 'bhekor-richtext',
        version: 1,
        blocks: doc.value.blocks.map((block) => ({ ...block })),
    });
}

function updateBlock(index: number, patch: Partial<RichTextBlock>) {
    const blocks = [...doc.value.blocks];
    blocks[index] = { ...blocks[index], ...patch };
    doc.value = { ...doc.value, blocks };
    commit();
}

function addBlock(type: RichTextBlock['type'], after = doc.value.blocks.length - 1) {
    const block: RichTextBlock =
        type === 'heading'
            ? { type, level: 2, text: '', align: 'left' }
            : type === 'bullet_list' || type === 'ordered_list'
              ? { type, items: [''] }
              : type === 'image'
                ? { type, media_id: '', alt: '', align: 'center' }
                : type === 'horizontal_rule'
                  ? { type }
                  : type === 'code'
                    ? { type, text: '', language: null }
                    : { type, text: '', align: 'left' };

    const blocks = [...doc.value.blocks];
    blocks.splice(after + 1, 0, block);
    doc.value = { ...doc.value, blocks };
    commit();
}

function removeBlock(index: number) {
    if (doc.value.blocks.length <= 1) {
        doc.value = emptyRichTextDocument();
        commit();
        return;
    }
    const blocks = doc.value.blocks.filter((_, i) => i !== index);
    doc.value = { ...doc.value, blocks };
    commit();
}

function moveBlock(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= doc.value.blocks.length) {
        return;
    }
    const blocks = [...doc.value.blocks];
    const [item] = blocks.splice(index, 1);
    blocks.splice(target, 0, item);
    doc.value = { ...doc.value, blocks };
    commit();
}

function wrapSelection(index: number, prefix: string, suffix = prefix) {
    const block = doc.value.blocks[index];
    if (!block || block.text === undefined) {
        return;
    }
    updateBlock(index, { text: `${prefix}${block.text || ''}${suffix}` });
}

function setAlign(index: number, align: RichTextAlign) {
    updateBlock(index, { align });
}

function listText(block: RichTextBlock): string {
    return (block.items ?? []).join('\n');
}

function onListInput(index: number, raw: string | number) {
    const items = String(raw)
        .split('\n')
        .map((line) => line.trimEnd());
    updateBlock(index, { items });
}

function openImagePicker(index: number) {
    imageBlockIndex.value = index;
    mediaOpen.value = true;
}

function onMediaConfirm(items: ContentMediaAssociation[]) {
    const index = imageBlockIndex.value;
    mediaOpen.value = false;
    if (index === null || !items[0]) {
        return;
    }
    updateBlock(index, { media_id: items[0].id, alt: items[0].title || '' });
}

const blockTypes = computed(() => [
    { type: 'paragraph' as const, label: 'Paragraph' },
    { type: 'heading' as const, label: 'Heading' },
    { type: 'bullet_list' as const, label: 'Bulleted list' },
    { type: 'ordered_list' as const, label: 'Numbered list' },
    { type: 'quote' as const, label: 'Quote' },
    { type: 'code' as const, label: 'Code' },
    { type: 'image' as const, label: 'Image' },
    { type: 'horizontal_rule' as const, label: 'Divider' },
]);
</script>

<template>
    <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
                <h3 class="text-sm font-medium">Body</h3>
                <p class="text-xs text-muted-foreground">
                    Structured blocks with limited inline markup: <code>**bold**</code>, <code>*italic*</code>, <code>[label](https://url)</code>.
                </p>
            </div>
            <div class="flex flex-wrap gap-1">
                <Button
                    v-for="option in blockTypes"
                    :key="option.type"
                    type="button"
                    size="sm"
                    variant="outline"
                    :disabled="disabled"
                    @click="addBlock(option.type)"
                >
                    + {{ option.label }}
                </Button>
            </div>
        </div>

        <div
            v-for="(block, index) in doc.blocks"
            :key="index"
            class="space-y-2 rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border"
        >
            <div class="flex flex-wrap items-center justify-between gap-2">
                <Label class="text-xs uppercase tracking-wide text-muted-foreground">{{ block.type.replace('_', ' ') }}</Label>
                <div class="flex flex-wrap gap-1">
                    <Button type="button" size="sm" variant="ghost" :disabled="disabled" @click="moveBlock(index, -1)">↑</Button>
                    <Button type="button" size="sm" variant="ghost" :disabled="disabled" @click="moveBlock(index, 1)">↓</Button>
                    <Button type="button" size="sm" variant="ghost" class="text-destructive" :disabled="disabled" @click="removeBlock(index)">
                        Remove
                    </Button>
                </div>
            </div>

            <div v-if="block.type === 'heading'" class="flex flex-wrap gap-2">
                <select
                    class="flex h-9 rounded-md border border-input bg-background px-2 text-sm"
                    :value="block.level ?? 2"
                    :disabled="disabled"
                    @change="updateBlock(index, { level: Number(($event.target as HTMLSelectElement).value) })"
                >
                    <option :value="1">H1</option>
                    <option :value="2">H2</option>
                    <option :value="3">H3</option>
                    <option :value="4">H4</option>
                </select>
            </div>

            <div v-if="block.type === 'paragraph' || block.type === 'heading' || block.type === 'quote'" class="flex flex-wrap gap-1">
                <Button type="button" size="sm" variant="secondary" :disabled="disabled" @click="wrapSelection(index, '**')">Bold</Button>
                <Button type="button" size="sm" variant="secondary" :disabled="disabled" @click="wrapSelection(index, '*')">Italic</Button>
                <Button type="button" size="sm" variant="secondary" :disabled="disabled" @click="wrapSelection(index, '[', '](https://)')">
                    Link
                </Button>
                <Button type="button" size="sm" variant="outline" :disabled="disabled" @click="setAlign(index, 'left')">Left</Button>
                <Button type="button" size="sm" variant="outline" :disabled="disabled" @click="setAlign(index, 'center')">Center</Button>
                <Button type="button" size="sm" variant="outline" :disabled="disabled" @click="setAlign(index, 'right')">Right</Button>
            </div>

            <Textarea
                v-if="block.type === 'paragraph' || block.type === 'heading' || block.type === 'quote' || block.type === 'code'"
                :rows="block.type === 'code' ? 6 : block.type === 'heading' ? 2 : 4"
                :class="block.type === 'code' ? 'font-mono text-sm' : ''"
                :model-value="block.text ?? ''"
                :disabled="disabled"
                @update:model-value="updateBlock(index, { text: String($event) })"
            />

            <Textarea
                v-else-if="block.type === 'bullet_list' || block.type === 'ordered_list'"
                :rows="4"
                :model-value="listText(block)"
                :disabled="disabled"
                placeholder="One item per line"
                @update:model-value="onListInput(index, $event)"
            />

            <div v-else-if="block.type === 'image'" class="space-y-2">
                <p class="text-sm text-muted-foreground">
                    Media: <code class="text-xs">{{ block.media_id || 'none selected' }}</code>
                </p>
                <Input
                    :model-value="block.alt ?? ''"
                    placeholder="Alt text"
                    :disabled="disabled"
                    @update:model-value="updateBlock(index, { alt: String($event) })"
                />
                <Button type="button" size="sm" variant="outline" :disabled="disabled" @click="openImagePicker(index)">Choose image</Button>
            </div>

            <p v-else-if="block.type === 'horizontal_rule'" class="text-sm text-muted-foreground">Horizontal rule</p>
        </div>

        <MediaPicker :open="mediaOpen" :multiple="false" @update:open="mediaOpen = $event" @confirm="onMediaConfirm" />
    </div>
</template>
