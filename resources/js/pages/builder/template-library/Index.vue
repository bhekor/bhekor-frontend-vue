<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import {
    importTemplateLibraryItem,
    listTemplateLibrary,
    listTemplateLibraryCategories,
    previewTemplateLibraryItem,
} from '@/lib/builder-components-api';
import type { BreadcrumbItem } from '@/types';
import type { TemplateLibraryCategory } from '@/types/builder-components';
import type { ThemeTemplate } from '@/types/theme-builder';
import { Head, Link } from '@inertiajs/vue3';
import { onMounted, ref } from 'vue';

const { canViewTemplates, canCreateTemplates } = useCmsPermissions();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Builder', href: adminUrl('/builder') },
    { title: 'Template library', href: adminUrl('/builder/template-library') },
];

const items = ref<ThemeTemplate[]>([]);
const categories = ref<TemplateLibraryCategory[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const message = ref<string | null>(null);
const search = ref('');
const category = ref('');
const preview = ref<Record<string, unknown> | null>(null);
const actingId = ref<string | null>(null);

async function load() {
    if (!canViewTemplates.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const [result, cats] = await Promise.all([
            listTemplateLibrary({
                q: search.value || undefined,
                category: category.value || undefined,
                perPage: 50,
            }),
            listTemplateLibraryCategories(),
        ]);
        items.value = result.items;
        categories.value = cats;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load template library.';
        }
    } finally {
        loading.value = false;
    }
}

async function showPreview(id: string) {
    try {
        preview.value = await previewTemplateLibraryItem(id);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Preview failed.';
    }
}

async function importCopy(id: string) {
    if (!canCreateTemplates.value) return;
    actingId.value = id;
    message.value = null;
    try {
        const result = await importTemplateLibraryItem({
            source_template_id: id,
            copy_assignments: false,
        });
        const template = result.template as { id?: string; title?: string } | undefined;
        message.value = `Imported “${template?.title || 'template'}” as a new Theme Builder template without overwriting the source.`;
        if (template?.id) {
            // keep user on library; link is available in message context via reload
        }
        await load();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Import failed.';
    } finally {
        actingId.value = null;
    }
}

onMounted(() => {
    void load();
});
</script>

<template>
    <Head title="Template library" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <div class="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 class="text-[22px] font-semibold tracking-tight">Template library</h1>
                    <p class="mt-1 text-sm text-muted-foreground">
                        Browse Theme Builder templates, preview compatibility, and import safe copies without replacing published templates.
                    </p>
                </div>
                <Button as-child variant="outline">
                    <Link :href="adminUrl('/builder/templates')">Theme templates</Link>
                </Button>
            </div>

            <div class="flex flex-wrap gap-3">
                <Input v-model="search" class="max-w-xs" placeholder="Search templates" @keyup.enter="load" />
                <select v-model="category" class="h-9 rounded-md border bg-background px-3 text-sm">
                    <option value="">All categories</option>
                    <option v-for="entry in categories" :key="entry.key" :value="entry.key">{{ entry.name }}</option>
                </select>
                <Button variant="secondary" @click="load">Search</Button>
            </div>

            <p v-if="forbidden" class="text-sm text-destructive">You do not have permission to view templates.</p>
            <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>
            <p v-if="message" class="text-sm text-muted-foreground">{{ message }}</p>

            <div v-if="loading" class="space-y-3">
                <Skeleton class="h-16 w-full" />
                <Skeleton class="h-16 w-full" />
            </div>

            <div v-else-if="!forbidden && items.length === 0" class="text-sm text-muted-foreground">No templates found.</div>

            <ul v-else-if="!forbidden" class="divide-y rounded-lg border">
                <li v-for="item in items" :key="item.id" class="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                        <Link :href="adminUrl(`/builder/templates/${item.id}`)" class="font-medium hover:underline">
                            {{ item.title }}
                        </Link>
                        <p class="mt-1 text-sm text-muted-foreground">
                            {{ item.template_kind || item.meta?.template_kind || 'template' }} · {{ item.status }}
                        </p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" @click="showPreview(item.id)">Preview</Button>
                        <Button v-if="canCreateTemplates" size="sm" :disabled="actingId === item.id" @click="importCopy(item.id)">
                            Import copy
                        </Button>
                    </div>
                </li>
            </ul>

            <section v-if="preview" class="space-y-2 rounded-lg border p-4">
                <h2 class="font-medium">Preview / compatibility</h2>
                <pre class="overflow-x-auto rounded bg-muted/50 p-3 text-xs">{{ JSON.stringify(preview, null, 2) }}</pre>
            </section>
        </div>
    </AppLayout>
</template>
