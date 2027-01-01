<script setup lang="ts">
/**
 * Card chrome for the tool sections that sit below the embedded editor
 * (SEO & sharing, custom fields, revisions, publishing). Page-local — not a shared ui primitive.
 */
import type { Component } from 'vue';

defineProps<{
    title: string;
    description?: string;
    icon?: Component;
}>();
</script>

<template>
    <section class="overflow-hidden rounded-[13px] bg-white text-[#171626] shadow-[0_1px_3px_rgba(42,33,72,0.05)] ring-1 ring-[#ebe7f2]/80">
        <header class="flex items-start justify-between gap-4 px-5 pb-1 pt-5">
            <div class="flex min-w-0 items-start gap-3">
                <span v-if="icon" class="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                    <component :is="icon" class="size-5" />
                </span>
                <div class="min-w-0">
                    <h2 class="text-[17px] font-bold leading-tight tracking-[-0.02em]">{{ title }}</h2>
                    <p v-if="description" class="mt-1 text-[13px] leading-5 text-[#55536a]">{{ description }}</p>
                </div>
            </div>
            <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2">
                <slot name="actions" />
            </div>
        </header>

        <div class="px-5 py-5">
            <slot />
        </div>

        <footer v-if="$slots.footer" class="flex flex-wrap items-center justify-between gap-3 bg-[#fbfaff] px-5 py-3.5">
            <slot name="footer" />
        </footer>
    </section>
</template>
