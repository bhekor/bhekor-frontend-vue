<script setup lang="ts">
import PermissionSelector from '@/components/access/PermissionSelector.vue';
import RoleForm from '@/components/access/RoleForm.vue';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { deleteRole, getRole, listPermissionGroups, syncRolePermissions, updateRole } from '@/lib/identity-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem, SharedData } from '@/types';
import type { PermissionGroupItem, RoleItem } from '@/types/identity';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{
    roleId: string;
}>();

const page = usePage<SharedData>();
const { canViewRoles, canUpdateRoles, canDeleteRoles, canManageRolePermissions, permissions: actorPermissions } = useCmsPermissions();

const role = ref<RoleItem | null>(null);
const groups = ref<PermissionGroupItem[]>([]);
const selectedPermissions = ref<string[]>([]);
const loading = ref(true);
const savingMeta = ref(false);
const savingPermissions = ref(false);
const editingMeta = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const forbidden = ref(false);
const notFound = ref(false);
const fieldErrors = ref<Record<string, string>>({});

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Roles', href: adminUrl('/access/roles') },
    { title: role.value?.name || 'Role', href: adminUrl(`/access/roles/${props.roleId}`) },
]);

const permissionsDirty = computed(() => {
    const current = [...(role.value?.permissions ?? [])].sort().join(',');
    const next = [...selectedPermissions.value].sort().join(',');
    return current !== next;
});

async function load() {
    if (!canViewRoles.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;
    notFound.value = false;

    try {
        const [roleData, groupData] = await Promise.all([getRole(props.roleId), listPermissionGroups()]);
        role.value = roleData;
        groups.value = groupData;
        selectedPermissions.value = [...(roleData.permissions ?? [])];
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else if (err instanceof ApiClientError && err.status === 404) {
            notFound.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load role.';
        }
    } finally {
        loading.value = false;
    }
}

async function saveMeta(payload: { key: string; name: string; description: string | null }) {
    if (!role.value || !canUpdateRoles.value) {
        return;
    }

    savingMeta.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    try {
        role.value = await updateRole(role.value.id, {
            name: payload.name,
            description: payload.description,
        });
        editingMeta.value = false;
        flash.value = 'Role details updated.';
        toast.success(flash.value);
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to update role.';
        }
        notifyApiError(err, { fallback: 'Unable to update role.', dedupeKey: 'role-update' });
    } finally {
        savingMeta.value = false;
    }
}

async function savePermissions() {
    if (!role.value || !canManageRolePermissions.value) {
        return;
    }
    if (!window.confirm('Replace this role’s permissions with the selected set?')) {
        return;
    }

    savingPermissions.value = true;
    error.value = null;
    flash.value = null;

    try {
        role.value = await syncRolePermissions(role.value.id, selectedPermissions.value);
        selectedPermissions.value = [...(role.value.permissions ?? [])];
        flash.value = 'Role permissions updated.';
        toast.success(flash.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to update permissions.';
        notifyApiError(err, { fallback: 'Unable to update permissions.', dedupeKey: 'role-permissions' });
    } finally {
        savingPermissions.value = false;
    }
}

async function onDelete() {
    if (!role.value || !canDeleteRoles.value || role.value.is_system) {
        return;
    }
    if (!window.confirm(`Delete role “${role.value.name}”?`)) {
        return;
    }

    try {
        await deleteRole(role.value.id);
        toast.success('Role deleted.');
        router.visit(adminUrl('/access/roles'));
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to delete role.';
        notifyApiError(err, { fallback: 'Unable to delete role.', dedupeKey: 'role-delete' });
    }
}

onMounted(load);
</script>

<template>
    <Head :title="role?.name ? `Role: ${role.name}` : 'Role'" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 class="text-xl font-semibold tracking-tight">{{ role?.name || 'Role' }}</h1>
                    <p class="text-sm text-muted-foreground">
                        <span v-if="role">
                            <code class="text-xs">{{ role.key }}</code>
                            ·
                            <span v-if="role.is_system">System-managed</span>
                            <span v-else>Custom role</span>
                        </span>
                    </p>
                </div>
                <div class="flex flex-wrap gap-2">
                    <Button as-child variant="outline">
                        <Link :href="adminUrl('/access/roles')">Back</Link>
                    </Button>
                    <Button v-if="canUpdateRoles && role" type="button" variant="secondary" @click="editingMeta = !editingMeta">
                        {{ editingMeta ? 'Close editor' : 'Edit details' }}
                    </Button>
                    <Button v-if="canDeleteRoles && role && !role.is_system" type="button" variant="ghost" @click="onDelete"> Delete </Button>
                </div>
            </div>

            <div
                v-if="forbidden"
                class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100"
            >
                You do not have permission to view this role.
            </div>

            <div v-else-if="notFound" class="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Role not found.</div>

            <div v-else-if="loading" class="space-y-3">
                <Skeleton class="h-10 w-full" />
                <Skeleton class="h-64 w-full" />
            </div>

            <template v-else-if="role">
                <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
                <p v-if="flash" class="text-sm text-emerald-600 dark:text-emerald-400">{{ flash }}</p>

                <div
                    v-if="role.is_system"
                    class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100"
                >
                    This is a system-managed role. It cannot be deleted, and its key cannot be renamed. The Administrator role always receives every
                    registered permission after sync.
                </div>

                <section v-if="editingMeta" class="rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                    <h2 class="mb-4 text-sm font-medium">Role details</h2>
                    <RoleForm
                        mode="edit"
                        :initial="{ key: role.key, name: role.name, description: role.description }"
                        :system-locked="role.is_system"
                        :saving="savingMeta"
                        :errors="fieldErrors"
                        @submit="saveMeta"
                        @cancel="editingMeta = false"
                    />
                </section>

                <section v-else class="rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                    <h2 class="text-sm font-medium">Role details</h2>
                    <dl class="mt-3 grid gap-3 text-sm md:grid-cols-2">
                        <div>
                            <dt class="text-muted-foreground">Name</dt>
                            <dd>{{ role.name }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted-foreground">Key</dt>
                            <dd>
                                <code>{{ role.key }}</code>
                            </dd>
                        </div>
                        <div class="md:col-span-2">
                            <dt class="text-muted-foreground">Description</dt>
                            <dd>{{ role.description || '—' }}</dd>
                        </div>
                    </dl>
                </section>

                <section class="space-y-4">
                    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 class="text-sm font-medium">Permissions</h2>
                            <p class="text-sm text-muted-foreground">
                                Assigned permissions are loaded from the registry. Changes are saved only when you confirm.
                            </p>
                        </div>
                        <Button
                            v-if="canManageRolePermissions"
                            type="button"
                            :disabled="savingPermissions || !permissionsDirty"
                            @click="savePermissions"
                        >
                            {{ savingPermissions ? 'Saving…' : 'Save permissions' }}
                        </Button>
                    </div>

                    <p v-if="!canManageRolePermissions" class="text-sm text-muted-foreground">
                        You need <code class="text-xs">identity.manage_role_permissions</code> to change role permissions.
                    </p>

                    <PermissionSelector
                        v-model="selectedPermissions"
                        :groups="groups"
                        :disabled="!canManageRolePermissions || savingPermissions"
                        :grantable-keys="canManageRolePermissions ? actorPermissions : null"
                    />
                </section>

                <p class="text-xs text-muted-foreground">
                    Signed in as {{ page.props.auth.user?.email }}. The backend rejects grants for permissions you do not hold.
                </p>
            </template>
        </div>
    </AppLayout>
</template>
