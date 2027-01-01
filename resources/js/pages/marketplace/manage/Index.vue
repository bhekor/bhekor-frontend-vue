<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { listMarketplacePackages, publishMarketplacePackage, unpublishMarketplacePackage } from '@/lib/marketplace-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { MarketplacePackage } from '@/types/marketplace';
import { Head, Link } from '@inertiajs/vue3';
import { onMounted, ref } from 'vue';

const { canManageMarketplace, canPublishMarketplace } = useCmsPermissions();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Marketplace', href: adminUrl('/marketplace') },
    { title: 'Manage', href: adminUrl('/marketplace/manage') },
];

const items = ref<MarketplacePackage[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const actingId = ref<string | null>(null);

async function load() {
    if (!canManageMarketplace.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const result = await listMarketplacePackages({ perPage: 100, sort: 'name', all: true });
        items.value = result.items;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load listings.';
        }
    } finally {
        loading.value = false;
    }
}

async function publish(id: string) {
    actingId.value = id;
    try {
        await publishMarketplacePackage(id);
        await load();
        toast.success('Listing published.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Publish failed.';
        notifyApiError(err, { fallback: 'Publish failed.', dedupeKey: 'marketplace-manage-publish' });
    } finally {
        actingId.value = null;
    }
}

async function unpublish(id: string) {
    actingId.value = id;
    try {
        await unpublishMarketplacePackage(id);
        await load();
        toast.success('Listing unpublished.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unpublish failed.';
        notifyApiError(err, { fallback: 'Unpublish failed.', dedupeKey: 'marketplace-manage-unpublish' });
    } finally {
        actingId.value = null;
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head title="Manage marketplace" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <div class="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 class="text-[22px] font-semibold tracking-tight">Manage marketplace</h1>
                    <p class="mt-1 text-sm text-muted-foreground">Create, publish, and curate catalogue listings.</p>
                </div>
                <Button as-child>
                    <Link :href="adminUrl('/marketplace/manage/create')">Create listing</Link>
                </Button>
            </div>

            <p v-if="forbidden" class="text-sm text-destructive">You do not have permission to manage the marketplace.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>

            <div v-if="loading" class="space-y-3">
                <Skeleton class="h-16 w-full" />
                <Skeleton class="h-16 w-full" />
            </div>

            <div v-else-if="!forbidden && items.length === 0" class="text-sm text-muted-foreground">No catalogue listings yet.</div>

            <ul v-else-if="!forbidden" class="divide-y rounded-lg border">
                <li v-for="item in items" :key="item.id" class="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                        <Link :href="adminUrl(`/marketplace/manage/${item.id}`)" class="font-medium hover:underline">
                            {{ item.name }}
                        </Link>
                        <p class="mt-1 text-sm text-muted-foreground">
                            {{ item.package_type }} · {{ item.listing_status }} · {{ item.latest_version || 'no version' }}
                        </p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Button as-child size="sm" variant="outline">
                            <Link :href="adminUrl(`/marketplace/packages/${item.id}`)">View</Link>
                        </Button>
                        <Button
                            v-if="canPublishMarketplace && item.listing_status !== 'published'"
                            size="sm"
                            :disabled="actingId === item.id"
                            @click="publish(item.id)"
                        >
                            Publish
                        </Button>
                        <Button
                            v-if="canPublishMarketplace && item.listing_status === 'published'"
                            size="sm"
                            variant="secondary"
                            :disabled="actingId === item.id"
                            @click="unpublish(item.id)"
                        >
                            Unpublish
                        </Button>
                    </div>
                </li>
            </ul>
        </div>
    </AppLayout>
</template>
