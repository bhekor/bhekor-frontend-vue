<script setup lang="ts">
import { Image as ImageIcon, X } from 'lucide-vue-next';
import { ref, watch } from 'vue';

const props = defineProps<{
    title: string;
    theme?: { name: string; version: string; is_active: boolean } | null;
    thumbnail?: string | null;
}>();
defineEmits<{ collapse: []; close: [] }>();
const failed = ref(false);
watch(() => props.thumbnail, () => (failed.value = false));
</script>

<template>
    <aside class="customizer-settings flex min-h-0 w-[336px] shrink-0 flex-col overflow-hidden border-r border-[#e2dfeb] bg-white text-[#16132a]">
        <header class="flex h-14 shrink-0 items-center gap-3 px-4">
            <button aria-label="Collapse panel" title="Collapse panel" class="text-[#29243c]" @click="$emit('collapse')"><X class="size-[18px]" /></button>
            <h2 class="min-w-0 flex-1 truncate text-sm font-bold">{{ title }}: {{ theme?.name ?? 'Theme' }}</h2>
            <slot name="tools" />
        </header>
        <div class="customizer-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
            <section class="mb-3 rounded-2xl bg-[#f7f5fb] p-3">
                <div class="flex items-center gap-3">
                    <div class="grid h-14 w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-violet-100 text-violet-600">
                        <img v-if="thumbnail && !failed" :src="thumbnail" alt="" class="size-full object-cover object-top" @error="failed = true" />
                        <ImageIcon v-else class="size-6" aria-label="No theme screenshot" />
                    </div>
                    <div class="min-w-0">
                        <h3 class="truncate text-[14px] font-extrabold" :title="theme?.name">{{ theme?.name ?? 'Theme' }}</h3>
                        <div v-if="theme" class="mt-1.5 flex items-center gap-1.5">
                            <span class="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold" :class="theme.is_active ? 'bg-[#d9f7e0] text-green-800' : 'bg-[#fff3d6] text-[#9a6700]'">
                                {{ theme.is_active ? 'Active Theme' : 'Installed Theme' }}
                            </span>
                            <span class="truncate rounded-full bg-[#f0eef5] px-2 py-1 text-[10px] font-semibold">v{{ theme.version }}</span>
                        </div>
                    </div>
                </div>
                <p v-if="theme && !theme.is_active" class="mt-2 text-[11px] leading-4 text-[#6d687c]">Installed theme · currently inactive</p>
                <button class="mt-2.5 inline-flex h-8 w-full items-center justify-center rounded-xl bg-white text-xs font-bold text-[#2a2540] hover:bg-violet-50" @click="$emit('close')">
                    Change Theme
                </button>
            </section>
            <slot />
        </div>
    </aside>
</template>

<style scoped>
.customizer-scroll {
    scrollbar-width: thin;
    scrollbar-color: #d7d2e0 transparent;
    scrollbar-gutter: stable;
}
</style>
