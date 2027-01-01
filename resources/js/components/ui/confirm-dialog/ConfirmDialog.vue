<script setup lang="ts">
/**
 * Confirmation dialog built on the shared Dialog primitives.
 * Use for destructive or irreversible actions across admin pages.
 */
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { computed } from 'vue';

const props = withDefaults(
    defineProps<{
        open: boolean;
        title?: string;
        description?: string;
        confirmLabel?: string;
        cancelLabel?: string;
        variant?: 'default' | 'destructive';
        loading?: boolean;
    }>(),
    {
        title: 'Are you sure?',
        description: 'This action cannot be undone.',
        confirmLabel: 'Confirm',
        cancelLabel: 'Cancel',
        variant: 'default',
        loading: false,
    },
);

const emit = defineEmits<{
    'update:open': [open: boolean];
    confirm: [];
    cancel: [];
}>();

const confirmClass = computed(() =>
    props.variant === 'destructive'
        ? 'bg-red-600 text-white hover:bg-red-700'
        : 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white hover:from-[#9548f4] hover:to-[#7429e7]',
);

function setOpen(open: boolean) {
    emit('update:open', open);
}

function onCancel() {
    emit('cancel');
    setOpen(false);
}

function onConfirm() {
    if (props.loading) {
        return;
    }
    emit('confirm');
}
</script>

<template>
    <Dialog :open="open" @update:open="setOpen">
        <DialogContent class="rounded-[13px] border-[#e5e1ed] sm:max-w-md">
            <DialogHeader>
                <DialogTitle class="text-[#171626]">{{ title }}</DialogTitle>
                <DialogDescription class="text-slate-600">
                    <slot>{{ description }}</slot>
                </DialogDescription>
            </DialogHeader>
            <DialogFooter class="gap-2 sm:justify-end">
                <Button type="button" variant="outline" class="rounded-[10px] border-[#d9d5e7]" :disabled="loading" @click="onCancel">
                    {{ cancelLabel }}
                </Button>
                <Button type="button" class="rounded-[10px] shadow-none" :class="confirmClass" :disabled="loading" @click="onConfirm">
                    {{ loading ? 'Working…' : confirmLabel }}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
