<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import type { BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/vue3';
import { ChevronLeft, LayoutTemplate, Plus } from 'lucide-vue-next';

defineProps<{ title: string; subtitle: string; breadcrumbs: BreadcrumbItem[]; creating?: boolean }>();
</script>

<template>
    <Head :title="title" />
    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="template-workspace min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto max-w-[1700px] space-y-5 px-5 pb-10 pt-6 md:px-7">
                <header class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex min-w-0 items-center gap-3 sm:gap-4">
                        <Link
                            :href="adminUrl('/builder/templates')"
                            aria-label="Back to theme templates"
                            class="grid size-11 shrink-0 place-items-center rounded-[10px] border border-[#ded9ec] bg-white text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                        >
                            <ChevronLeft class="size-5" />
                        </Link>
                        <span class="hidden size-11 shrink-0 place-items-center rounded-xl bg-[#f0e7ff] text-violet-700 sm:grid">
                            <component :is="creating ? Plus : LayoutTemplate" class="size-[22px]" />
                        </span>
                        <div class="min-w-0">
                            <h1 class="break-words text-[22px] font-bold leading-tight tracking-[-0.03em]">{{ title }}</h1>
                            <p class="mt-1 text-[15px] text-[#55536a]">{{ subtitle }}</p>
                        </div>
                    </div>
                    <div v-if="$slots.actions" class="flex flex-wrap gap-2"><slot name="actions" /></div>
                </header>
                <slot name="feedback" />
                <div v-if="$slots.sidebar" class="template-columns">
                    <div class="min-w-0 space-y-4"><slot /></div>
                    <aside class="min-w-0 space-y-4"><slot name="sidebar" /></aside>
                </div>
                <slot v-else />
            </main>
        </div>
    </AppLayout>
</template>

<style>
.template-workspace main {
    container-type: inline-size;
}
.template-workspace .template-columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
}
@container (min-width: 46rem) {
    .template-workspace .template-columns {
        grid-template-columns: minmax(0, 1.5fr) minmax(19rem, 1fr);
    }
}

.template-workspace .template-card {
    display: flex;
    min-width: 0;
    flex-direction: column;
    padding: 1.25rem;
    border-color: transparent;
    border-radius: 13px;
    background: white;
    box-shadow:
        0 1px 2px rgb(22 18 42 / 4%),
        0 8px 22px rgb(42 32 78 / 5%);
}
@media (max-width: 420px) {
    .template-workspace .template-card {
        padding: 0.875rem;
    }
}
.template-workspace :is(input:not([type]), input[type='text'], textarea) {
    width: 100%;
    border-radius: 10px;
    background: #f8f7fb;
    border: 1px solid #e0dce9;
    min-height: 42px;
    padding: 10px 12px;
    font-size: 14px;
    line-height: 20px;
    color: #25243b;
    box-shadow: none;
}
.template-workspace :is(input, textarea):focus-visible {
    outline: 2px solid #a78bfa;
    outline-offset: 2px;
}
</style>
