<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { activateUser, deactivateUser, getUser } from '@/lib/users-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { DirectoryUser } from '@/types/identity';
import { Head, Link } from '@inertiajs/vue3';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{ userId: string }>();

const { canViewUsers, canUpdateUsers, canActivateUsers, canDeactivateUsers, canManageUserRoles } = useCmsPermissions();

const user = ref<DirectoryUser | null>(null);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const acting = ref(false);

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Users', href: adminUrl('/users') },
    { title: user.value?.name ?? 'User', href: adminUrl(`/users/${props.userId}`) },
]);

async function load() {
    if (!canViewUsers.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        user.value = await getUser(props.userId);
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load user.';
        }
    } finally {
        loading.value = false;
    }
}

async function deactivate() {
    if (!user.value || !canDeactivateUsers.value) return;
    if (!confirm('Deactivate this account?')) return;
    acting.value = true;
    try {
        user.value = await deactivateUser(user.value.id);
        toast.success('User deactivated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Deactivation failed.';
        notifyApiError(err, { fallback: 'Deactivation failed.', dedupeKey: 'user-deactivate' });
    } finally {
        acting.value = false;
    }
}

async function activate() {
    if (!user.value || !canActivateUsers.value) return;
    acting.value = true;
    try {
        user.value = await activateUser(user.value.id);
        toast.success('User activated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Activation failed.';
        notifyApiError(err, { fallback: 'Activation failed.', dedupeKey: 'user-activate' });
    } finally {
        acting.value = false;
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head :title="user?.name ?? 'User'" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <div class="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p class="text-sm text-muted-foreground">
                        <Link :href="adminUrl('/users')" class="hover:underline">← Users</Link>
                    </p>
                    <h1 class="mt-2 text-[22px] font-semibold tracking-tight">{{ user?.name ?? 'User' }}</h1>
                    <p v-if="user" class="mt-1 text-sm text-muted-foreground">{{ user.email }}</p>
                </div>
                <div class="flex flex-wrap gap-2">
                    <Button v-if="canUpdateUsers" as-child variant="secondary">
                        <Link :href="adminUrl(`/users/${userId}/edit`)">Edit profile</Link>
                    </Button>
                    <Button v-if="canManageUserRoles || canViewUsers" as-child variant="outline">
                        <Link :href="adminUrl(`/users/${userId}/access`)">Manage access</Link>
                    </Button>
                    <Button v-if="canDeactivateUsers && user?.is_active" variant="destructive" :disabled="acting" @click="deactivate">
                        Deactivate
                    </Button>
                    <Button v-if="canActivateUsers && user && !user.is_active" :disabled="acting" @click="activate">Activate</Button>
                </div>
            </div>

            <p v-if="forbidden" class="text-sm text-destructive">You do not have permission to view this user.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>
            <div v-if="loading"><Skeleton class="h-40 w-full" /></div>

            <template v-else-if="user && !forbidden">
                <dl class="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                        <dt class="text-muted-foreground">Status</dt>
                        <dd>{{ user.is_active ? 'Active' : 'Inactive' }}</dd>
                    </div>
                    <div>
                        <dt class="text-muted-foreground">Email verified</dt>
                        <dd>{{ user.email_verified_at ? 'Yes' : 'No' }}</dd>
                    </div>
                    <div>
                        <dt class="text-muted-foreground">Roles</dt>
                        <dd>{{ user.roles?.map((r) => r.name).join(', ') || '—' }}</dd>
                    </div>
                    <div>
                        <dt class="text-muted-foreground">Created</dt>
                        <dd>{{ user.created_at || '—' }}</dd>
                    </div>
                    <div>
                        <dt class="text-muted-foreground">Updated</dt>
                        <dd>{{ user.updated_at || '—' }}</dd>
                    </div>
                </dl>
            </template>
        </div>
    </AppLayout>
</template>
