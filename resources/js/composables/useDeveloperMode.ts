import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { useLocalStorage } from '@vueuse/core';

import { ref } from 'vue';

export function useDeveloperMode() {
    const userId = usePage<SharedData>().props.auth.user?.id;
    if (userId == null) return ref(false);
    return useLocalStorage(`bhekor:developer-mode:${userId}`, false, { writeDefaults: false });
}
