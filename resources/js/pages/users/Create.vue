<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { listRoles } from '@/lib/identity-api';
import { createUser } from '@/lib/users-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { RoleItem } from '@/types/identity';
import { Head, Link, router } from '@inertiajs/vue3';
import { onMounted, ref } from 'vue';

const { canCreateUsers } = useCmsPermissions();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Users', href: adminUrl('/users') },
    { title: 'Create', href: adminUrl('/users/create') },
];

const roles = ref<RoleItem[]>([]);
const name = ref('');
const email = ref('');
const password = ref('');
const passwordConfirmation = ref('');
const role = ref('');
const isActive = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});

onMounted(async () => {
    try {
        const result = await listRoles({ per_page: 100, sort: 'name' });
        roles.value = result.items;
    } catch {
        // Role list may be forbidden; creation can still proceed without an initial role.
    }
});

async function submit() {
    if (!canCreateUsers.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
        const user = await createUser({
            name: name.value,
            email: email.value,
            password: password.value,
            password_confirmation: passwordConfirmation.value,
            role: role.value || null,
            is_active: isActive.value,
        });
        toast.success('User created.');
        router.visit(adminUrl(`/users/${user.id}`));
    } catch (err) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err instanceof ApiClientError ? err.message : 'Unable to create user.';
        notifyApiError(err, { fallback: 'Unable to create user.', dedupeKey: 'user-create' });
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <Head title="Create user" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-xl flex-col gap-6 text-foreground p-4 md:p-6">
            <div>
                <p class="text-sm text-foreground">
                    <Link :href="adminUrl('/users')" class="hover:underline">← Users</Link>
                </p>
                <h1 class="mt-2 text-[22px] font-semibold tracking-tight">Create user</h1>
                <p class="mt-1 text-sm text-foreground">
                    Sets an initial password. Invitation email delivery is not configured in this milestone.
                </p>
            </div>

            <p v-if="!canCreateUsers" class="text-sm text-destructive">You do not have permission to create users.</p>

            <form v-else class="space-y-4" @submit.prevent="submit">
                <div class="space-y-2">
                    <Label for="name">Name</Label>
                    <Input id="name" v-model="name" required />
                    <p v-if="fieldErrors.name" class="text-xs text-destructive">{{ fieldErrors.name }}</p>
                </div>
                <div class="space-y-2">
                    <Label for="email">Email</Label>
                    <Input id="email" v-model="email" type="email" required />
                    <p v-if="fieldErrors.email" class="text-xs text-destructive">{{ fieldErrors.email }}</p>
                </div>
                <div class="space-y-2">
                    <Label for="password">Password</Label>
                    <Input id="password" v-model="password" type="password" required autocomplete="new-password" />
                    <p v-if="fieldErrors.password" class="text-xs text-destructive">{{ fieldErrors.password }}</p>
                </div>
                <div class="space-y-2">
                    <Label for="password_confirmation">Confirm password</Label>
                    <Input id="password_confirmation" v-model="passwordConfirmation" type="password" required autocomplete="new-password" />
                </div>
                <div class="space-y-2">
                    <Label for="role">Initial role</Label>
                    <select id="role" v-model="role" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                        <option value="">None</option>
                        <option v-for="item in roles" :key="item.key" :value="item.key">{{ item.name }}</option>
                    </select>
                    <p v-if="fieldErrors.role" class="text-xs text-destructive">{{ fieldErrors.role }}</p>
                </div>
                <label class="flex items-center gap-2 text-sm">
                    <input v-model="isActive" type="checkbox" />
                    Account is active
                </label>
                <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
                <Button type="submit" :disabled="saving">{{ saving ? 'Creating…' : 'Create user' }}</Button>
            </form>
        </div>
    </AppLayout>
</template>
