<script setup lang="ts">
/**
 * Custom admin select — trigger + styled panel (not a native OS <select>).
 * Matches Posts/Dashboard filter chrome; reusable across admin screens.
 *
 * Shared design-system primitive. Do not change root layout/focus defaults for one
 * page (e.g. Create Post) — that breaks Posts filters. See ../AGENTS.md and
 * .cursor/rules/shared-ui-primitives.mdc. Override via `class` / `contentClass`.
 */
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { Check, ChevronDown } from 'lucide-vue-next';
import { computed, type HTMLAttributes } from 'vue';

export interface SelectOption {
    label: string;
    value: string | number;
    disabled?: boolean;
}

const props = withDefaults(
    defineProps<{
        modelValue?: string | number | null;
        options?: SelectOption[];
        placeholder?: string;
        disabled?: boolean;
        id?: string;
        name?: string;
        ariaLabel?: string;
        class?: HTMLAttributes['class'];
        contentClass?: HTMLAttributes['class'];
        size?: 'default' | 'sm';
    }>(),
    {
        modelValue: '',
        options: () => [],
        placeholder: 'Select…',
        disabled: false,
        size: 'default',
    },
);

const emit = defineEmits<{
    'update:modelValue': [value: string];
    change: [value: string];
}>();

const stringValue = computed(() => String(props.modelValue ?? ''));

const selectedLabel = computed(() => {
    const match = props.options.find((option) => String(option.value) === stringValue.value);
    if (match) {
        return match.label;
    }
    return props.placeholder;
});

const isPlaceholder = computed(() => !props.options.some((option) => String(option.value) === stringValue.value));

const triggerClass = computed(() =>
    cn(
        'inline-flex w-full items-center justify-between gap-2 rounded-[10px] border border-[#d9d5e7]/75 bg-white text-left text-sm font-medium outline-none transition-colors',
        'hover:border-[#c9c3da] focus-visible:border-violet-400 focus-visible:ring-2 focus-visible:ring-violet-200',
        'disabled:cursor-not-allowed disabled:opacity-50',
        props.size === 'sm' ? 'h-[40px] min-w-[145px] px-3' : 'h-[42px] min-w-[160px] px-3.5',
        isPlaceholder.value ? 'text-slate-500' : 'text-slate-800',
        props.class,
    ),
);

function onSelect(value: string | number) {
    const next = String(value);
    emit('update:modelValue', next);
    emit('change', next);
}
</script>

<template>
    <div class="relative inline-flex min-w-0">
    <DropdownMenu :modal="false">
        <DropdownMenuTrigger as-child :disabled="disabled">
            <button
                :id="id"
                type="button"
                :name="name"
                :aria-label="ariaLabel"
                :disabled="disabled"
                :class="triggerClass"
            >
                <span class="min-w-0 flex-1 truncate">{{ selectedLabel }}</span>
                <ChevronDown class="size-4 shrink-0 text-slate-500" aria-hidden="true" />
            </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
            align="start"
            :class="
                cn(
                    'z-50 max-h-72 min-w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto rounded-[12px] border border-[#e5e1ed] bg-white p-1.5 text-slate-800 shadow-[0_12px_32px_rgba(23,22,38,0.12)]',
                    props.contentClass,
                )
            "
        >
            <DropdownMenuItem
                v-for="option in options"
                :key="String(option.value)"
                :disabled="option.disabled"
                :class="
                    cn(
                        'relative flex cursor-pointer select-none items-center rounded-[8px] py-2 pl-3 pr-9 text-sm outline-none transition-colors',
                        'focus:bg-violet-50 focus:text-[#4c1d95]',
                        stringValue === String(option.value) && 'bg-[#f5efff] font-semibold text-[#6423c5]',
                    )
                "
                @select="onSelect(option.value)"
            >
                <span class="truncate">{{ option.label }}</span>
                <Check
                    v-if="stringValue === String(option.value)"
                    class="absolute right-2.5 size-3.5 shrink-0 stroke-[2.5] text-violet-600"
                    aria-hidden="true"
                />
            </DropdownMenuItem>
        </DropdownMenuContent>
    </DropdownMenu>
    </div>
</template>
