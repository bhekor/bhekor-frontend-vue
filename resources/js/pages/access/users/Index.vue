<script setup lang="ts">
import AccessSummary from '@/components/access/AccessSummary.vue';
import DirectPermissionAssignment from '@/components/access/DirectPermissionAssignment.vue';
import UserRoleAssignment from '@/components/access/UserRoleAssignment.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { getUserAccess, listPermissionGroups, listRoles, syncUserDirectPermissions, syncUserRoles } from '@/lib/identity-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem, SharedData } from '@/types';
import type { PermissionGroupItem, RoleItem, UserAccess } from '@/types/identity';
import { Head, Link, usePage } from '@inertiajs/vue3';
import { onMounted, ref, watch } from 'vue';

const props = defineProps<{
    initialUserId?: string | null;
}>();

const page = usePage<SharedData>();
const { canViewUsers, canManageUserRoles, canManageUserPermissions, canViewRoles, permissions: actorPermissions } = useCmsPermissions();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Users', href: adminUrl('/users') },
    { title: 'User Access', href: adminUrl('/access/users') },
];

const lookupId = ref(props.initialUserId || '');
const access = ref<UserAccess | null>(null);
const roles = ref<RoleItem[]>([]);
const groups = ref<PermissionGroupItem[]>([]);
const loadingLookup = ref(false);
const loadingCatalog = ref(false);
const savingRoles = ref(false);
const savingPermissions = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const forbidden = ref(false);

async function loadCatalog() {
    if (!canViewRoles.value && !canManageUserRoles.value && !canManageUserPermissions.value) {
        return;
    }

    loadingCatalog.value = true;
    try {
        const tasks: Promise<unknown>[] = [];
        if (canManageUserRoles.value || canViewRoles.value) {
            tasks.push(
                listRoles({ per_page: 100, sort: 'name' }).then((result) => {
                    roles.value = result.items;
                }),
            );
        }
        if (canManageUserPermissions.value || canViewRoles.value) {
            tasks.push(
                listPermissionGroups().then((result) => {
                    groups.value = result;
                }),
            );
        }
        await Promise.all(tasks);
    } catch (err) {
        // Catalog failures should not block viewing access summaries.
        if (!(err instanceof ApiClientError && err.status === 403)) {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load role/permission catalogues.';
        }
    } finally {
        loadingCatalog.value = false;
    }
}

async function loadAccess(userId: string) {
    if (!canViewUsers.value) {
        forbidden.value = true;
        return;
    }

    loadingLookup.value = true;
    error.value = null;
    flash.value = null;
    forbidden.value = false;

    try {
        access.value = await getUserAccess(userId);
        lookupId.value = access.value.id;
        if (typeof window !== 'undefined' && window.history.replaceState) {
            window.history.replaceState({}, '', adminUrl(`/access/users/${access.value.id}`));
        }
    } catch (err) {
        access.value = null;
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else if (err instanceof ApiClientError && err.status === 404) {
            error.value = 'User not found for that public ID.';
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load user access.';
        }
    } finally {
        loadingLookup.value = false;
    }
}

function onLookup() {
    const id = lookupId.value.trim();
    if (!id) {
        error.value = 'Enter a user public UUID.';
        return;
    }
    void loadAccess(id);
}

function loadSelf() {
    const id = page.props.auth.user?.public_id;
    if (!id) {
        error.value = 'Your account public ID is not available in the shared session props.';
        return;
    }
    lookupId.value = id;
    void loadAccess(id);
}

