<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import {
    activateExtension,
    approveExtensionPermissions,
    deactivateExtension,
    getExtension,
    getExtensionPermissions,
    updateExtension,
} from '@/lib/extensions-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { ExtensionPackage, ExtensionPermissionSummary } from '@/types/extensions';
import { Head, Link } from '@inertiajs/vue3';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{ extensionId: string }>();

const { canViewExtensions, canActivateExtensions, canDeactivateExtensions, canUpdateExtensions, canApproveExtensionPermissions } =
    useCmsPermissions();

const extension = ref<ExtensionPackage | null>(null);
const permissionSummary = ref<ExtensionPermissionSummary | null>(null);
const selectedApprovals = ref<string[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const acting = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Extensions', href: adminUrl('/extensions') },
    { title: extension.value?.name ?? 'Extension', href: adminUrl(`/extensions/${props.extensionId}`) },
]);

async function load() {
    if (!canViewExtensions.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        extension.value = await getExtension(props.extensionId);
        permissionSummary.value = await getExtensionPermissions(props.extensionId);
        selectedApprovals.value = [...(permissionSummary.value.approved || [])];
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load extension.';
        }
    } finally {
        loading.value = false;
    }
}

function toggleApproval(key: string) {
    if (selectedApprovals.value.includes(key)) {
        selectedApprovals.value = selectedApprovals.value.filter((item) => item !== key);
    } else {
        selectedApprovals.value = [...selectedApprovals.value, key];
    }
}

