<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { getUser, updateUser } from '@/lib/users-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { DirectoryUser } from '@/types/identity';
import { Head, Link, router } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{ userId: string }>();

const { canUpdateUsers, canViewUsers } = useCmsPermissions();

const user = ref<DirectoryUser | null>(null);
const name = ref('');
const email = ref('');
const password = ref('');
const passwordConfirmation = ref('');
const loading = ref(true);
const saving = ref(false);
const forbidden = ref(false);
const error = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const dirty = ref(false);

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Users', href: adminUrl('/users') },
    { title: user.value?.name ?? 'User', href: adminUrl(`/users/${props.userId}`) },
    { title: 'Edit', href: adminUrl(`/users/${props.userId}/edit`) },
]);

async function load() {
    if (!canUpdateUsers.value && !canViewUsers.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    if (!canUpdateUsers.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    try {
        user.value = await getUser(props.userId);
        name.value = user.value.name;
        email.value = user.value.email;
        dirty.value = false;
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

watch([name, email, password, passwordConfirmation], () => {
    if (!loading.value) {
        dirty.value = true;
    }
});

function onBeforeUnload(event: BeforeUnloadEvent) {
    if (dirty.value) {
        event.preventDefault();
        event.returnValue = '';
    }
}

onMounted(() => {
    window.addEventListener('beforeunload', onBeforeUnload);
    void load();
});

onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', onBeforeUnload);
});

async function submit() {
    if (!canUpdateUsers.value) return;
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
        const payload: {
            name: string;
            email: string;
            password?: string;
            password_confirmation?: string;
        } = {
            name: name.value,
            email: email.value,
        };
        if (password.value) {
            payload.password = password.value;
            payload.password_confirmation = passwordConfirmation.value;
        }
        const updated = await updateUser(props.userId, payload);
        dirty.value = false;
        toast.success('User updated.');
        router.visit(adminUrl(`/users/${updated.id}`));
    } catch (err) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err instanceof ApiClientError ? err.message : 'Unable to update user.';
        notifyApiError(err, { fallback: 'Unable to update user.', dedupeKey: 'user-update' });
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <Head title="Edit user" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 md:p-6">
            <div>
                <p class="text-sm text-muted-foreground">
                    <Link :href="adminUrl(`/users/${userId}`)" class="hover:underline">← User</Link>
                </p>
                <h1 class="mt-2 text-[22px] font-semibold tracking-tight">Edit user</h1>
            </div>

            <p v-if="forbidden" class="text-sm text-destructive">You do not have permission to edit this user.</p>
            <div v-else-if="loading"><Skeleton class="h-48 w-full" /></div>

            <form v-else class="space-y-4" @submit.prevent="submit">
                <div class="space-y-2">
                    <Label for="name">Name</Label>
                    <Input id="name" v-model="name" required />
                    <p v-if="fieldErrors.name" class="text-xs text-destructive">{{ fieldErrors.name }}</p>
                </div>
                <div class="space-y-2">
                    <Label for="email">Email</Label>
                    <Input id="email" v-model="email" type="email" required />
                    <p class="text-xs text-muted-foreground">Changing email clears email verification until re-verified.</p>
                    <p v-if="fieldErrors.email" class="text-xs text-destructive">{{ fieldErrors.email }}</p>
                </div>
                <div class="space-y-2">
                    <Label for="password">New password (optional)</Label>
                    <Input id="password" v-model="password" type="password" autocomplete="new-password" />
                    <p v-if="fieldErrors.password" class="text-xs text-destructive">{{ fieldErrors.password }}</p>
                </div>
                <div class="space-y-2">
                    <Label for="password_confirmation">Confirm new password</Label>
                    <Input id="password_confirmation" v-model="passwordConfirmation" type="password" autocomplete="new-password" />
                </div>
                <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
                <div class="flex gap-2">
                    <Button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save changes' }}</Button>
                    <Button as-child type="button" variant="outline">
                        <Link :href="adminUrl(`/users/${userId}`)">Cancel</Link>
                    </Button>
                </div>
            </form>
        </div>
    </AppLayout>
</template>
