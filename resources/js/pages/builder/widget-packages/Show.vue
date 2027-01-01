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
    getWidgetPackage,
    getWidgetPackageImpact,
    updateWidgetPackage,
} from '@/lib/widget-packages-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { WidgetPackage, WidgetPackageDocumentImpact } from '@/types/widget-packages';
import { Head, Link } from '@inertiajs/vue3';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{ packageId: string }>();

const { canViewWidgetPackages, canActivateWidgetPackages, canDeactivateWidgetPackages, canUpdateWidgetPackages } = useCmsPermissions();

const item = ref<WidgetPackage | null>(null);
const impact = ref<WidgetPackageDocumentImpact[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const acting = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Widget packages', href: adminUrl('/builder/widget-packages') },
    { title: item.value?.name ?? 'Package', href: adminUrl(`/builder/widget-packages/${props.packageId}`) },
]);

async function load() {
    if (!canViewWidgetPackages.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        item.value = await getWidgetPackage(props.packageId);
        const impactResult = await getWidgetPackageImpact(props.packageId);
        impact.value = impactResult.documents;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load widget package.';
        }
    } finally {
        loading.value = false;
    }
}

async function activate() {
    if (!item.value) return;
    acting.value = true;
    try {
        item.value = await activateWidgetPackage(item.value.id);
        toast.success('Widget package activated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Activation failed.';
        notifyApiError(err, { fallback: 'Activation failed.', dedupeKey: 'widget-package-show-activate' });
    } finally {
        acting.value = false;
    }
}

async function deactivate() {
    if (!item.value) return;
    acting.value = true;
    try {
        item.value = await deactivateWidgetPackage(item.value.id, false);
        toast.success('Widget package deactivated.');
    } catch (err) {
        if (err instanceof ApiClientError && err.code === 'VALIDATION_FAILED') {
            const force = confirm(`${err.message}\n\nForce deactivate?`);
            if (force) {
                try {
                    item.value = await deactivateWidgetPackage(item.value.id, true);
                    toast.success('Widget package force-deactivated.');
                    return;
                } catch (forcedErr) {
                    error.value = forcedErr instanceof ApiClientError ? forcedErr.message : 'Forced deactivation failed.';
                    notifyApiError(forcedErr, { fallback: 'Forced deactivation failed.', dedupeKey: 'widget-package-show-deactivate' });
                    return;
                }
            }
        }
        error.value = err instanceof ApiClientError ? err.message : 'Deactivation failed.';
        notifyApiError(err, { fallback: 'Deactivation failed.', dedupeKey: 'widget-package-show-deactivate' });
    } finally {
        acting.value = false;
    }
}

async function onUpdate(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !item.value || !canUpdateWidgetPackages.value) {
        return;
    }
    if (!confirm('Update this widget package to the selected archive version?')) {
        input.value = '';
        return;
    }
    acting.value = true;
    error.value = null;
    try {
        const result = await updateWidgetPackage(item.value.id, file);
        item.value = result.package;
        toast.success('Widget package updated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Update failed.';
        notifyApiError(err, { fallback: 'Update failed.', dedupeKey: 'widget-package-update' });
    } finally {
        acting.value = false;
        input.value = '';
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head :title="item?.name ?? 'Widget package'" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <p v-if="forbidden" class="text-sm text-destructive">You do not have permission to view widget packages.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>

            <div v-if="loading" class="space-y-3">
                <Skeleton class="h-10 w-1/2" />
                <Skeleton class="h-40 w-full" />
            </div>

            <template v-else-if="item && !forbidden">
                <div class="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 class="text-[22px] font-semibold tracking-tight">{{ item.name }}</h1>
                        <p class="mt-1 text-sm text-muted-foreground">
                            {{ item.package_key }} · v{{ item.version }} · {{ item.status }}
                            <span v-if="item.is_active"> · active</span>
                        </p>
                        <p v-if="item.description" class="mt-2 max-w-2xl text-sm text-muted-foreground">{{ item.description }}</p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Button v-if="canActivateWidgetPackages && !item.is_active" :disabled="acting" @click="activate">Activate</Button>
                        <Button v-if="canDeactivateWidgetPackages && item.is_active" variant="outline" :disabled="acting" @click="deactivate">
                            Deactivate
                        </Button>
                        <template v-if="canUpdateWidgetPackages">
                            <input ref="fileInput" type="file" accept=".zip,application/zip" class="hidden" @change="onUpdate" />
                            <Button variant="secondary" :disabled="acting" @click="fileInput?.click()">Update package</Button>
                        </template>
                        <Button as-child variant="outline">
                            <Link :href="adminUrl('/builder/widget-packages')">Back</Link>
                        </Button>
                    </div>
                </div>

                <section class="space-y-2 rounded-lg border p-4">
                    <h2 class="text-sm font-semibold">Provenance &amp; integrity</h2>
                    <dl class="grid gap-2 text-sm md:grid-cols-2">
                        <div>
                            <dt class="text-muted-foreground">Checksum (SHA-256)</dt>
                            <dd class="break-all font-mono text-xs">{{ item.checksum_sha256 || '—' }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted-foreground">Marketplace package</dt>
                            <dd>{{ item.marketplace_package_public_id || 'Direct upload' }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted-foreground">Required Branble</dt>
                            <dd>{{ item.required_bhekor_version || '—' }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted-foreground">Installed</dt>
                            <dd>{{ item.installed_at || '—' }}</dd>
                        </div>
                    </dl>
                    <p class="text-xs text-muted-foreground">{{ item.authenticity_note }}</p>
                </section>

                <section class="space-y-2 rounded-lg border p-4">
                    <h2 class="text-sm font-semibold">Provided widgets</h2>
                    <ul class="divide-y">
                        <li v-for="widget in item.widgets" :key="widget.type" class="py-2 text-sm">
                            <div class="font-medium">{{ widget.name }}</div>
                            <div class="text-muted-foreground">{{ widget.type }} · {{ widget.category }}</div>
                            <p v-if="widget.description" class="mt-1 text-muted-foreground">{{ widget.description }}</p>
                        </li>
                    </ul>
                </section>

                <section class="space-y-2 rounded-lg border p-4">
                    <h2 class="text-sm font-semibold">Document impact</h2>
                    <p v-if="impact.length === 0" class="text-sm text-muted-foreground">No Builder documents currently reference these widgets.</p>
                    <ul v-else class="space-y-2 text-sm">
                        <li v-for="doc in impact" :key="doc.id" class="rounded border px-3 py-2">
                            <Link :href="adminUrl(`/builder/${doc.id}`)" class="font-medium hover:underline">{{ doc.title }}</Link>
                            <div class="text-muted-foreground">{{ doc.type }} · {{ doc.widget_types.join(', ') }}</div>
                        </li>
                    </ul>
                </section>

                <section v-if="item.events?.length" class="space-y-2 rounded-lg border p-4">
                    <h2 class="text-sm font-semibold">Lifecycle events</h2>
                    <ul class="space-y-1 text-sm text-muted-foreground">
                        <li v-for="event in item.events" :key="event.id">
                            {{ event.event_type }} · {{ event.from_version || '—' }} → {{ event.to_version || '—' }} ·
                            {{ event.created_at }}
                        </li>
                    </ul>
                </section>
            </template>
        </div>
    </AppLayout>
</template>
