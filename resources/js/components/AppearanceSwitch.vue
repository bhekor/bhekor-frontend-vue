<script setup lang="ts">
import { type Appearance, useAppearance } from '@/composables/useAppearance';
import { Monitor, Moon, Sun } from 'lucide-vue-next';
import { computed } from 'vue';

const { appearance, updateAppearance } = useAppearance();

const options: ReadonlyArray<{ value: Appearance; label: string; Icon: typeof Sun }> = [
    { value: 'light', label: 'Light', Icon: Sun },
    { value: 'dark', label: 'Dark', Icon: Moon },
    { value: 'system', label: 'System', Icon: Monitor },
];

const currentOption = computed(() => options.find((option) => option.value === appearance.value) ?? options[0]);
const nextOption = computed(() => {
    const currentIndex = options.findIndex((option) => option.value === appearance.value);
    return options[(currentIndex + 1) % options.length];
});

function cycleAppearance() {
    updateAppearance(nextOption.value.value);
}
</script>

<template>
    <div class="w-full">
        <div
            role="group"
            aria-label="Appearance mode"
            class="grid grid-cols-3 gap-1 rounded-[10px] border border-white/[0.1] bg-white/[0.045] p-1 group-data-[collapsible=icon]:hidden"
        >
            <button
                v-for="{ value, label, Icon } in options"
                :key="value"
                type="button"
                :aria-pressed="appearance === value"
                :title="`Switch to ${label.toLowerCase()} mode`"
                class="flex h-8 items-center justify-center gap-1.5 rounded-[7px] px-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8b35f2]"
                :class="
                    appearance === value
                        ? 'bg-gradient-to-r from-[#8b35f2] to-[#711ee8] text-white'
                        : 'text-[#c5c1d8] hover:bg-white/[0.08] hover:text-white'
                "
                @click="updateAppearance(value)"
            >
                <component :is="Icon" class="size-3.5 shrink-0" />
                <span>{{ label }}</span>
            </button>
        </div>

        <button
            type="button"
            class="hidden size-8 items-center justify-center rounded-[10px] border border-white/[0.1] bg-white/[0.045] text-[#f0eef9] transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8b35f2] group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:flex"
            :aria-label="`Appearance: ${currentOption.label}. Switch to ${nextOption.label} mode`"
            :title="`Appearance: ${currentOption.label} (click for ${nextOption.label})`"
            @click="cycleAppearance"
        >
            <component :is="currentOption.Icon" class="size-4" />
        </button>
    </div>
</template>
