<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { listBuilderComponents, publishBuilderComponent, unpublishBuilderComponent } from '@/lib/builder-components-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { BuilderComponent } from '@/types/builder-components';
import { Head, Link } from '@inertiajs/vue3';
import { onMounted, ref } from 'vue';

const { canViewComponents, canPublishComponents } = useCmsPermissions();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Builder', href: adminUrl('/builder') },
    { title: 'Components', href: adminUrl('/builder/components') },
];

const items = ref<BuilderComponent[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const search = ref('');
const category = ref('');
const actingId = ref<string | null>(null);

async function load() {
    if (!canViewComponents.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const result = await listBuilderComponents({
            q: search.value || undefined,
            category: category.value || undefined,
            perPage: 50,
        });
        items.value = result.items;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load components.';
        }
    } finally {
        loading.value = false;
    }
}

async function togglePublish(item: BuilderComponent) {
    actingId.value = item.id;
    try {
        if (item.status === 'published') {
            await unpublishBuilderComponent(item.id);
            toast.success(`“${item.name}” unpublished.`);
        } else {
            await publishBuilderComponent(item.id);
            toast.success(`“${item.name}” published.`);
        }
        await load();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Publish update failed.';
        notifyApiError(err, { fallback: 'Publish update failed.', dedupeKey: 'component-publish' });
    } finally {
        actingId.value = null;
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head title="Reusable components" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <div>
                <h1 class="text-[22px] font-semibold tracking-tight">Reusable components</h1>
                <p class="mt-1 text-sm text-muted-foreground">
                    Library of Builder document snapshots. Insertions into pages are copies; library updates do not rewrite pages.
                </p>
            </div>

            <div class="flex flex-wrap gap-3">
                <Input v-model="search" class="max-w-xs" placeholder="Search" @keyup.enter="load" />
                <select v-model="category" class="h-9 rounded-md border bg-background px-3 text-sm">
                    <option value="">All categories</option>
                    <option value="section">section</option>
                    <option value="container">container</option>
                    <option value="content_block">content_block</option>
                    <option value="reusable_layout">reusable_layout</option>
                    <option value="custom">custom</option>
                </select>
                <Button variant="secondary" @click="load">Search</Button>
            </div>

            <p v-if="forbidden" class="text-sm text-destructive">You do not have permission to view components.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>

            <div v-if="loading" class="space-y-3">
                <Skeleton class="h-16 w-full" />
                <Skeleton class="h-16 w-full" />
            </div>

            <div v-else-if="!forbidden && items.length === 0" class="text-sm text-muted-foreground">
                No components yet. Save a selection from the Visual Builder.
            </div>

            <ul v-else-if="!forbidden" class="divide-y rounded-lg border">
                <li v-for="item in items" :key="item.id" class="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                        <Link :href="adminUrl(`/builder/components/${item.id}`)" class="font-medium hover:underline">
                            {{ item.name }}
                        </Link>
                        <p class="mt-1 text-sm text-muted-foreground">
                            {{ item.category }} · {{ item.status }} · v{{ item.current_version }} · {{ item.source_type }}
                        </p>
                    </div>
                    <div class="flex gap-2">
                        <Button v-if="item.document_id" as-child size="sm" variant="outline">
                            <Link :href="adminUrl(`/builder/${item.document_id}/edit`)">Edit document</Link>
                        </Button>
                        <Button v-if="canPublishComponents" size="sm" :disabled="actingId === item.id" @click="togglePublish(item)">
                            {{ item.status === 'published' ? 'Unpublish' : 'Publish' }}
                        </Button>
                    </div>
                </li>
            </ul>
        </div>
    </AppLayout>
</template>
