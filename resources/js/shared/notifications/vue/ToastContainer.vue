<script setup lang="ts">
/**
 * Viewport container for shared notifications. Mount once at the application
 * root. Subscribes to the framework-independent manager and cleans up the
 * subscription on unmount.
 */
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue';
import { notificationManager, type NotificationManager } from '../manager';
import '../styles/toast.css';
import type { NotificationSnapshot } from '../types';
import { desktopPositionClasses, mobilePositionClasses } from '../ui/classes';
import ToastItem from './ToastItem.vue';

const props = defineProps<{
    /** Optional manager override (tests or embedded contexts). Defaults to the shared singleton. */
    manager?: NotificationManager;
}>();

const manager = props.manager ?? notificationManager;
const snapshot = shallowRef<NotificationSnapshot>(manager.getSnapshot());
let unsubscribe: (() => void) | null = null;

onMounted(() => {
    snapshot.value = manager.getSnapshot();
    unsubscribe = manager.subscribe((next) => {
        snapshot.value = next;
    });
});

onBeforeUnmount(() => {
    unsubscribe?.();
    unsubscribe = null;
});

const containerClasses = computed(() => [
    'bkr-toast-container pointer-events-none fixed z-[200] flex flex-col gap-2 sm:inset-x-auto sm:w-[380px]',
    mobilePositionClasses[snapshot.value.config.mobilePosition],
    desktopPositionClasses[snapshot.value.config.position],
]);
</script>

<template>
    <section
        aria-label="Notifications"
        :class="containerClasses"
        :data-position="snapshot.config.position"
        :data-mobile-position="snapshot.config.mobilePosition"
    >
        <ToastItem
            v-for="notification in snapshot.visible"
            :key="notification.id"
            :notification="notification"
            :pause-on-hover="snapshot.config.pauseOnHover"
            :animations="snapshot.config.animations"
            @dismiss="(id: string) => manager.dismiss(id)"
            @pause="(id: string) => manager.pause(id)"
            @resume="(id: string) => manager.resume(id)"
        />
    </section>
</template>
