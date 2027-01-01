<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { slugify } from '@/lib/slug';
import { ref, watch } from 'vue';

const props = defineProps<{
    mode: 'create' | 'edit';
    initial?: { key: string; name: string; description: string | null };
    systemLocked?: boolean;
    saving?: boolean;
    errors?: Record<string, string>;
}>();

const emit = defineEmits<{
    submit: [payload: { key: string; name: string; description: string | null }];
    cancel: [];
}>();

const form = ref({
    key: props.initial?.key ?? '',
    name: props.initial?.name ?? '',
    description: props.initial?.description ?? '',
});
const keyManual = ref(props.mode === 'edit');

watch(
    () => props.initial,
    (value) => {
        if (!value) {
            return;
        }
        form.value = {
            key: value.key,
            name: value.name,
            description: value.description ?? '',
        };
        keyManual.value = true;
    },
);

function onNameInput(value: string | number) {
    form.value.name = String(value);
    if (!keyManual.value && props.mode === 'create') {
        form.value.key = slugify(form.value.name).replace(/-/g, '_').slice(0, 64);
    }
}

function submit() {
    emit('submit', {
        key: form.value.key,
        name: form.value.name,
        description: form.value.description || null,
    });
}
</script>

<template>
    <form class="space-y-4" @submit.prevent="submit">
        <div class="grid gap-4 md:grid-cols-2">
            <div class="grid gap-2">
                <Label for="role-name">Name</Label>
                <Input id="role-name" :model-value="form.name" required @update:model-value="onNameInput" />
                <InputError :message="errors?.name" />
            </div>
            <div class="grid gap-2">
                <Label for="role-key">Key</Label>
                <Input id="role-key" v-model="form.key" :disabled="systemLocked || mode === 'edit'" required @update:model-value="keyManual = true" />
                <p v-if="systemLocked || mode === 'edit'" class="text-xs text-muted-foreground">
                    Role keys cannot be changed after creation{{ systemLocked ? ' for system roles' : '' }}.
                </p>
                <InputError :message="errors?.key" />
            </div>
        </div>
        <div class="grid gap-2">
            <Label for="role-description">Description</Label>
            <Textarea id="role-description" v-model="form.description" :rows="3" />
            <InputError :message="errors?.description" />
        </div>
        <div class="flex gap-2">
            <Button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save role' }}</Button>
            <Button type="button" variant="outline" :disabled="saving" @click="emit('cancel')">Cancel</Button>
        </div>
    </form>
</template>
