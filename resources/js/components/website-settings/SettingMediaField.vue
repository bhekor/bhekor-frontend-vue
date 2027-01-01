<script setup lang="ts">
import MediaPicker from '@/components/media/MediaPicker.vue';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { mediaFileUrl } from '@/lib/media-api';
import type { ContentMediaAssociation } from '@/types/media';
import type { SettingMediaSummary } from '@/types/settings';
import { computed, ref } from 'vue';

const props = defineProps<{
    label: string;
    description?: string | null;
    modelValue: string | null;
    media?: SettingMediaSummary | null;
    disabled?: boolean;
}>();

const emit = defineEmits<{
    'update:modelValue': [value: string | null];
    'update:media': [value: SettingMediaSummary | null];
}>();

const pickerOpen = ref(false);

const selected = computed<ContentMediaAssociation[]>(() =>
    props.modelValue
        ? [
              {
                  id: props.modelValue,
                  role: 'attachment',
                  sort_order: 0,
                  mime_type: props.media?.mime_type,
                  title: props.media?.title ?? undefined,
              },
          ]
        : [],
);

function onConfirm(items: ContentMediaAssociation[]) {
    const item = items[0];
    if (!item) {
        emit('update:modelValue', null);
        emit('update:media', null);
        return;
    }
    emit('update:modelValue', item.id);
    emit('update:media', {
        id: item.id,
        title: item.title ?? null,
        mime_type: item.mime_type ?? 'application/octet-stream',
        category: 'image',
    });
    pickerOpen.value = false;
}

function clear() {
    emit('update:modelValue', null);
    emit('update:media', null);
}
</script>

<template>
    <div class="space-y-2">
        <Label>{{ label }}</Label>
        <p v-if="description" class="text-sm text-muted-foreground">{{ description }}</p>

        <div v-if="modelValue" class="flex items-start gap-4 rounded-md border p-3">
            <img :src="mediaFileUrl(modelValue)" :alt="media?.title || label" class="h-16 w-16 rounded bg-muted object-contain" />
            <div class="min-w-0 flex-1 space-y-2">
                <p class="truncate text-sm font-medium">{{ media?.title || modelValue }}</p>
                <div class="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" :disabled="disabled" @click="pickerOpen = true"> Change </Button>
                    <Button type="button" variant="ghost" size="sm" :disabled="disabled" @click="clear">Remove</Button>
                </div>
            </div>
        </div>

        <Button v-else type="button" variant="outline" :disabled="disabled" @click="pickerOpen = true">Select media</Button>

        <MediaPicker :open="pickerOpen" :multiple="false" :selected="selected" @update:open="pickerOpen = $event" @confirm="onConfirm" />
    </div>
</template>
