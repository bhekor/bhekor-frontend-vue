<script setup lang="ts">
/**
 * Compact pagination control with previous/next and a short page window.
 * Matches the Posts footer pagination chrome.
 */
import { cn } from '@/lib/utils';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { computed, type HTMLAttributes } from 'vue';

const props = withDefaults(
    defineProps<{
        page: number;
        totalPages: number;
        windowSize?: number;
        disabled?: boolean;
        class?: HTMLAttributes['class'];
    }>(),
    {
        windowSize: 5,
        disabled: false,
        totalPages: 1,
    },
);

const emit = defineEmits<{
    'update:page': [page: number];
    change: [page: number];
}>();

const safeTotal = computed(() => Math.max(1, props.totalPages));
const pages = computed(() => {
    const total = safeTotal.value;
    const size = Math.max(1, props.windowSize);
    if (total <= size) {
        return Array.from({ length: total }, (_, index) => index + 1);
    }
    const half = Math.floor(size / 2);
    let start = Math.max(1, props.page - half);
    let end = start + size - 1;
    if (end > total) {
        end = total;
        start = Math.max(1, end - size + 1);
    }
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
});
const showEllipsis = computed(() => safeTotal.value > props.windowSize && (pages.value.at(-1) ?? 0) < safeTotal.value);

function go(page: number) {
    if (props.disabled || page < 1 || page > safeTotal.value || page === props.page) {
        return;
    }
    emit('update:page', page);
    emit('change', page);
}
</script>

<template>
    <div
        :class="
            cn(
                'flex h-[40px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1',
                props.class,
            )
        "
    >
        <button
            type="button"
            class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
            :disabled="disabled || page <= 1"
            aria-label="Previous page"
            @click="go(page - 1)"
        >
            <ChevronLeft class="size-4" />
        </button>
        <button
            v-for="number in pages"
            :key="number"
            type="button"
            class="size-8 rounded-md text-sm"
            :class="page === number ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white' : 'hover:bg-violet-50'"
            :disabled="disabled"
            @click="go(number)"
        >
            {{ number }}
        </button>
        <span v-if="showEllipsis" class="px-1">…</span>
        <button
            v-if="showEllipsis"
            type="button"
            class="size-8 rounded-md text-sm hover:bg-violet-50"
            :disabled="disabled"
            @click="go(safeTotal)"
        >
            {{ safeTotal }}
        </button>
        <button
            type="button"
            class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40"
            :disabled="disabled || page >= safeTotal"
            aria-label="Next page"
            @click="go(page + 1)"
        >
            <ChevronRight class="size-4" />
        </button>
    </div>
</template>
