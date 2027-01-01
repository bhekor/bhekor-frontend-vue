<script setup lang="ts">
import { Button } from '@/components/ui/button';
import type { TermItem } from '@/types/taxonomy';
import { ChevronRight, Pencil, Trash2 } from 'lucide-vue-next';

defineProps<{
    terms: TermItem[];
    depth?: number;
    canUpdate?: boolean;
    canDelete?: boolean;
}>();

const emit = defineEmits<{
    edit: [term: TermItem];
    remove: [term: TermItem];
}>();
</script>

<template>
    <ul
        class="space-y-1.5"
        :class="(depth ?? 0) > 0 ? 'ml-3 border-l border-[#e8e1f4] pl-3' : ''"
    >
        <li v-for="term in terms" :key="term.id" class="space-y-1.5">
            <div
                class="group flex items-start justify-between gap-3 rounded-[12px] border border-transparent bg-white px-3 py-2.5 transition hover:border-[#e8e1f4] hover:bg-[#fbf8ff]"
            >
                <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                        <p class="truncate text-[13px] font-extrabold text-[#171626]">{{ term.name }}</p>
                        <span
                            v-if="term.children?.length"
                            class="inline-flex items-center gap-0.5 rounded-full bg-[#f1eff7] px-2 py-0.5 text-[10px] font-bold text-[#5b5674]"
                        >
                            <ChevronRight class="size-3" />
                            {{ term.children.length }}
                        </span>
                    </div>
                    <p class="mt-0.5 truncate text-[12px] text-[#8a859f]">
                        <code class="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[11px]">{{ term.slug }}</code>
                        <span v-if="term.description" class="ml-2">{{ term.description }}</span>
                    </p>
                </div>
                <div class="flex shrink-0 gap-1 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                    <Button
                        v-if="canUpdate"
                        type="button"
                        size="icon"
                        variant="ghost"
                        class="size-8 rounded-[8px] text-[#5b5674] hover:bg-violet-50 hover:text-violet-700"
                        aria-label="Edit term"
                        @click="emit('edit', term)"
                    >
                        <Pencil class="size-3.5" />
                    </Button>
                    <Button
                        v-if="canDelete"
                        type="button"
                        size="icon"
                        variant="ghost"
                        class="size-8 rounded-[8px] text-[#5b5674] hover:bg-red-50 hover:text-red-600"
                        aria-label="Delete term"
                        @click="emit('remove', term)"
                    >
                        <Trash2 class="size-3.5" />
                    </Button>
                </div>
            </div>
            <TermTree
                v-if="term.children?.length"
                :terms="term.children"
                :depth="(depth ?? 0) + 1"
                :can-update="canUpdate"
                :can-delete="canDelete"
                @edit="emit('edit', $event)"
                @remove="emit('remove', $event)"
            />
        </li>
    </ul>
</template>
