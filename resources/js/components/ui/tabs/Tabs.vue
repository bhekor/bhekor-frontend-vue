<script setup lang="ts">
/**
 * Segmented tabs control used by admin list screens (Posts-style).
 * Fully controlled via `modelValue`; optional count badges per tab.
 */
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

export interface TabItem {
    key: string;
    label: string;
    count?: number | string;
    disabled?: boolean;
}

const props = withDefaults(
    defineProps<{
        modelValue: string;
        items: TabItem[];
        class?: HTMLAttributes['class'];
        tabClass?: HTMLAttributes['class'];
    }>(),
    {
        items: () => [],
    },
);

const emit = defineEmits<{
    'update:modelValue': [value: string];
    change: [value: string];
}>();

function select(key: string, disabled?: boolean) {
    if (disabled || key === props.modelValue) {
        return;
    }
    emit('update:modelValue', key);
    emit('change', key);
}
</script>

<template>
    <nav
        role="tablist"
        :class="
            cn(
                'flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[12px] border border-[#e3dfec]/75 bg-white p-0.5',
                props.class,
            )
        "
    >
        <button
            v-for="item in items"
            :key="item.key"
            type="button"
            role="tab"
            :aria-selected="modelValue === item.key"
            :disabled="item.disabled"
            :class="
                cn(
                    'flex h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                    modelValue === item.key
                        ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white'
                        : 'text-slate-800 hover:bg-violet-50',
                    props.tabClass,
                )
            "
            @click="select(item.key, item.disabled)"
        >
            {{ item.label }}
            <span
                v-if="item.count !== undefined"
                class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                :class="modelValue === item.key ? 'bg-white/15 text-white' : 'bg-[#f0eef5] text-slate-700'"
            >
                {{ item.count }}
            </span>
        </button>
    </nav>
</template>
