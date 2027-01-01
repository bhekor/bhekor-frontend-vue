<script setup lang="ts">
import { googleFamilies, loadFonts } from '@/lib/google-fonts';
import { ref, useId, watch } from 'vue';

defineOptions({ inheritAttrs: false });
const props = defineProps<{
    modelValue: string;
    options?: { label: string; value: string }[];
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const list = useId();
const active = ref(false);
const system = ['system-ui', 'Arial', 'Georgia', 'Verdana', 'Times New Roman', 'monospace', 'sans-serif', 'serif'];
watch(() => props.modelValue, loadFonts, { immediate: true });
</script>

<template>
    <div class="min-w-0">
        <input
            aria-label="Font family"
            placeholder="Search fonts…"
            autocomplete="off"
            v-bind="$attrs"
            :list="list"
            :value="modelValue"
            :style="{ fontFamily: modelValue }"
            @focus="active = true; ($event.target as HTMLInputElement).select()"
            @blur="active = false"
            @change="emit('update:modelValue', ($event.target as HTMLInputElement).value.trim())"
        />
        <datalist :id="list">
            <template v-if="active">
                <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
                <option v-for="family in system" :key="family" :value="family">System</option>
                <option v-for="family in googleFamilies" :key="family" :value="family">Google Fonts</option>
            </template>
        </datalist>
    </div>
</template>
