<script setup lang="ts">
/**
 * Dismissible status banner for theme admin screens.
 */
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-vue-next';
import { computed } from 'vue';

const props = withDefaults(
    defineProps<{
        variant?: 'success' | 'error' | 'warning' | 'info';
        title?: string;
        message: string;
        dismissible?: boolean;
    }>(),
    {
        variant: 'info',
        dismissible: true,
    },
);

const emit = defineEmits<{
    dismiss: [];
}>();

const Icon = computed(() => {
    switch (props.variant) {
        case 'success':
            return CheckCircle2;
        case 'error':
            return XCircle;
        case 'warning':
            return AlertTriangle;
        default:
            return Info;
    }
});

const shellClass = computed(() => {
    switch (props.variant) {
        case 'success':
            return 'border-emerald-200 bg-emerald-50 text-emerald-950';
        case 'error':
            return 'border-red-200 bg-red-50 text-red-950';
        case 'warning':
            return 'border-amber-200 bg-amber-50 text-amber-950';
        default:
            return 'border-violet-200 bg-[#f7f2ff] text-[#2a1848]';
    }
});

const iconClass = computed(() => {
    switch (props.variant) {
        case 'success':
            return 'text-emerald-600';
        case 'error':
            return 'text-red-600';
        case 'warning':
            return 'text-amber-600';
        default:
            return 'text-violet-700';
    }
});

const titleClass = computed(() => {
    switch (props.variant) {
        case 'success':
            return 'text-emerald-900';
        case 'error':
            return 'text-red-900';
        case 'warning':
            return 'text-amber-950';
        default:
            return 'text-[#1d1333]';
    }
});

const bodyClass = computed(() => {
    switch (props.variant) {
        case 'success':
            return 'text-emerald-800/90';
        case 'error':
            return 'text-red-800/90';
        case 'warning':
            return 'text-amber-900/90';
        default:
            return 'text-[#3d2f5c]/90';
    }
});
</script>

<template>
    <div
        class="flex items-start gap-3 rounded-[12px] border px-4 py-3 shadow-[0_1px_2px_rgba(23,22,38,0.04)]"
        :class="shellClass"
        :role="variant === 'error' ? 'alert' : 'status'"
    >
        <component :is="Icon" class="mt-0.5 size-5 shrink-0" :class="iconClass" aria-hidden="true" />
        <div class="min-w-0 flex-1">
            <p v-if="title" class="text-[13px] font-semibold leading-5" :class="titleClass">{{ title }}</p>
            <p class="text-[13px] leading-5" :class="[bodyClass, title ? 'mt-0.5' : '']">{{ message }}</p>
            <div v-if="$slots.default" class="mt-2">
                <slot />
            </div>
        </div>
        <button
            v-if="dismissible"
            type="button"
            class="grid size-7 shrink-0 place-items-center rounded-md opacity-70 transition hover:bg-black/5 hover:opacity-100"
            aria-label="Dismiss"
            @click="emit('dismiss')"
        >
            <X class="size-4" />
        </button>
    </div>
</template>
