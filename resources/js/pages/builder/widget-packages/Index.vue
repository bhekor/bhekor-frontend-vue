<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import {
    activateWidgetPackage,
    deactivateWidgetPackage,
    installWidgetPackage,
    listWidgetPackages,
    uninstallWidgetPackage,
} from '@/lib/widget-packages-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { WidgetPackage } from '@/types/widget-packages';
import { Head, Link } from '@inertiajs/vue3';
import { onMounted, ref } from 'vue';

const { canViewWidgetPackages, canInstallWidgetPackages, canActivateWidgetPackages, canDeactivateWidgetPackages, canDeleteWidgetPackages } =
    useCmsPermissions();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Widget packages', href: adminUrl('/builder/widget-packages') },
];

const items = ref<WidgetPackage[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const actingId = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);

async function load() {
    if (!canViewWidgetPackages.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const result = await listWidgetPackages();
        items.value = result.items;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load widget packages.';
        }
    } finally {
        loading.value = false;
    }
}

async function activate(id: string) {
    actingId.value = id;
    try {
        await activateWidgetPackage(id);
        await load();
        toast.success('Widget package activated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Activation failed.';
        notifyApiError(err, { fallback: 'Activation failed.', dedupeKey: 'widget-package-activate' });
    } finally {
        actingId.value = null;
    }
}

async function deactivate(id: string) {
    actingId.value = id;
    try {
        await deactivateWidgetPackage(id, false);
        await load();
        toast.success('Widget package deactivated.');
    } catch (err) {
        if (err instanceof ApiClientError && err.code === 'VALIDATION_FAILED') {
            const force = confirm(`${err.message}\n\nDocuments that use these widgets will show unavailable-widget fallbacks. Force deactivate?`);
            if (force) {
                try {
                    await deactivateWidgetPackage(id, true);
                    await load();
                    toast.success('Widget package force-deactivated.');
                    return;
                } catch (forcedErr) {
                    error.value = forcedErr instanceof ApiClientError ? forcedErr.message : 'Forced deactivation failed.';
                    notifyApiError(forcedErr, { fallback: 'Forced deactivation failed.', dedupeKey: 'widget-package-deactivate' });
                    return;
                }
            }
        }
        error.value = err instanceof ApiClientError ? err.message : 'Deactivation failed.';
        notifyApiError(err, { fallback: 'Deactivation failed.', dedupeKey: 'widget-package-deactivate' });
    } finally {
        actingId.value = null;
    }
}

async function remove(id: string) {
    if (!confirm('Uninstall this widget package? Existing Builder documents are preserved.')) {
        return;
    }
    actingId.value = id;
    try {
        await uninstallWidgetPackage(id, false);
        await load();
        toast.success('Widget package uninstalled.');
    } catch (err) {
        if (err instanceof ApiClientError && err.code === 'VALIDATION_FAILED') {
            const force = confirm(`${err.message}\n\nForce uninstall anyway?`);
            if (force) {
                try {
                    await uninstallWidgetPackage(id, true);
                    await load();
                    toast.success('Widget package force-uninstalled.');
                    return;
                } catch (forcedErr) {
                    error.value = forcedErr instanceof ApiClientError ? forcedErr.message : 'Forced uninstall failed.';
                    notifyApiError(forcedErr, { fallback: 'Forced uninstall failed.', dedupeKey: 'widget-package-uninstall' });
                    return;
                }
            }
        }
        error.value = err instanceof ApiClientError ? err.message : 'Uninstall failed.';
        notifyApiError(err, { fallback: 'Uninstall failed.', dedupeKey: 'widget-package-uninstall' });
    } finally {
        actingId.value = null;
    }
}

async function onInstall(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !canInstallWidgetPackages.value) {
        return;
    }
    if (!confirm('Install this declarative widget package? Confirm you trust the package source.')) {
        input.value = '';
        return;
    }
    actingId.value = 'install';
    error.value = null;
    try {
        await installWidgetPackage(file, true);
        await load();
        toast.success('Widget package installed.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Installation failed.';
        notifyApiError(err, { fallback: 'Installation failed.', dedupeKey: 'widget-package-install' });
    } finally {
        actingId.value = null;
        input.value = '';
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head title="Widget packages" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <div class="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 class="text-[22px] font-semibold tracking-tight">Widget packages</h1>
                    <p class="mt-1 text-sm text-muted-foreground">
                        Declarative marketplace widgets. Packages cannot execute PHP, Rust, Go, or JavaScript.
                    </p>
                </div>
                <div v-if="canInstallWidgetPackages" class="flex gap-2">
                    <input ref="fileInput" type="file" accept=".zip,application/zip" class="hidden" @change="onInstall" />
                    <Button :disabled="actingId === 'install'" @click="fileInput?.click()">Install package</Button>
                </div>
            </div>

            <p v-if="forbidden" class="text-sm text-destructive">You do not have permission to view widget packages.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>

            <div v-if="loading" class="space-y-3">
                <Skeleton class="h-16 w-full" />
                <Skeleton class="h-16 w-full" />
            </div>

            <div v-else-if="!forbidden && items.length === 0" class="text-sm text-muted-foreground">No widget packages installed yet.</div>

            <ul v-else-if="!forbidden" class="divide-y rounded-lg border">
                <li v-for="row in items" :key="row.id" class="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                            <Link :href="adminUrl(`/builder/widget-packages/${row.id}`)" class="font-medium hover:underline">
                                {{ row.name }}
                            </Link>
                            <span v-if="row.is_active" class="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">Active</span>
                            <span class="rounded bg-muted px-1.5 py-0.5 text-xs">{{ row.status }}</span>
                        </div>
                        <p class="mt-1 text-sm text-muted-foreground">
                            {{ row.package_key }} · v{{ row.version }} · {{ row.widgets?.length ?? 0 }} widgets
                        </p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-if="canActivateWidgetPackages && !row.is_active"
                            size="sm"
                            variant="secondary"
                            :disabled="actingId === row.id"
                            @click="activate(row.id)"
                        >
                            Activate
                        </Button>
                        <Button
                            v-if="canDeactivateWidgetPackages && row.is_active"
                            size="sm"
                            variant="outline"
                            :disabled="actingId === row.id"
                            @click="deactivate(row.id)"
                        >
                            Deactivate
                        </Button>
                        <Button
                            v-if="canDeleteWidgetPackages && !row.is_active"
                            size="sm"
                            variant="outline"
                            :disabled="actingId === row.id"
                            @click="remove(row.id)"
                        >
                            Uninstall
                        </Button>
                    </div>
                </li>
            </ul>
        </div>
    </AppLayout>
</template>
