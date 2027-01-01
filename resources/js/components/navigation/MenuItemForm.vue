<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import ContentPicker from '@/components/navigation/ContentPicker.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { CreateMenuItemPayload, MenuItemNode, MenuItemType } from '@/types/navigation';
import { computed, ref, watch } from 'vue';

const props = defineProps<{
    initial?: MenuItemNode | null;
    parentOptions: Array<{ id: string; label: string; depth: number }>;
    saving?: boolean;
    errors?: Record<string, string>;
}>();

const emit = defineEmits<{
    submit: [payload: CreateMenuItemPayload];
    cancel: [];
}>();

const form = ref({
    label: '',
    type: 'custom' as MenuItemType,
    parent_id: '' as string,
    content_id: null as string | null,
    term_id: null as string | null,
    url: '',
    target: '_self',
    css_class: '',
    is_enabled: true,
});

watch(
    () => props.initial,
    (value) => {
        if (!value) {
            form.value = {
                label: '',
                type: 'custom',
                parent_id: '',
                content_id: null,
                term_id: null,
                url: '',
                target: '_self',
                css_class: '',
                is_enabled: true,
            };
            return;
        }
        form.value = {
            label: value.label,
            type: value.type,
            parent_id: value.parent_id ?? '',
            content_id: value.content_id,
            term_id: value.term_id ?? null,
            url: value.url ?? '',
            target: value.target ?? '_self',
            css_class: value.css_class ?? '',
            is_enabled: value.is_enabled,
        };
    },
    { immediate: true },
);

const excludedParentIds = computed(() => {
    if (!props.initial) {
        return new Set<string>();
    }
    return new Set([props.initial.id]);
});

const filteredParents = computed(() => props.parentOptions.filter((option) => !excludedParentIds.value.has(option.id)));

function submit() {
    const payload: CreateMenuItemPayload = {
        label: form.value.label,
        type: form.value.type,
        parent_id: form.value.parent_id || null,
        target: form.value.target || null,
        css_class: form.value.css_class || null,
        is_enabled: form.value.is_enabled,
    };

    if (form.value.type === 'content') {
        payload.content_id = form.value.content_id;
    } else if (form.value.type === 'taxonomy') {
        payload.term_id = form.value.term_id;
    } else {
        payload.url = form.value.url;
    }

    emit('submit', payload);
}
</script>

<template>
    <form class="space-y-4" @submit.prevent="submit">
        <div class="grid gap-4 md:grid-cols-2">
            <div class="grid gap-2">
                <Label for="item-label">Label</Label>
                <Input id="item-label" v-model="form.label" required />
                <InputError :message="errors?.label" />
            </div>
            <div class="grid gap-2">
                <Label for="item-type">Type</Label>
                <select id="item-type" v-model="form.type" class="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="content">Internal content</option>
                    <option value="taxonomy">Taxonomy term</option>
                    <option value="external">External URL</option>
                    <option value="custom">Custom URL</option>
                </select>
                <InputError :message="errors?.type" />
            </div>
        </div>

        <div class="grid gap-2">
            <Label for="item-parent">Parent</Label>
            <select id="item-parent" v-model="form.parent_id" class="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Top level</option>
                <option v-for="option in filteredParents" :key="option.id" :value="option.id">
                    {{ '—'.repeat(option.depth) }} {{ option.label }}
                </option>
            </select>
            <InputError :message="errors?.parent_id" />
        </div>

        <div v-if="form.type === 'content'" class="space-y-2">
            <Label>Content</Label>
            <ContentPicker v-model="form.content_id" />
            <InputError :message="errors?.content_id" />
        </div>

        <div v-else-if="form.type === 'taxonomy'" class="grid gap-2">
            <Label for="item-term">Term UUID</Label>
            <Input
                id="item-term"
                :model-value="form.term_id ?? ''"
                placeholder="Term public UUID"
                required
                @update:model-value="form.term_id = String($event || '') || null"
            />
            <p class="text-xs text-muted-foreground">Use a published taxonomy term UUID from Taxonomies.</p>
            <InputError :message="errors?.term_id" />
        </div>

        <div v-else class="grid gap-2">
            <Label for="item-url">{{ form.type === 'external' ? 'External URL' : 'Custom URL / path' }}</Label>
            <Input id="item-url" v-model="form.url" :placeholder="form.type === 'external' ? 'https://example.com' : '/about'" required />
            <InputError :message="errors?.url" />
        </div>

        <div class="grid gap-4 md:grid-cols-2">
            <div class="grid gap-2">
                <Label for="item-target">Target</Label>
                <select id="item-target" v-model="form.target" class="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="_self">Same tab</option>
                    <option value="_blank">New tab</option>
                </select>
            </div>
            <div class="grid gap-2">
                <Label for="item-class">CSS class</Label>
                <Input id="item-class" v-model="form.css_class" />
            </div>
        </div>

        <label class="flex items-center gap-2 text-sm">
            <input v-model="form.is_enabled" type="checkbox" class="rounded border-input" />
            Enabled
        </label>

        <div class="flex gap-2">
            <Button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save item' }}</Button>
            <Button type="button" variant="outline" :disabled="saving" @click="emit('cancel')">Cancel</Button>
        </div>
    </form>
</template>
