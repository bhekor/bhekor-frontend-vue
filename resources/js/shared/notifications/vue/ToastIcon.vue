<script setup lang="ts">
/**
 * Maps a notification type to its icon and accent colour.
 * Icons come from the project's existing `lucide-vue-next` dependency.
 */
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-vue-next';
import { computed } from 'vue';
import type { NotificationType } from '../types';
import { iconColorClasses } from '../ui/classes';

const props = defineProps<{
    type: NotificationType;
}>();

const icons = {
    success: CheckCircle2,
    error: XCircle,
    warning: AlertTriangle,
    info: Info,
} as const;

const Icon = computed(() => icons[props.type]);
const colorClass = computed(() => iconColorClasses[props.type]);
</script>

<template>
    <component :is="Icon" class="mt-0.5 size-5 shrink-0" :class="colorClass" aria-hidden="true" />
</template>
