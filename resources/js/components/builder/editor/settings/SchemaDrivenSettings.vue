<script setup lang="ts">
import FontFamilyPicker from '@/components/FontFamilyPicker.vue';
import MediaPicker from '@/components/media/MediaPicker.vue';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { ContentMediaAssociation } from '@/types/media';
import { computed, ref } from 'vue';

type JsonSchemaProperty = {
    type?: string;
    title?: string;
    description?: string;
    enum?: Array<string | number | boolean>;
    format?: string;
    'x-control'?: string;
    minimum?: number;
    maximum?: number;
};

const props = defineProps<{
    schema: Record<string, unknown>;
    settings: Record<string, unknown>;
    disabled?: boolean;
}>();

const emit = defineEmits<{
    updateSettings: [patch: Record<string, unknown>];
}>();

const mediaKey = ref<string | null>(null);
const pickerOpen = ref(false);

const properties = computed(() => {
    const schemaProps = (props.schema.properties ?? {}) as Record<string, JsonSchemaProperty>;
    return Object.entries(schemaProps).map(([key, property]) => ({
        key,
        property,
        control: resolveControl(property),
        label: property.title || key.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()),
        description: property.description || null,
    }));
});

function resolveControl(property: JsonSchemaProperty): string {
    if (property['x-control']) {
        return property['x-control'];
    }
    if (property.enum) {
        return 'select';
    }
    if (property.format === 'uri' || property.format === 'url') {
        return 'url';
    }
    if (property.format === 'uuid' || property.format === 'media') {
        return 'media';
    }
    if (property.type === 'boolean') {
        return 'boolean';
    }
    if (property.type === 'number' || property.type === 'integer') {
        return 'number';
    }
    if (property['x-control'] === 'textarea' || property.format === 'textarea') {
        return 'textarea';
    }
    return 'text';
}

function valueOf(key: string): unknown {
    return props.settings?.[key];
}

function onMediaConfirm(items: ContentMediaAssociation[]) {
    if (!mediaKey.value) {
        return;
    }
    const item = items[0];
    emit('updateSettings', { [mediaKey.value]: item?.id ?? null });
    mediaKey.value = null;
    pickerOpen.value = false;
}

function openMedia(key: string) {
    mediaKey.value = key;
    pickerOpen.value = true;
}

const mediaSelected = computed<ContentMediaAssociation[]>(() => {
    if (!mediaKey.value) {
        return [];
    }
    const id = valueOf(mediaKey.value);
    if (typeof id !== 'string' || !id) {
        return [];
    }
    return [{ id, role: 'attachment', sort_order: 0 }];
});
</script>

<template>
    <div class="space-y-3">
        <p v-if="properties.length === 0" class="text-sm text-muted-foreground">This widget has no configurable settings.</p>
        <div v-for="field in properties" :key="field.key" class="space-y-1">
            <Label class="text-xs">{{ field.label }}</Label>
            <p v-if="field.description" class="text-[11px] text-muted-foreground">{{ field.description }}</p>

            <Textarea
                v-if="field.control === 'textarea'"
                :rows="3"
                :aria-label="field.label"
                :model-value="String(valueOf(field.key) ?? '')"
                :disabled="disabled"
                @update:model-value="emit('updateSettings', { [field.key]: String($event) })"
            />

            <Input
                v-else-if="field.control === 'number'"
                class="h-8"
                type="number"
                :min="field.property.minimum"
                :max="field.property.maximum"
                :aria-label="field.label"
                :model-value="valueOf(field.key) == null ? '' : String(valueOf(field.key))"
                :disabled="disabled"
                @update:model-value="emit('updateSettings', { [field.key]: $event === '' ? null : Number($event) })"
            />

            <label v-else-if="field.control === 'boolean'" class="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    class="size-4 rounded border"
                    :checked="Boolean(valueOf(field.key))"
                    :disabled="disabled"
                    @change="emit('updateSettings', { [field.key]: ($event.target as HTMLInputElement).checked })"
                />
                Enabled
            </label>

            <select
                v-else-if="field.control === 'select'"
                class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                :disabled="disabled"
                :aria-label="field.label"
                :value="String(valueOf(field.key) ?? '')"
                @change="emit('updateSettings', { [field.key]: ($event.target as HTMLSelectElement).value })"
            >
                <option v-for="option in field.property.enum ?? []" :key="String(option)" :value="String(option)">
                    {{ option }}
                </option>
            </select>

            <Input
                v-else-if="field.control === 'color'"
                class="h-8"
                type="color"
                :aria-label="field.label"
                :model-value="String(valueOf(field.key) ?? '#000000')"
                :disabled="disabled"
                @update:model-value="emit('updateSettings', { [field.key]: String($event) })"
            />

            <div v-else-if="field.control === 'media'" class="space-y-1">
                <p class="font-mono text-[11px] text-muted-foreground">{{ valueOf(field.key) || 'No media selected' }}</p>
                <button
                    type="button"
                    class="text-xs text-primary underline-offset-2 hover:underline"
                    :disabled="disabled"
                    @click="openMedia(field.key)"
                >
                    Choose media
                </button>
            </div>

            <FontFamilyPicker
                v-else-if="/^font[-_]?family$/i.test(field.key)"
                class="h-8 w-full rounded-md border border-input px-2 text-sm"
                :aria-label="field.label"
                :model-value="String(valueOf(field.key) ?? '')"
                :disabled="disabled"
                @update:model-value="emit('updateSettings', { [field.key]: $event })"
            />
            <Input
                v-else
                class="h-8"
                :type="field.control === 'url' ? 'url' : 'text'"
                :aria-label="field.label"
                :model-value="String(valueOf(field.key) ?? '')"
                :disabled="disabled"
                @update:model-value="emit('updateSettings', { [field.key]: String($event) })"
            />
        </div>

        <MediaPicker v-model:open="pickerOpen" :selected="mediaSelected" :multiple="false" @confirm="onMediaConfirm" />
    </div>
</template>
