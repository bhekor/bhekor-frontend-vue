<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import {
    getBuilderComponent,
    publishBuilderComponent,
    restoreBuilderComponentVersion,
    unpublishBuilderComponent,
} from '@/lib/builder-components-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { BuilderComponent } from '@/types/builder-components';
import { Head, Link } from '@inertiajs/vue3';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{ componentId: string }>();

const { canViewComponents, canPublishComponents, canUpdateComponents } = useCmsPermissions();

const item = ref<BuilderComponent | null>(null);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const message = ref<string | null>(null);

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Builder', href: adminUrl('/builder') },
    { title: 'Components', href: adminUrl('/builder/components') },
    { title: item.value?.name || 'Component', href: adminUrl(`/builder/components/${props.componentId}`) },
]);

async function load() {
    if (!canViewComponents.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        item.value = await getBuilderComponent(props.componentId, true);
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load component.';
        }
    } finally {
        loading.value = false;
    }
}

async function togglePublish() {
    if (!item.value || !canPublishComponents.value) return;
    try {
        item.value =
            item.value.status === 'published' ? await unpublishBuilderComponent(item.value.id) : await publishBuilderComponent(item.value.id);
        message.value = 'Publication status updated.';
        toast.success(message.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Publish update failed.';
        notifyApiError(err, { fallback: 'Publish update failed.', dedupeKey: 'component-publish-show' });
    }
}

async function restore(versionId: string) {
    if (!item.value || !canUpdateComponents.value) return;
    if (!confirm('Restore this version? A new version snapshot will be created.')) return;
    try {
        item.value = await restoreBuilderComponentVersion(item.value.id, versionId);
        message.value = 'Version restored as a new component version.';
        toast.success(message.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Restore failed.';
        notifyApiError(err, { fallback: 'Restore failed.', dedupeKey: 'component-restore' });
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head :title="item?.name || 'Component'" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <div v-if="loading" class="space-y-3">
                <Skeleton class="h-10 w-1/2" />
                <Skeleton class="h-40 w-full" />
            </div>

            <p v-else-if="forbidden" class="text-sm text-destructive">You do not have permission to view this component.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>

            <template v-else-if="item">
                <div class="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 class="text-[22px] font-semibold tracking-tight">{{ item.name }}</h1>
                        <p class="mt-1 text-sm text-muted-foreground">
                            {{ item.category }} · {{ item.status }} · v{{ item.current_version }} · {{ item.source_type }}
                        </p>
                        <p class="mt-2 max-w-3xl text-sm text-muted-foreground">{{ item.description || 'No description.' }}</p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Button v-if="item.document_id" as-child variant="outline">
                            <Link :href="adminUrl(`/builder/${item.document_id}/edit`)">Open in Visual Builder</Link>
                        </Button>
                        <Button v-if="canPublishComponents" @click="togglePublish">
                            {{ item.status === 'published' ? 'Unpublish' : 'Publish' }}
                        </Button>
                    </div>
                </div>

                <p v-if="message" class="text-sm text-muted-foreground">{{ message }}</p>

                <section class="space-y-2 rounded-lg border p-4">
                    <h2 class="font-medium">Ownership / source</h2>
                    <dl class="grid gap-2 text-sm md:grid-cols-2">
                        <div><span class="text-muted-foreground">Component key:</span> {{ item.component_key }}</div>
                        <div><span class="text-muted-foreground">Source:</span> {{ item.source_type }}</div>
                        <div><span class="text-muted-foreground">Marketplace package:</span> {{ item.marketplace_package_key || '—' }}</div>
                        <div><span class="text-muted-foreground">Marketplace version:</span> {{ item.marketplace_package_version || '—' }}</div>
                    </dl>
                </section>

                <section class="space-y-3 rounded-lg border p-4">
                    <h2 class="font-medium">Versions</h2>
                    <ul v-if="item.versions?.length" class="divide-y text-sm">
                        <li v-for="version in item.versions" :key="version.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
                            <div>
                                <p>{{ version.version }}</p>
                                <p class="text-muted-foreground">{{ version.note || 'No note' }}</p>
                            </div>
                            <Button v-if="canUpdateComponents" size="sm" variant="outline" @click="restore(version.id)"> Restore </Button>
                        </li>
                    </ul>
                    <p v-else class="text-sm text-muted-foreground">No versions recorded.</p>
                </section>
            </template>
        </div>
    </AppLayout>
</template>
