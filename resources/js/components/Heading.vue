<script setup lang="ts">
import { Separator } from '@/components/ui/separator';

interface Props {
    title: string;
    description?: string;
}

defineProps<Props>();
</script>

<template>
    <div class="mb-8 space-y-0.5">
        <h2 class="text-lg font-semibold tracking-tight">{{ title }}</h2>
        <p v-if="description" class="text-[13px] text-[color:var(--page-subtitle-color,var(--muted-foreground))]">
            {{ description }}
        </p>
    </div>
    <Separator class="my-6" />
</template>
