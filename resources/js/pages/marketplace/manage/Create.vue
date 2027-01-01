<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { createMarketplacePackage, listMarketplaceCategories } from '@/lib/marketplace-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { MarketplaceCategory } from '@/types/marketplace';
import { Head, router } from '@inertiajs/vue3';
import { onMounted, reactive, ref } from 'vue';

const { canManageMarketplace } = useCmsPermissions();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Marketplace', href: adminUrl('/marketplace') },
    { title: 'Manage', href: adminUrl('/marketplace/manage') },
    { title: 'Create', href: adminUrl('/marketplace/manage/create') },
];

const categories = ref<MarketplaceCategory[]>([]);
const error = ref<string | null>(null);
const saving = ref(false);
const form = reactive({
    package_key: '',
    package_type: 'theme',
    name: '',
    slug: '',
    description: '',
    vendor: '',
    tags: '',
    category_keys: [] as string[],
    is_featured: false,
});

async function loadCategories() {
    try {
        categories.value = await listMarketplaceCategories();
    } catch {
        categories.value = [];
    }
}

function toggleCategory(key: string) {
    if (form.category_keys.includes(key)) {
        form.category_keys = form.category_keys.filter((item) => item !== key);
    } else {
        form.category_keys = [...form.category_keys, key];
    }
}

async function submit() {
    if (!canManageMarketplace.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    try {
        const created = await createMarketplacePackage({
            package_key: form.package_key,
            package_type: form.package_type,
            name: form.name,
            slug: form.slug || undefined,
            description: form.description || null,
            vendor: form.vendor || null,
            tags: form.tags
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean),
            category_keys: form.category_keys,
            is_featured: form.is_featured,
        });
        toast.success('Listing created.');
        router.visit(adminUrl(`/marketplace/manage/${created.id}`));
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to create listing.';
        notifyApiError(err, { fallback: 'Unable to create listing.', dedupeKey: 'marketplace-listing-create' });
    } finally {
        saving.value = false;
    }
}

onMounted(() => {
    void loadCategories();
});
</script>

<template>
    <Head title="Create marketplace listing" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 md:p-6">
            <div>
                <h1 class="text-[22px] font-semibold tracking-tight">Create listing</h1>
                <p class="mt-1 text-sm text-muted-foreground">Register a curated catalogue entry. Upload a version next.</p>
            </div>

            <p v-if="!canManageMarketplace" class="text-sm text-destructive">You do not have permission to manage listings.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>

            <form v-if="canManageMarketplace" class="space-y-4" @submit.prevent="submit">
                <label class="block space-y-1 text-sm">
                    <span>Package key</span>
                    <Input v-model="form.package_key" required placeholder="demo-theme or vendor.extension" />
                </label>
                <label class="block space-y-1 text-sm">
                    <span>Package type</span>
                    <select v-model="form.package_type" class="h-9 w-full rounded-md border bg-background px-3 text-sm">
                        <option value="theme">theme</option>
                        <option value="starter_site">starter_site</option>
                        <option value="extension">extension</option>
                        <option value="template">template</option>
                        <option value="widget">widget</option>
                        <option value="component">component</option>
                    </select>
                </label>
                <label class="block space-y-1 text-sm">
                    <span>Name</span>
                    <Input v-model="form.name" required />
                </label>
                <label class="block space-y-1 text-sm">
                    <span>Slug (optional)</span>
                    <Input v-model="form.slug" />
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
                    <span>Tags (comma-separated)</span>
                    <Input v-model="form.tags" />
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
                <Button type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Create listing' }}</Button>
            </form>
        </div>
    </AppLayout>
</template>