async function saveRoles(roleKeys: string[]) {
    if (!access.value || !canManageUserRoles.value) {
        return;
    }
    if (!window.confirm('Replace this user’s roles with the selected set?')) {
        return;
    }

    savingRoles.value = true;
    error.value = null;
    flash.value = null;

    try {
        access.value = await syncUserRoles(access.value.id, roleKeys);
        flash.value = 'User roles updated.';
        toast.success(flash.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to update user roles.';
        notifyApiError(err, { fallback: 'Unable to update user roles.', dedupeKey: 'access-user-roles' });
    } finally {
        savingRoles.value = false;
    }
}

async function saveDirectPermissions(permissions: string[]) {
    if (!access.value || !canManageUserPermissions.value) {
        return;
    }
    if (!window.confirm('Replace this user’s direct permission grants with the selected set?')) {
        return;
    }

    savingPermissions.value = true;
    error.value = null;
    flash.value = null;

    try {
        access.value = await syncUserDirectPermissions(access.value.id, permissions);
        flash.value = 'Direct permissions updated.';
        toast.success(flash.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to update direct permissions.';
        notifyApiError(err, { fallback: 'Unable to update direct permissions.', dedupeKey: 'access-user-permissions' });
    } finally {
        savingPermissions.value = false;
    }
}

watch(
    () => props.initialUserId,
    (value) => {
        if (value) {
            lookupId.value = value;
            void loadAccess(value);
        }
    },
);

onMounted(async () => {
    if (!canViewUsers.value) {
        forbidden.value = true;
        return;
    }
    await loadCatalog();
    if (props.initialUserId) {
        await loadAccess(props.initialUserId);
    }
});
</script>

<template>
    <Head title="User Access" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
            <div>
                <h1 class="text-xl font-semibold tracking-tight">User Access</h1>
                <p class="text-sm text-muted-foreground">
                    Manage roles and direct permissions for a user. Prefer opening access from the
                    <Link :href="adminUrl('/users')" class="underline">user directory</Link>, or look up a public UUID below.
                </p>
            </div>

            <div
                v-if="forbidden"
                class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100"
            >
                You do not have permission to view user access.
            </div>

            <template v-else>
                <section class="space-y-3 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                    <Label for="user-id">User public UUID</Label>
                    <div class="flex flex-col gap-2 sm:flex-row">
                        <Input id="user-id" v-model="lookupId" class="flex-1 font-mono text-sm" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
                        <Button type="button" :disabled="loadingLookup" @click="onLookup">
                            {{ loadingLookup ? 'Loading…' : 'Load access' }}
                        </Button>
                        <Button type="button" variant="outline" :disabled="loadingLookup" @click="loadSelf">Load my access</Button>
                    </div>
                </section>

                <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
                <p v-if="flash" class="text-sm text-emerald-600 dark:text-emerald-400">{{ flash }}</p>

                <div v-if="loadingLookup" class="space-y-3">
                    <Skeleton class="h-32 w-full" />
                </div>

                <template v-else-if="access">
                    <AccessSummary :access="access" />
                    <p class="text-sm">
                        <Link :href="adminUrl(`/users/${access.id}`)" class="underline">Open user profile</Link>
                        ·
                        <Link :href="adminUrl(`/users/${access.id}/edit`)" class="underline">Edit profile</Link>
                    </p>

                    <div v-if="loadingCatalog" class="text-sm text-muted-foreground">Loading catalogues…</div>

                    <UserRoleAssignment
                        v-if="canManageUserRoles || (access.roles && access.roles.length)"
                        :roles="roles"
                        :assigned="access.roles ?? []"
                        :disabled="!canManageUserRoles"
                        :saving="savingRoles"
                        @save="saveRoles"
                    />
                    <p v-else-if="!canManageUserRoles" class="text-sm text-muted-foreground">
                        You need <code class="text-xs">identity.manage_user_roles</code> to change roles.
                    </p>

                    <DirectPermissionAssignment
                        v-if="canManageUserPermissions"
                        :groups="groups"
                        :assigned="access.direct_permissions ?? []"
                        :grantable-keys="actorPermissions"
                        :saving="savingPermissions"
                        @save="saveDirectPermissions"
                    />
                    <section v-else class="space-y-2">
                        <h3 class="text-sm font-medium">Direct permission grants</h3>
                        <ul
                            v-if="access.direct_permissions?.length"
                            class="rounded-xl border border-sidebar-border/70 p-3 text-sm dark:border-sidebar-border"
                        >
                            <li v-for="key in access.direct_permissions" :key="key">
                                <code class="text-xs">{{ key }}</code>
                            </li>
                        </ul>
                        <p v-else class="text-sm text-muted-foreground">No direct grants.</p>
                        <p class="text-sm text-muted-foreground">
                            You need <code class="text-xs">identity.manage_user_permissions</code> to change direct grants.
                        </p>
                    </section>
                </template>
            </template>
        </div>
    </AppLayout>
</template>
