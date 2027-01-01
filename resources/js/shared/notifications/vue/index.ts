/**
 * Vue adapter entry point.
 *
 * Usage:
 *   1. Mount `<ToastContainer />` once at the application root (see `app.ts`).
 *   2. Import `toast` from `@/shared/notifications` anywhere in Vue code.
 *   3. Optionally use `useNotifications()` for reactive snapshot state.
 */
import { onBeforeUnmount, onMounted, shallowRef, type Ref } from 'vue';
import { notificationManager, type NotificationManager } from '../manager';
import { toast } from '../toast';
import type { NotificationSnapshot } from '../types';
import ToastContainer from './ToastContainer.vue';
import ToastIcon from './ToastIcon.vue';
import ToastItem from './ToastItem.vue';
import ToastProgress from './ToastProgress.vue';

export { notificationManager, toast, ToastContainer, ToastIcon, ToastItem, ToastProgress };

/**
 * Reactive notification snapshot for Composition API consumers.
 * Subscribes on mount and unsubscribes on unmount.
 */
export function useNotifications(manager: NotificationManager = notificationManager): Ref<NotificationSnapshot> {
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

    return snapshot;
}

/**
 * Convenience Composition API accessor for the shared toast API.
 * `toast` can also be imported directly from `@/shared/notifications`.
 */
export function useToast(): {
    toast: typeof toast;
    manager: NotificationManager;
    dismiss: typeof toast.dismiss;
    dismissAll: typeof toast.dismissAll;
} {
    return {
        toast,
        manager: notificationManager,
        dismiss: toast.dismiss,
        dismissAll: toast.dismissAll,
    };
}
