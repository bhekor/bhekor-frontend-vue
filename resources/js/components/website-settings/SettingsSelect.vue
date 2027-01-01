<script setup lang="ts">
import { Select, type SelectOption } from '@/components/ui/select';
import { computed } from 'vue';

const props = defineProps<{
    options: readonly (string | SelectOption)[];
    label: string;
    disabled?: boolean;
    placeholder?: string;
    id?: string;
}>();
const value = defineModel<string>({ required: true });
const choices = computed(() => props.options.map((option) => (typeof option === 'string' ? { label: option, value: option } : option)));
</script>
<template>
    <Select
        :id="id"
        v-model="value"
        :aria-label="label"
        :disabled="disabled"
        :placeholder="placeholder"
        :options="choices"
        class="h-[37px] w-full min-w-0 rounded-[9px] border-0 bg-[var(--admin-control-fill)] px-3 text-[13px] font-normal hover:bg-[var(--admin-control-fill-hover)]"
        content-class="max-w-[calc(100vw-2rem)]"
    />
</template>
