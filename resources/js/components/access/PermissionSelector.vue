<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import type { PermissionGroupItem } from '@/types/identity';
import { computed, ref } from 'vue';

const props = defineProps<{
    groups: PermissionGroupItem[];
    modelValue: string[];
    disabled?: boolean;
    /** When set, only these permission keys may be toggled on (actor must hold them). */
    grantableKeys?: string[] | null;
}>();

const emit = defineEmits<{
    'update:modelValue': [value: string[]];
}>();

const search = ref('');

const selected = computed(() => new Set(props.modelValue));

const filteredGroups = computed(() => {
    const q = search.value.trim().toLowerCase();
    return props.groups
        .map((group) => {
            const permissions = (group.permissions ?? []).filter((permission) => {
                if (!q) {
                    return true;
                }
                return (
                    permission.name.toLowerCase().includes(q) ||
                    permission.key.toLowerCase().includes(q) ||
                    (permission.description ?? '').toLowerCase().includes(q)
                );
            });
            return { ...group, permissions };
        })
        .filter((group) => (group.permissions?.length ?? 0) > 0);
});

const selectedCount = computed(() => props.modelValue.length);

function canGrant(key: string): boolean {
    if (!props.grantableKeys) {
        return true;
    }
    return props.grantableKeys.includes(key);
}

function setSelected(next: string[]) {
    emit('update:modelValue', Array.from(new Set(next)).sort());
}

function toggle(key: string, checked: boolean | 'indeterminate') {
    const on = checked === true;
    if (on && !canGrant(key)) {
        return;
    }
    if (on) {
        setSelected([...props.modelValue, key]);
        return;
    }
    setSelected(props.modelValue.filter((item) => item !== key));
}

function selectGroup(group: PermissionGroupItem, on: boolean) {
    const keys = (group.permissions ?? []).map((permission) => permission.key).filter((key) => (on ? canGrant(key) : true));
    if (on) {
        setSelected([...props.modelValue, ...keys]);
        return;
    }
    const remove = new Set(keys);
    setSelected(props.modelValue.filter((key) => !remove.has(key)));
}

function groupSelectedCount(group: PermissionGroupItem): number {
    return (group.permissions ?? []).filter((permission) => selected.value.has(permission.key)).length;
}
</script>

<template>
    <div class="space-y-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Input v-model="search" class="max-w-sm" placeholder="Search permissions…" :disabled="disabled" />
            <p class="text-sm text-muted-foreground">
                <span class="font-medium text-foreground">{{ selectedCount }}</span> selected
            </p>
        </div>

        <div v-if="!filteredGroups.length" class="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            No permissions match your search.
        </div>

        <section
            v-for="group in filteredGroups"
            :key="group.key"
            class="space-y-3 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border"
        >
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 class="text-sm font-medium">{{ group.name }}</h3>
                    <p class="text-xs text-muted-foreground">
                        <code>{{ group.key }}</code>
                        · {{ groupSelectedCount(group) }}/{{ group.permissions?.length ?? 0 }} selected
                    </p>
                </div>
                <div class="flex gap-2">
                    <Button type="button" size="sm" variant="secondary" :disabled="disabled" @click="selectGroup(group, true)"> Select all </Button>
                    <Button type="button" size="sm" variant="outline" :disabled="disabled" @click="selectGroup(group, false)"> Clear </Button>
                </div>
            </div>

            <ul class="space-y-2">
                <li
                    v-for="permission in group.permissions"
                    :key="permission.key"
                    class="flex items-start gap-3 rounded-md px-1 py-1.5 hover:bg-muted/40"
                >
                    <Checkbox
                        class="mt-0.5"
                        :checked="selected.has(permission.key)"
                        :disabled="disabled || (!selected.has(permission.key) && !canGrant(permission.key))"
                        @update:checked="(value) => toggle(permission.key, value)"
                    />
                    <div class="min-w-0">
                        <p class="text-sm font-medium">{{ permission.name }}</p>
                        <p class="text-xs text-muted-foreground">
                            <code>{{ permission.key }}</code>
                        </p>
                        <p v-if="permission.description" class="mt-0.5 text-xs text-muted-foreground">{{ permission.description }}</p>
                        <p
                            v-if="grantableKeys && !canGrant(permission.key) && !selected.has(permission.key)"
                            class="mt-0.5 text-xs text-amber-700 dark:text-amber-200"
                        >
                            You cannot grant a permission you do not hold.
                        </p>
                    </div>
                </li>
            </ul>
        </section>
    </div>
</template>
