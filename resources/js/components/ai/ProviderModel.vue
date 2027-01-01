<script setup lang="ts">
import { Box, Cpu, Network, Orbit, Sparkle, Sun } from 'lucide-vue-next';

export type ModelOption = { id: string; provider: string; name: string; model: string; source: 'platform' | 'personal' };
defineProps<{ option: ModelOption; compact?: boolean }>();
const icons: Record<string, [typeof Box, string]> = {
    gemini: [Sparkle, 'bg-blue-50 text-blue-600'],
    openrouter: [Network, 'bg-indigo-50 text-indigo-600'],
    nvidia_nim: [Cpu, 'bg-lime-50 text-lime-700'],
    anthropic: [Sun, 'bg-orange-50 text-orange-700'],
    openai: [Orbit, 'bg-teal-50 text-teal-700'],
};
</script>
<template>
    <span class="flex min-w-0 flex-1 items-center gap-2.5 text-left" :title="option.name + ' · ' + option.model">
        <span
            class="grid shrink-0 place-items-center rounded-lg"
            :class="[compact ? 'size-7' : 'size-9', icons[option.provider]?.[1] ?? 'bg-violet-50 text-violet-700']"
        >
            <component :is="icons[option.provider]?.[0] ?? Box" class="size-[18px]" />
        </span>
        <span class="min-w-0">
            <span class="block truncate text-[13px] font-bold leading-[18px]">{{ option.name }}</span>
            <span class="block text-xs font-medium leading-4 tracking-normal text-muted-foreground" :class="compact ? 'truncate' : 'break-all'">{{
                option.model
            }}</span>
        </span>
    </span>
</template>
