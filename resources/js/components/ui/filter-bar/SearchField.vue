<script setup lang="ts">
/**
 * Search field with leading icon, styled for Posts/Dashboard filter rows.
 */
import { cn } from '@/lib/utils';
import { Search } from 'lucide-vue-next';
import type { HTMLAttributes } from 'vue';

const props = withDefaults(
    defineProps<{
        modelValue?: string;
        placeholder?: string;
        ariaLabel?: string;
        class?: HTMLAttributes['class'];
        inputClass?: HTMLAttributes['class'];
    }>(),
    {
        modelValue: '',
        placeholder: 'Search…',
        ariaLabel: 'Search',
    },
);

const emit = defineEmits<{
    'update:modelValue': [value: string];
    submit: [];
}>();
</script>

<template>
    <label
        :class="
            cn(
                'flex h-[42px] min-w-[230px] max-w-[342px] flex-1 items-center gap-2.5 rounded-[10px] border border-[#d9d5e7]/75 bg-white px-3.5 text-slate-500',
                props.class,
            )
        "
    >
        <Search class="size-[18px] shrink-0" aria-hidden="true" />
        <input
            :value="modelValue"
            :placeholder="placeholder"
            :aria-label="ariaLabel"
            :class="
                cn(
                    'w-full border-0 bg-transparent p-0 text-sm text-slate-800 outline-none placeholder:text-slate-500 focus:ring-0',
                    props.inputClass,
                )
            "
            @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
            @keydown.enter.prevent="emit('submit')"
        />
    </label>
</template>