async function saveApprovals() {
    if (!extension.value || !canApproveExtensionPermissions.value) {
        return;
    }
    acting.value = true;
    error.value = null;
    try {
        const result = await approveExtensionPermissions(extension.value.id, selectedApprovals.value);
        extension.value = result.extension;
        permissionSummary.value = result.permissions;
        toast.success('Extension permissions updated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Permission approval failed.';
        notifyApiError(err, { fallback: 'Permission approval failed.', dedupeKey: 'extension-permissions' });
    } finally {
        acting.value = false;
    }
}

async function activate() {
    if (!extension.value) return;
    acting.value = true;
    try {
        extension.value = await activateExtension(extension.value.id);
        permissionSummary.value = await getExtensionPermissions(extension.value.id);
        toast.success('Extension activated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Activation failed.';
        notifyApiError(err, { fallback: 'Activation failed.', dedupeKey: 'extension-show-activate' });
    } finally {
        acting.value = false;
    }
}

async function deactivate() {
    if (!extension.value) return;
    acting.value = true;
    try {
        extension.value = await deactivateExtension(extension.value.id);
        toast.success('Extension deactivated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Deactivation failed.';
        notifyApiError(err, { fallback: 'Deactivation failed.', dedupeKey: 'extension-show-deactivate' });
    } finally {
        acting.value = false;
    }
}

async function onUpdate(event: Event) {
    const input = event.target as HTMLInputElement;
    const selected = input.files?.[0];
    if (!selected || !extension.value || !canUpdateExtensions.value) {
        return;
    }
    acting.value = true;
    error.value = null;
    try {
        const result = await updateExtension(extension.value.id, selected);
        extension.value = result.extension;
        permissionSummary.value = await getExtensionPermissions(extension.value.id);
        selectedApprovals.value = [...(permissionSummary.value.approved || [])];
        toast.success('Extension package updated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : ((err as { error?: { message?: string } })?.error?.message ?? 'Update failed.');
        notifyApiError(err, { fallback: 'Update failed.', dedupeKey: 'extension-show-update' });
    } finally {
        acting.value = false;
        input.value = '';
    }
}

function permissionKey(perm: string | { key: string }): string {
    return typeof perm === 'string' ? perm : perm.key;
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head :title="extension?.name ?? 'Extension'" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <div class="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p class="text-sm text-muted-foreground">
                        <Link :href="adminUrl('/extensions')" class="hover:underline">← Extensions</Link>
                    </p>
                    <h1 class="mt-2 text-[22px] font-semibold tracking-tight">{{ extension?.name ?? 'Extension' }}</h1>
                    <p v-if="extension" class="mt-1 text-sm text-muted-foreground">
                        {{ extension.extension_id }} · v{{ extension.version }} · {{ extension.package_type }}
                        <span v-if="extension.is_active"> · Active</span>
                    </p>
                </div>
                <div class="flex flex-wrap gap-2">
                    <Button v-if="canActivateExtensions && extension && !extension.is_active" :disabled="acting" @click="activate"> Activate </Button>
                    <Button v-if="canDeactivateExtensions && extension?.is_active" variant="outline" :disabled="acting" @click="deactivate">
                        Deactivate
                    </Button>
                    <Button v-if="canUpdateExtensions" variant="secondary" :disabled="acting" @click="fileInput?.click()"> Update package </Button>
                    <input ref="fileInput" type="file" accept=".zip,application/zip" class="hidden" @change="onUpdate" />
                </div>
            </div>

            <p v-if="forbidden" class="text-sm text-destructive">You do not have permission to view this extension.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>
            <div v-if="loading"><Skeleton class="h-48 w-full" /></div>

            <template v-else-if="extension && !forbidden">
                <section class="space-y-2">
                    <h2 class="text-lg font-medium">Details</h2>
                    <p class="text-sm text-muted-foreground">{{ extension.description || 'No description provided.' }}</p>
                    <p class="text-sm">Requires Branble {{ extension.required_bhekor_version || '—' }}</p>
                    <p v-if="extension.runtime_target" class="text-sm">
                        Runtime: {{ extension.runtime_target }}
                        <span v-if="extension.runtime_min_version"> (≥ {{ extension.runtime_min_version }})</span>
                    </p>
                </section>

                <section class="space-y-3">
                    <h2 class="text-lg font-medium">Permission approval</h2>
                    <p class="text-sm text-muted-foreground">Review each requested capability. There is no generic “trust this plugin” switch.</p>
                    <ul v-if="permissionSummary?.requested?.length" class="divide-y rounded-lg border text-sm">
                        <li
                            v-for="perm in permissionSummary.requested"
                            :key="permissionKey(perm)"
                            class="flex flex-wrap items-start justify-between gap-3 p-3"
                        >
                            <div>
                                <p class="font-medium">{{ permissionKey(perm) }}</p>
                                <p class="text-muted-foreground">
                                    {{ typeof perm === 'string' ? '' : perm.description || perm.reason || 'Requested by package' }}
                                </p>
                            </div>
                            <label v-if="canApproveExtensionPermissions" class="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    :checked="selectedApprovals.includes(permissionKey(perm))"
                                    @change="toggleApproval(permissionKey(perm))"
                                />
                                Approve
                            </label>
                            <span v-else class="text-muted-foreground">
                                {{ selectedApprovals.includes(permissionKey(perm)) ? 'Approved' : 'Pending' }}
                            </span>
                        </li>
                    </ul>
                    <p v-else class="text-sm text-muted-foreground">This extension did not request permissions.</p>
                    <Button v-if="canApproveExtensionPermissions && permissionSummary?.requested?.length" :disabled="acting" @click="saveApprovals">
                        Save approvals
                    </Button>
                </section>

                <section class="space-y-2">
                    <h2 class="text-lg font-medium">Contributions</h2>
                    <ul v-if="extension.contributions?.length" class="divide-y rounded-lg border text-sm">
                        <li v-for="row in extension.contributions" :key="row.id" class="flex justify-between gap-2 p-3">
                            <span
                                ><span class="font-medium">{{ row.contribution_type }}</span> · {{ row.contribution_key }}</span
                            >
                            <span class="text-muted-foreground">{{ row.is_registered ? 'Registered' : 'Stored' }}</span>
                        </li>
                    </ul>
                    <p v-else class="text-sm text-muted-foreground">No contributions declared.</p>
                </section>

                <section v-if="extension.events?.length" class="space-y-2">
                    <h2 class="text-lg font-medium">History</h2>
                    <ul class="divide-y rounded-lg border text-sm">
                        <li v-for="event in extension.events" :key="event.id" class="p-3">
                            {{ event.event_type }}
                            <span v-if="event.from_version"> from {{ event.from_version }}</span>
                            <span v-if="event.to_version"> to {{ event.to_version }}</span>
                            <span class="text-muted-foreground"> · {{ event.created_at }}</span>
                        </li>
                    </ul>
                </section>
            </template>
        </div>
    </AppLayout>
</template>
