<script setup lang="ts">
import MediaPicker from '@/components/media/MediaPicker.vue';
import MediaPreview from '@/components/media/MediaPreview.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import type { ContentMediaAssociation } from '@/types/media';
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from 'lucide-vue-next';
import { ref } from 'vue';

const props = defineProps<{
    modelValue: ContentMediaAssociation[];
    disabled?: boolean;
}>();

const emit = defineEmits<{
    'update:modelValue': [value: ContentMediaAssociation[]];
}>();

const { canViewMedia } = useCmsPermissions();
const pickerOpen = ref(false);

function setItems(items: ContentMediaAssociation[]) {
    emit(
        'update:modelValue',
        items.map((item, index) => ({ ...item, sort_order: index })),
    );
}

function onConfirm(items: ContentMediaAssociation[]) {
    setItems(items);
}

function removeAt(index: number) {
    const next = [...props.modelValue];
    next.splice(index, 1);
    setItems(next);
}

function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= props.modelValue.length) {
        return;
    }
    const next = [...props.modelValue];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setItems(next);
}

function updateRole(index: number, role: string) {
    const next = props.modelValue.map((item, i) => (i === index ? { ...item, role: role || 'attachment' } : item));
    setItems(next);
}
</script>

<template>
    <section class="space-y-4">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <h3 class="text-sm font-medium">Media</h3>
                <p class="text-sm text-muted-foreground">Attach library media to this content. Removing an association does not delete the file.</p>
            </div>
            <Button v-if="canViewMedia" type="button" variant="secondary" size="sm" :disabled="disabled" @click="pickerOpen = true">
                <ImagePlus class="mr-1 size-4" />
                Add media
            </Button>
        </div>

        <p v-if="!canViewMedia" class="text-sm text-muted-foreground">You need <code class="text-xs">media.view</code> to browse and attach media.</p>

        <ul v-else-if="modelValue.length" class="space-y-3">
            <li
                v-for="(item, index) in modelValue"
                :key="`${item.id}-${index}`"
                class="flex flex-col gap-3 rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border sm:flex-row sm:items-center"
            >
                <MediaPreview
                    :item="{
                        id: item.id,
                        mime_type: item.mime_type || 'application/octet-stream',
                        category: (item.mime_type || '').startsWith('image/') ? 'image' : 'other',
                        title: item.title ?? null,
                        alt_text: null,
                        original_filename: item.title || item.id,
                    }"
                    class="size-16 shrink-0 rounded-md"
                />
                <div class="min-w-0 flex-1 space-y-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <p class="truncate text-sm font-medium">{{ item.title || item.id }}</p>
                        <span
                            v-if="item.visibility === 'private'"
                            class="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800"
                            title="Private media is not served on the public website."
                        >
                            Private — hidden on site
                        </span>
                    </div>
                    <div class="grid gap-2 sm:max-w-xs">
                        <Label :for="`media-role-${index}`" class="sr-only">Role</Label>
                        <Input
                            :id="`media-role-${index}`"
                            :model-value="item.role"
                            :disabled="disabled"
                            placeholder="Role (e.g. featured)"
                            @update:model-value="updateRole(index, String($event))"
                        />
                    </div>
                </div>
                <div class="flex shrink-0 gap-1">
                    <Button type="button" variant="ghost" size="sm" :disabled="disabled || index === 0" @click="move(index, -1)">
                        <ArrowUp class="size-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="sm" :disabled="disabled || index === modelValue.length - 1" @click="move(index, 1)">
                        <ArrowDown class="size-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="sm" class="text-destructive" :disabled="disabled" @click="removeAt(index)">
                        <Trash2 class="size-4" />
                    </Button>
                </div>
            </li>
        </ul>

        <p v-else-if="canViewMedia" class="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            No media attached yet.
        </p>

        <MediaPicker v-model:open="pickerOpen" :selected="modelValue" multiple @confirm="onConfirm" />
    </section>
</template>
