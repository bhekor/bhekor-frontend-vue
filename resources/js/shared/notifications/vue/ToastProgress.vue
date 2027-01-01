<script setup lang="ts">
/**
 * Auto-dismiss progress indicator. The CSS animation duration mirrors the
 * notification duration and pauses while the pointer/focus rests on the toast.
 */
import { computed } from 'vue';
import type { NotificationType } from '../types';
import { progressColorClasses } from '../ui/classes';

const props = withDefaults(
    defineProps<{
        type: NotificationType;
        duration: number;
        paused?: boolean;
    }>(),
    { paused: false },
);

const barClass = computed(() => progressColorClasses[props.type]);
</script>

<template>
    <div class="bkr-toast__progress absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-transparent" aria-hidden="true">
        <div
            class="bkr-toast__progress-bar h-full w-full origin-left"
            :class="barClass"
            :data-paused="paused ? 'true' : 'false'"
            :style="{ animationDuration: `${duration}ms` }"
        />
    </div>
</template>
