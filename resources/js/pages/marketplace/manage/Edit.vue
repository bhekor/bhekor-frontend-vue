<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import {
    getMarketplacePackage,
    listMarketplaceCategories,
    publishMarketplacePackage,
    registerMarketplaceVersion,
    unpublishMarketplacePackage,
    updateMarketplacePackage,
    validateMarketplacePackage,
} from '@/lib/marketplace-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { MarketplaceCategory, MarketplacePackage } from '@/types/marketplace';
import { Head, Link } from '@inertiajs/vue3';
import { computed, onMounted, reactive, ref } from 'vue';

const props = defineProps<{ packageId: string }>();

const { canManageMarketplace, canPublishMarketplace, canManageMarketplaceVersions, canUploadMarketplace } = useCmsPermissions();

const item = ref<MarketplacePackage | null>(null);
const categories = ref<MarketplaceCategory[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const message = ref<string | null>(null);
const saving = ref(false);
const uploading = ref(false);
const version = ref('1.0.0');
const publishVersion = ref(true);
const fileInput = ref<HTMLInputElement | null>(null);

const form = reactive({
    name: '',
    description: '',
    vendor: '',
    tags: '',
    category_keys: [] as string[],
    is_featured: false,
    changelog: '',
});

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Marketplace', href: adminUrl('/marketplace') },
    { title: 'Manage', href: adminUrl('/marketplace/manage') },
    { title: item.value?.name || 'Edit', href: adminUrl(`/marketplace/manage/${props.packageId}`) },
]);

function applyItem(packageItem: MarketplacePackage) {
    item.value = packageItem;
    form.name = packageItem.name;
    form.description = packageItem.description || '';
    form.vendor = packageItem.vendor || '';
    form.tags = (packageItem.tags || []).join(', ');
    form.category_keys = (packageItem.categories || []).map((category) => category.key);
    form.is_featured = packageItem.is_featured;
    form.changelog = packageItem.changelog || '';
}

async function load() {
    if (!canManageMarketplace.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const [packageItem, cats] = await Promise.all([getMarketplacePackage(props.packageId), listMarketplaceCategories()]);
        categories.value = cats;
        applyItem(packageItem);
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load listing.';
        }
    } finally {
        loading.value = false;
    }
}

function toggleCategory(key: string) {
    if (form.category_keys.includes(key)) {
        form.category_keys = form.category_keys.filter((itemKey) => itemKey !== key);
    } else {
        form.category_keys = [...form.category_keys, key];
    }
}

async function save() {
    if (!item.value) return;
    saving.value = true;
    error.value = null;
    message.value = null;
    try {
        const updated = await updateMarketplacePackage(item.value.id, {
            name: form.name,
            description: form.description || null,
            vendor: form.vendor || null,
            tags: form.tags
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean),
            category_keys: form.category_keys,
            is_featured: form.is_featured,
            changelog: form.changelog || null,
        });
        applyItem(updated);
        message.value = 'Listing updated.';
        toast.success(message.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Update failed.';
        notifyApiError(err, { fallback: 'Update failed.', dedupeKey: 'marketplace-listing-update' });
    } finally {
        saving.value = false;
    }
}

async function uploadVersion(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !item.value || !(canManageMarketplaceVersions.value || canUploadMarketplace.value)) {
        return;
    }
    uploading.value = true;
    error.value = null;
    message.value = null;
    try {
        await registerMarketplaceVersion(item.value.id, file, {
            version: version.value,
            publish: publishVersion.value ? '1' : '0',
        });
        message.value = 'Version registered and validated.';
        toast.success(message.value);
        await load();
    } catch (err) {
        const body = err as { error?: { message?: string } };
        error.value = body?.error?.message || (err instanceof ApiClientError ? err.message : 'Version upload failed.');
        notifyApiError(err, { fallback: 'Version upload failed.', dedupeKey: 'marketplace-version-upload' });
    } finally {
        uploading.value = false;
        input.value = '';
    }
}

async function validateLatest() {
    if (!item.value) return;
    try {
        const report = await validateMarketplacePackage(item.value.id);
        message.value = `Validation ${(report.validation as { passed?: boolean })?.passed ? 'passed' : 'failed'}.`;
        if ((report.validation as { passed?: boolean })?.passed) toast.success(message.value);
        else toast.warning(message.value);
        await load();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Validation failed.';
        notifyApiError(err, { fallback: 'Validation failed.', dedupeKey: 'marketplace-validate' });
    }
}

