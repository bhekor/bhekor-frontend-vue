<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { RoleItem, UserRoleSummary } from '@/types/identity';
import { computed, ref, watch } from 'vue';

const props = defineProps<{
    roles: RoleItem[];
    assigned: UserRoleSummary[];
    disabled?: boolean;
    saving?: boolean;
}>();

const emit = defineEmits<{
    save: [roleKeys: string[]];
}>();

const draft = ref<string[]>([]);

watch(
    () => props.assigned,
    (value) => {
        draft.value = value.map((role) => role.key);
    },
    { immediate: true },
);

const dirty = computed(() => {
    const current = [...props.assigned.map((role) => role.key)].sort().join(',');
    const next = [...draft.value].sort().join(',');
    return current !== next;
});

function toggle(key: string, checked: boolean | 'indeterminate') {
    const on = checked === true;
    if (on) {
        draft.value = [...new Set([...draft.value, key])];
        return;
    }
    draft.value = draft.value.filter((item) => item !== key);
}
</script>

<template>
    <section class="space-y-3">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <h3 class="text-sm font-medium">Assigned roles</h3>
                <p class="text-sm text-muted-foreground">Roles contribute their permissions to the user’s effective access.</p>
            </div>
            <Button type="button" size="sm" :disabled="disabled || saving || !dirty" @click="emit('save', [...draft])">
                {{ saving ? 'Saving…' : 'Save roles' }}
            </Button>
        </div>

        <ul class="space-y-2 rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border">
            <li v-for="role in roles" :key="role.id" class="flex items-start gap-3">
                <Checkbox
                    class="mt-0.5"
                    :checked="draft.includes(role.key)"
                    :disabled="disabled"
                    @update:checked="(value) => toggle(role.key, value)"
                />
                <div>
                    <p class="text-sm font-medium">
                        {{ role.name }}
                        <span
                            v-if="role.is_system"
                            class="ml-2 inline-flex rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
                        >
                            System
                        </span>
                    </p>
                    <p class="text-xs text-muted-foreground">
                        <code>{{ role.key }}</code>
                    </p>
                </div>
            </li>
        </ul>
    </section>
</template>
