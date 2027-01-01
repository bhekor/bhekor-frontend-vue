<script setup lang="ts">
import Skeleton from '@/components/ui/skeleton/Skeleton.vue';
import { computed } from 'vue';

const props = withDefaults(
    defineProps<{
        sections?: number;
        class?: string;
    }>(),
    {
        sections: 4,
        class: '',
    },
);

const sectionIndexes = computed(() => Array.from({ length: props.sections }, (_, i) => i));
</script>

<template>
    <section
        :class="['space-y-3', props.class]"
        aria-label="Loading theme customization panel"
    >
        <!-- Theme header skeleton -->
        <div class="mb-3 rounded-2xl bg-[#f7f5fb] p-3">
            <Skeleton class="mb-1.5 h-5 w-3/4 rounded" />
            <div class="flex items-center gap-1.5">
                <Skeleton class="h-5 w-20 rounded-full" />
                <Skeleton class="h-5 w-12 rounded" />
            </div>
            <Skeleton class="mt-2 h-4 w-full max-w-md rounded" />
            <Skeleton class="mt-2 h-9 w-32 rounded-xl" />
        </div>

        <!-- Accordion sections skeleton -->
        <div v-for="index in sectionIndexes" :key="index" class="overflow-hidden rounded-2xl">
            <!-- Section header -->
            <div class="flex h-[44px] w-full items-center gap-3 px-3 border-b border-[#ebe9f1]/75 bg-[#fcfbfe]">
                <Skeleton class="h-6 w-6 rounded-lg" />
                <Skeleton class="h-4 w-24 rounded" />
            </div>

            <!-- Section content -->
            <div class="space-y-3 px-3 pb-3 pt-3">
                <!-- Lines of fields/inputs -->
                <div v-for="fieldIndex in 3" :key="fieldIndex" class="space-y-1.5">
                    <Skeleton class="h-4 w-full max-w-[85%]" />
                    <Skeleton v-if="fieldIndex < 3" class="h-10 w-full rounded-xl" />
                </div>
            </div>
        </div>
    </section>
</template>