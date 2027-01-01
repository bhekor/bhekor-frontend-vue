<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import MediaPicker from '@/components/media/MediaPicker.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { FieldDefinition } from '@/types/content';
import type { ContentMediaAssociation } from '@/types/media';
import { computed, ref } from 'vue';

const props = defineProps<{
    definitions: FieldDefinition[];
    modelValue: Record<string, unknown>;
    errors?: Record<string, string>;
    disabled?: boolean;
    /** Hide the built-in heading when the parent supplies its own section title. */
    bare?: boolean;
}>();

const emit = defineEmits<{
    'update:modelValue': [value: Record<string, unknown>];
}>();

const mediaOpen = ref(false);
const mediaFieldKey = ref<string | null>(null);

const ordered = computed(() => [...props.definitions].sort((a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label)));

const grouped = computed(() => {
    const map = new Map<string, FieldDefinition[]>();
    for (const field of ordered.value) {
        const group = field.group?.trim() || 'Fields';
        const list = map.get(group) ?? [];
        list.push(field);
        map.set(group, list);
    }
    return [...map.entries()];
});

function setField(key: string, value: unknown) {
    emit('update:modelValue', {
        ...props.modelValue,
        [key]: value,
    });
}

function fieldError(key: string): string | undefined {
    return props.errors?.[`fields.${key}`] ?? props.errors?.[key];
}

function choices(field: FieldDefinition): string[] {
    const settings = field.settings as { choices?: string[] } | undefined;
    return Array.isArray(settings?.choices) ? settings.choices : [];
}

function jsonDisplay(value: unknown): string {
    if (typeof value === 'string') {
        return value;
    }
    try {
        return JSON.stringify(value ?? {}, null, 2);
    } catch {
        return '';
    }
}

function onJsonInput(key: string, raw: string | number) {
    const text = String(raw);
    try {
        setField(key, JSON.parse(text));
    } catch {
        setField(key, text);
    }
}

function openMedia(key: string) {
    mediaFieldKey.value = key;
    mediaOpen.value = true;
}

function onMediaConfirm(items: ContentMediaAssociation[]) {
    mediaOpen.value = false;
    if (!mediaFieldKey.value) {
        return;
    }
    setField(mediaFieldKey.value, items[0]?.id ?? null);
}
</script>

<template>
    <div v-if="ordered.length" class="space-y-6">
        <div v-if="!bare">
            <h3 class="text-sm font-medium">Custom fields</h3>
            <p class="text-sm text-muted-foreground">Fields defined for this content type.</p>
        </div>

        <section v-for="[groupName, fields] in grouped" :key="groupName" class="space-y-5">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{{ groupName }}</h4>

            <div v-for="field in fields" :key="field.key" class="grid gap-2">
                <Label :for="`field-${field.key}`">
                    {{ field.label }}
                    <span v-if="field.required" class="text-destructive">*</span>
                </Label>
                <p v-if="field.help_text" class="text-xs text-muted-foreground">{{ field.help_text }}</p>

                <Input
                    v-if="field.data_type === 'text' || field.data_type === 'email' || field.data_type === 'url'"
                    :id="`field-${field.key}`"
                    :type="field.data_type === 'email' ? 'email' : field.data_type === 'url' ? 'url' : 'text'"
                    :model-value="(modelValue[field.key] as string | number | undefined) ?? ''"
                    :disabled="disabled"
                    @update:model-value="setField(field.key, $event)"
                />

                <Textarea
                    v-else-if="field.data_type === 'long_text'"
                    :id="`field-${field.key}`"
                    :rows="5"
                    :model-value="(modelValue[field.key] as string | number | undefined) ?? ''"
                    :disabled="disabled"
                    @update:model-value="setField(field.key, $event)"
                />

                <Input
                    v-else-if="field.data_type === 'integer' || field.data_type === 'decimal'"
                    :id="`field-${field.key}`"
                    type="number"
                    :step="field.data_type === 'integer' ? '1' : 'any'"
                    :model-value="(modelValue[field.key] as string | number | undefined) ?? ''"
                    :disabled="disabled"
                    @update:model-value="
                        setField(
                            field.key,
                            $event === '' ? null : field.data_type === 'integer' ? Number.parseInt(String($event), 10) : Number($event),
                        )
                    "
                />

                <div v-else-if="field.data_type === 'boolean'" class="flex items-center gap-2">
                    <Checkbox
                        :id="`field-${field.key}`"
                        :checked="Boolean(modelValue[field.key])"
                        :disabled="disabled"
                        @update:checked="setField(field.key, Boolean($event))"
                    />
                    <Label :for="`field-${field.key}`" class="font-normal text-muted-foreground">Enabled</Label>
                </div>

                <Input
                    v-else-if="field.data_type === 'date'"
                    :id="`field-${field.key}`"
                    type="date"
                    :model-value="(modelValue[field.key] as string | number | undefined) ?? ''"
                    :disabled="disabled"
                    @update:model-value="setField(field.key, $event)"
                />

                <select
                    v-else-if="field.data_type === 'select'"
                    :id="`field-${field.key}`"
                    class="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    :value="(modelValue[field.key] as string | undefined) ?? ''"
                    :disabled="disabled"
                    @change="setField(field.key, ($event.target as HTMLSelectElement).value || null)"
                >
                    <option value="">Select…</option>
                    <option v-for="choice in choices(field)" :key="choice" :value="choice">{{ choice }}</option>
                </select>

                <div v-else-if="field.data_type === 'media'" class="flex flex-wrap items-center gap-2">
                    <code class="text-xs text-muted-foreground">{{ (modelValue[field.key] as string) || 'No media' }}</code>
                    <Button type="button" size="sm" variant="outline" :disabled="disabled" @click="openMedia(field.key)">Choose media</Button>
                    <Button
                        v-if="modelValue[field.key]"
                        type="button"
                        size="sm"
                        variant="ghost"
                        :disabled="disabled"
                        @click="setField(field.key, null)"
                    >
                        Clear
                    </Button>
                </div>

                <Textarea
                    v-else-if="field.data_type === 'json'"
                    :id="`field-${field.key}`"
                    :rows="6"
                    class="font-mono text-xs"
                    :model-value="jsonDisplay(modelValue[field.key])"
                    :disabled="disabled"
                    @update:model-value="onJsonInput(field.key, $event)"
                />

                <Input
                    v-else
                    :id="`field-${field.key}`"
                    :model-value="(modelValue[field.key] as string | number | undefined) ?? ''"
                    :disabled="disabled"
                    @update:model-value="setField(field.key, $event)"
                />

                <InputError :message="fieldError(field.key)" />
            </div>
        </section>

        <MediaPicker :open="mediaOpen" :multiple="false" @update:open="mediaOpen = $event" @confirm="onMediaConfirm" />
    </div>
</template>
