<script setup lang="ts">
import PermissionSelector from '@/components/access/PermissionSelector.vue';
import { Button } from '@/components/ui/button';
import type { PermissionGroupItem } from '@/types/identity';
import { computed, ref, watch } from 'vue';

const props = defineProps<{
    groups: PermissionGroupItem[];
    assigned: string[];
    grantableKeys?: string[] | null;
    disabled?: boolean;
    saving?: boolean;
}>();

const emit = defineEmits<{
    save: [permissions: string[]];
}>();

const draft = ref<string[]>([]);

watch(
    () => props.assigned,
    (value) => {
        draft.value = [...value];
    },
    { immediate: true },
);

const dirty = computed(() => {
    const current = [...props.assigned].sort().join(',');
    const next = [...draft.value].sort().join(',');
    return current !== next;
});
</script>

<template>
    <section class="space-y-3">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <h3 class="text-sm font-medium">Direct permission grants</h3>
                <p class="text-sm text-muted-foreground">
                    Exceptional grants assigned to this user outside of roles. Saving replaces the full direct-grant set.
                </p>
            </div>
            <Button type="button" size="sm" :disabled="disabled || saving || !dirty" @click="emit('save', [...draft])">
                {{ saving ? 'Saving…' : 'Save direct grants' }}
            </Button>
        </div>

        <PermissionSelector v-model="draft" :groups="groups" :disabled="disabled || saving" :grantable-keys="grantableKeys" />
    </section>
</template>
