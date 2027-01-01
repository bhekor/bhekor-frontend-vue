<script setup lang="ts">
import { adminUrl } from '@/lib/admin-url';
import { Sparkles, X } from 'lucide-vue-next';

defineProps<{ theme?: { name: string; version: string } | null; pageTitle?: string }>();
defineEmits<{ collapse: [] }>();
</script>

<template>
    <aside
        aria-label="AI Agent"
        :class="pageTitle ? 'w-full' : 'w-[336px]'"
        class="agent flex min-h-0 shrink-0 flex-col border-r border-[#e2dfeb] bg-[#fcfcff] text-[#17142c]"
    >
        <header class="flex h-11 shrink-0 items-center border-b border-[#e9e8fa] bg-white">
            <button class="grid h-full w-10 place-items-center border-r border-[#e9e8fa]" aria-label="Collapse panel" @click="$emit('collapse')">
                <X :size="17" />
            </button>
            <Sparkles class="mx-2.5 text-violet-700" :size="19" />
            <h2 class="flex-1 text-sm font-extrabold">AI Agent</h2>
        </header>
        <div class="m-3 space-y-3 rounded-xl border bg-white p-4 text-sm">
            <h3 class="font-bold">{{ pageTitle || theme?.name || 'Branble AI' }}</h3>
            <p>AI editing is unavailable here. You can ask for advice in AI Chat and apply changes yourself.</p>
            <a class="inline-block font-semibold text-violet-700" :href="adminUrl('/ai-chat')" target="_blank" rel="noopener noreferrer"
                >Open AI Chat in a new tab</a
            >
        </div>
    </aside>
</template>
