<script setup lang="ts">
import type { UserAccess } from '@/types/identity';
import { computed } from 'vue';

const props = defineProps<{
    access: UserAccess;
}>();

const direct = computed(() => new Set(props.access.direct_permissions ?? []));

const effectiveRows = computed(() =>
    (props.access.effective_permissions ?? []).map((key) => ({
        key,
        source: direct.value.has(key) ? ('direct' as const) : ('role' as const),
    })),
);
</script>

<template>
    <div class="space-y-4">
        <div>
            <h3 class="text-sm font-medium">{{ access.name }}</h3>
            <p class="text-sm text-muted-foreground">{{ access.email }}</p>
            <p class="mt-1 text-xs text-muted-foreground">
                Public ID: <code>{{ access.id }}</code>
                <span v-if="access.is_active === false" class="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">Inactive</span>
                <span v-else-if="access.is_active === true" class="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">Active</span>
            </p>
        </div>

        <div class="grid gap-4 md:grid-cols-3">
            <div class="rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border">
                <p class="text-xs text-muted-foreground">Roles</p>
                <p class="text-lg font-semibold tabular-nums">{{ access.roles?.length ?? 0 }}</p>
            </div>
            <div class="rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border">
                <p class="text-xs text-muted-foreground">Direct grants</p>
                <p class="text-lg font-semibold tabular-nums">{{ access.direct_permissions?.length ?? 0 }}</p>
            </div>
            <div class="rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border">
                <p class="text-xs text-muted-foreground">Effective permissions</p>
                <p class="text-lg font-semibold tabular-nums">{{ access.effective_permissions.length }}</p>
            </div>
        </div>

        <div>
            <h4 class="mb-2 text-sm font-medium">Effective permissions</h4>
            <ul
                v-if="effectiveRows.length"
                class="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border"
            >
                <li v-for="row in effectiveRows" :key="row.key" class="flex items-center justify-between gap-3 text-sm">
                    <code class="text-xs">{{ row.key }}</code>
                    <span class="shrink-0 text-xs text-muted-foreground">
                        {{ row.source === 'direct' ? 'Direct grant' : 'Via role' }}
                    </span>
                </li>
            </ul>
            <p v-else class="text-sm text-muted-foreground">No effective permissions.</p>
            <p class="mt-2 text-xs text-muted-foreground">
                “Via role” means the permission is present in effective access and is not listed as a direct grant. A permission may also be covered
                by both a role and a direct grant; the API marks it as a direct grant in that case.
            </p>
        </div>
    </div>
</template>
