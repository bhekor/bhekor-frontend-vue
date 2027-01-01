import { router } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted, type Ref, watch } from 'vue';

/**
 * Warn before leaving the page when a form has unsaved changes.
 */
export function useUnsavedChanges(isDirty: Ref<boolean>) {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
        if (!isDirty.value) {
            return;
        }
        event.preventDefault();
        event.returnValue = '';
    };

    const removeInertiaListener = router.on('before', (event) => {
        if (!isDirty.value) {
            return;
        }

        if (!window.confirm('You have unsaved changes. Leave this page?')) {
            event.preventDefault();
        }
    });

    onMounted(() => {
        window.addEventListener('beforeunload', onBeforeUnload);
    });

    onBeforeUnmount(() => {
        window.removeEventListener('beforeunload', onBeforeUnload);
        removeInertiaListener();
    });

    watch(isDirty, (dirty) => {
        if (!dirty) {
            // no-op; kept for future toast hooks
        }
    });
}
