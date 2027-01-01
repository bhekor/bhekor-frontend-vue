<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { getMarketplacePackage, installMarketplacePackage } from '@/lib/marketplace-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { MarketplacePackage } from '@/types/marketplace';
import { Head, Link } from '@inertiajs/vue3';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{ packageId: string }>();

const { canViewMarketplace, canInstallMarketplace, canManageMarketplace } = useCmsPermissions();

const item = ref<MarketplacePackage | null>(null);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const installing = ref(false);
const installMessage = ref<string | null>(null);

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Marketplace', href: adminUrl('/marketplace') },
    { title: item.value?.name || 'Package', href: adminUrl(`/marketplace/packages/${props.packageId}`) },
]);

async function load() {
    if (!canViewMarketplace.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        item.value = await getMarketplacePackage(props.packageId);
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load package.';
        }
    } finally {
        loading.value = false;
    }
}

async function install() {
    if (!item.value || !canInstallMarketplace.value || !item.value.installable) {
        return;
    }
    if (!confirm(`Install ${item.value.name}? Existing domain permission and activation rules still apply.`)) {
        return;
    }
    installing.value = true;
    installMessage.value = null;
    error.value = null;
    try {
        const result = await installMarketplacePackage(item.value.id);
        if (!result.installable) {
            installMessage.value = 'This package type is discoverable but not installable yet.';
            toast.warning(installMessage.value);
        } else if (result.installation.status === 'succeeded') {
            installMessage.value = `Installed successfully (${result.installation.domain_package_identifier || result.installation.domain_public_id}).`;
            toast.success(installMessage.value);
        } else {
            installMessage.value = result.installation.error_message || `Installation status: ${result.installation.status}`;
            toast.error(installMessage.value);
        }
        await load();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Installation failed.';
        notifyApiError(err, { fallback: 'Installation failed.', dedupeKey: 'marketplace-show-install' });
    } finally {
        installing.value = false;
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head :title="item?.name || 'Marketplace package'" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <div v-if="loading" class="space-y-3">
                <Skeleton class="h-10 w-1/2" />
                <Skeleton class="h-40 w-full" />
            </div>

            <p v-else-if="forbidden" class="text-sm text-destructive">You do not have permission to view this package.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>

            <template v-else-if="item">
                <div class="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p class="text-sm text-muted-foreground">{{ item.package_type }} · {{ item.vendor || 'Unknown vendor' }}</p>
                        <h1 class="mt-1 text-[22px] font-semibold tracking-tight">{{ item.name }}</h1>
                        <p class="mt-2 max-w-3xl text-sm text-muted-foreground">
                            {{ item.description || 'No description provided.' }}
                        </p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-if="canInstallMarketplace && item.installable && item.listing_status === 'published'"
                            :disabled="installing"
                            @click="install"
                        >
                            {{ installing ? 'Installing…' : 'Install' }}
                        </Button>
                        <Button v-if="canManageMarketplace" as-child variant="outline">
                            <Link :href="adminUrl(`/marketplace/manage/${item.id}`)">Manage</Link>
                        </Button>
                    </div>
                </div>

                <p v-if="installMessage" class="text-sm text-muted-foreground">{{ installMessage }}</p>
                <p v-if="!item.installable" class="text-sm text-amber-700 dark:text-amber-400">
                    This package type is discoverable but not installable in this milestone.
                </p>

                <div class="grid gap-6 lg:grid-cols-2">
                    <section class="space-y-2 rounded-lg border p-4">
                        <h2 class="font-medium">Details</h2>
                        <dl class="space-y-2 text-sm">
                            <div class="flex justify-between gap-4">
                                <dt class="text-muted-foreground">Version</dt>
                                <dd>{{ item.latest_version || '—' }}</dd>
                            </div>
                            <div class="flex justify-between gap-4">
                                <dt class="text-muted-foreground">Status</dt>
                                <dd>{{ item.listing_status }}</dd>
                            </div>
                            <div class="flex justify-between gap-4">
                                <dt class="text-muted-foreground">Package key</dt>
                                <dd>{{ item.package_key }}</dd>
                            </div>
                            <div class="flex justify-between gap-4">
                                <dt class="text-muted-foreground">Featured</dt>
                                <dd>{{ item.is_featured ? 'Yes' : 'No' }}</dd>
                            </div>
                        </dl>
                    </section>

                    <section class="space-y-2 rounded-lg border p-4">
                        <h2 class="font-medium">Compatibility</h2>
                        <pre class="overflow-x-auto rounded bg-muted/50 p-3 text-xs">{{ JSON.stringify(item.compatibility || {}, null, 2) }}</pre>
                    </section>

                    <section class="space-y-2 rounded-lg border p-4">
                        <h2 class="font-medium">Dependencies</h2>
                        <pre class="overflow-x-auto rounded bg-muted/50 p-3 text-xs">{{ JSON.stringify(item.dependencies || [], null, 2) }}</pre>
                    </section>

                    <section class="space-y-2 rounded-lg border p-4">
                        <h2 class="font-medium">Requested permissions</h2>
                        <pre class="overflow-x-auto rounded bg-muted/50 p-3 text-xs">{{
                            JSON.stringify(item.requested_permissions || [], null, 2)
                        }}</pre>
                    </section>
                </div>

                <section class="space-y-2 rounded-lg border p-4">
                    <h2 class="font-medium">Changelog</h2>
                    <p class="whitespace-pre-wrap text-sm text-muted-foreground">{{ item.changelog || 'No changelog.' }}</p>
                </section>

                <section class="space-y-3 rounded-lg border p-4">
                    <h2 class="font-medium">Versions</h2>
                    <ul v-if="item.versions?.length" class="divide-y text-sm">
                        <li v-for="version in item.versions" :key="version.id" class="flex flex-wrap justify-between gap-2 py-2">
                            <span>{{ version.version }}</span>
                            <span class="text-muted-foreground">
                                {{ version.publication_status }}
                                · {{ version.validation_passed ? 'validated' : 'not validated' }}
                            </span>
                        </li>
                    </ul>
                    <p v-else class="text-sm text-muted-foreground">No versions registered.</p>
                </section>
            </template>
        </div>
    </AppLayout>
</template>