async function publish() {
    if (!item.value || !canPublishMarketplace.value) return;
    try {
        applyItem(await publishMarketplacePackage(item.value.id));
        message.value = 'Listing published.';
        toast.success(message.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Publish failed.';
        notifyApiError(err, { fallback: 'Publish failed.', dedupeKey: 'marketplace-edit-publish' });
    }
}

async function unpublish() {
    if (!item.value || !canPublishMarketplace.value) return;
    try {
        applyItem(await unpublishMarketplacePackage(item.value.id));
        message.value = 'Listing unpublished.';
        toast.success(message.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unpublish failed.';
        notifyApiError(err, { fallback: 'Unpublish failed.', dedupeKey: 'marketplace-edit-unpublish' });
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head :title="item?.name ? `Manage ${item.name}` : 'Manage listing'" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
            <div v-if="loading" class="space-y-3">
                <Skeleton class="h-10 w-1/2" />
                <Skeleton class="h-40 w-full" />
            </div>

            <p v-else-if="forbidden" class="text-sm text-destructive">You do not have permission to manage this listing.</p>
            <template v-else-if="item">
                <div class="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 class="text-[22px] font-semibold tracking-tight">{{ item.name }}</h1>
                        <p class="mt-1 text-sm text-muted-foreground">{{ item.package_type }} · {{ item.listing_status }} · {{ item.package_key }}</p>
                    </div>
                    <Button as-child variant="outline">
                        <Link :href="adminUrl(`/marketplace/packages/${item.id}`)">Catalogue view</Link>
                    </Button>
                </div>

                <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
                <p v-if="message" class="text-sm text-muted-foreground">{{ message }}</p>

                <form class="space-y-4 rounded-lg border p-4" @submit.prevent="save">
                    <h2 class="font-medium">Listing metadata</h2>
                    <label class="block space-y-1 text-sm">
                        <span>Name</span>
                        <Input v-model="form.name" required />
                    </label>
                    <label class="block space-y-1 text-sm">
                        <span>Vendor</span>
                        <Input v-model="form.vendor" />
                    </label>
                    <label class="block space-y-1 text-sm">
                        <span>Description</span>
                        <textarea v-model="form.description" class="min-h-24 w-full rounded-md border bg-background p-3 text-sm" />
                    </label>
                    <label class="block space-y-1 text-sm">
                        <span>Tags</span>
                        <Input v-model="form.tags" />
                    </label>
                    <label class="block space-y-1 text-sm">
                        <span>Changelog</span>
                        <textarea v-model="form.changelog" class="min-h-24 w-full rounded-md border bg-background p-3 text-sm" />
                    </label>
                    <fieldset class="space-y-2">
                        <legend class="text-sm font-medium">Categories</legend>
                        <label v-for="category in categories" :key="category.key" class="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                class="rounded border"
                                :checked="form.category_keys.includes(category.key)"
                                @change="toggleCategory(category.key)"
                            />
                            {{ category.name }}
                        </label>
                    </fieldset>
                    <label class="flex items-center gap-2 text-sm">
                        <input v-model="form.is_featured" type="checkbox" class="rounded border" />
                        Featured
                    </label>
                    <div class="flex flex-wrap gap-2">
                        <Button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save changes' }}</Button>
                        <Button v-if="canPublishMarketplace && item.listing_status !== 'published'" type="button" @click="publish"> Publish </Button>
                        <Button
                            v-if="canPublishMarketplace && item.listing_status === 'published'"
                            type="button"
                            variant="secondary"
                            @click="unpublish"
                        >
                            Unpublish
                        </Button>
                        <Button type="button" variant="outline" @click="validateLatest">Validate latest version</Button>
                    </div>
                </form>

                <section class="space-y-4 rounded-lg border p-4">
                    <h2 class="font-medium">Register version</h2>
                    <p class="text-sm text-muted-foreground">
                        Upload a ZIP archive. Existing theme/extension validators run before the version is stored. Publication does not install or
                        activate the package.
                    </p>
                    <label class="block space-y-1 text-sm">
                        <span>Semantic version</span>
                        <Input v-model="version" />
                    </label>
                    <label class="flex items-center gap-2 text-sm">
                        <input v-model="publishVersion" type="checkbox" class="rounded border" />
                        Mark version published after validation
                    </label>
                    <input ref="fileInput" type="file" accept=".zip,application/zip" class="hidden" @change="uploadVersion" />
                    <Button
                        type="button"
                        :disabled="uploading || !(canManageMarketplaceVersions || canUploadMarketplace)"
                        @click="fileInput?.click()"
                    >
                        {{ uploading ? 'Uploading…' : 'Upload package ZIP' }}
                    </Button>

                    <ul v-if="item.versions?.length" class="divide-y text-sm">
                        <li v-for="entry in item.versions" :key="entry.id" class="flex flex-wrap justify-between gap-2 py-2">
                            <span>{{ entry.version }}</span>
                            <span class="text-muted-foreground">
                                {{ entry.publication_status }} · {{ entry.validation_passed ? 'validated' : 'failed' }}
                            </span>
                        </li>
                    </ul>
                </section>
            </template>
        </div>
    </AppLayout>
</template>
