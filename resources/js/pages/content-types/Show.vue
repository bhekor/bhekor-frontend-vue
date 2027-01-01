<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, type SelectOption } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { deleteContentType, getContentType, updateContentType } from '@/lib/content-api';
import { listTaxonomies } from '@/lib/taxonomy-api';
import type { BreadcrumbItem } from '@/types';
import type { ContentType, ContentTypeFeatures } from '@/types/content';
import type { TaxonomyItem } from '@/types/taxonomy';
import { Head, Link, router } from '@inertiajs/vue3';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{ typeKey: string }>();

const { canViewContent, canManageContentTypes } = useCmsPermissions();

const type = ref<ContentType | null>(null);
const taxonomies = ref<TaxonomyItem[]>([]);
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const forbidden = ref(false);
const notFound = ref(false);
const fieldErrors = ref<Record<string, string>>({});
const confirmOpen = ref(false);

const orderSelectOptions: SelectOption[] = [
    { value: '-updated_at', label: 'Updated (newest)' },
    { value: 'updated_at', label: 'Updated (oldest)' },
    { value: '-published_at', label: 'Published (newest)' },
    { value: 'published_at', label: 'Published (oldest)' },
    { value: 'title', label: 'Title A–Z' },
    { value: '-title', label: 'Title Z–A' },
    { value: '-created_at', label: 'Created (newest)' },
    { value: 'created_at', label: 'Created (oldest)' },
];

const featureKeys: { key: keyof ContentTypeFeatures; label: string }[] = [
    { key: 'title', label: 'Title' },
    { key: 'body', label: 'Rich-text body' },
    { key: 'excerpt', label: 'Excerpt' },
    { key: 'featured_image', label: 'Featured image' },
    { key: 'author', label: 'Author' },
    { key: 'revisions', label: 'Revisions' },
    { key: 'custom_fields', label: 'Custom fields' },
    { key: 'taxonomies', label: 'Taxonomies' },
];

const form = ref({
    name: '',
    singular_label: '',
    plural_label: '',
    description: '',
    is_enabled: true,
    publicly_queryable: true,
    has_archive: true,
    show_in_admin: true,
    default_order: '-updated_at',
    features: {
        title: true,
        body: true,
        excerpt: true,
        featured_image: true,
        author: true,
        revisions: true,
        custom_fields: true,
        taxonomies: true,
    } as ContentTypeFeatures,
    seo_title_template: '',
    seo_default_description: '',
    seo_default_robots_index: true as boolean | null,
    seo_default_robots_follow: true as boolean | null,
    taxonomies: [] as string[],
});

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Content types', href: adminUrl('/content-types') },
    { title: type.value?.name || props.typeKey, href: adminUrl(`/content-types/${props.typeKey}`) },
]);

function applyType(item: ContentType) {
    type.value = item;
    const settings = item.settings;
    const features = item.features ?? settings?.features;
    form.value = {
        name: item.name,
        singular_label: item.singular_label || item.name,
        plural_label: item.plural_label || item.name,
        description: item.description ?? '',
        is_enabled: item.is_enabled,
        publicly_queryable: settings?.publicly_queryable ?? true,
        has_archive: settings?.has_archive ?? item.key !== 'page',
        show_in_admin: settings?.show_in_admin ?? true,
        default_order: settings?.default_order ?? '-updated_at',
        features: {
            title: features?.title ?? true,
            body: features?.body ?? true,
            excerpt: features?.excerpt ?? true,
            featured_image: features?.featured_image ?? true,
            author: features?.author ?? true,
            revisions: features?.revisions ?? true,
            custom_fields: features?.custom_fields ?? true,
            taxonomies: features?.taxonomies ?? true,
        },
        seo_title_template: settings?.seo?.title_template ?? '',
        seo_default_description: settings?.seo?.default_description ?? '',
        seo_default_robots_index: settings?.seo?.default_robots_index ?? true,
        seo_default_robots_follow: settings?.seo?.default_robots_follow ?? true,
        taxonomies: [...(item.taxonomies ?? [])],
    };
}

async function load() {
    if (!canViewContent.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    notFound.value = false;
    try {
        const [item, taxonomyResult] = await Promise.all([getContentType(props.typeKey), listTaxonomies({ per_page: 100 })]);
        applyType(item);
        taxonomies.value = taxonomyResult.items;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else if (err instanceof ApiClientError && err.status === 404) {
            notFound.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load content type.';
        }
    } finally {
        loading.value = false;
    }
}

function toggleTaxonomy(key: string, checked: boolean | 'indeterminate') {
    const on = checked === true;
    if (on && !form.value.taxonomies.includes(key)) {
        form.value.taxonomies = [...form.value.taxonomies, key];
    } else if (!on) {
        form.value.taxonomies = form.value.taxonomies.filter((item) => item !== key);
    }
}

async function save() {
    if (!canManageContentTypes.value || !type.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;
    try {
        const updated = await updateContentType(type.value.key, {
            name: form.value.name,
            singular_label: form.value.singular_label,
            plural_label: form.value.plural_label,
            description: form.value.description || null,
            is_enabled: form.value.is_enabled,
            settings: {
                features: { ...form.value.features },
                publicly_queryable: form.value.publicly_queryable,
                has_archive: form.value.has_archive,
                show_in_admin: form.value.show_in_admin,
                default_order: form.value.default_order,
                seo: {
                    title_template: form.value.seo_title_template || null,
                    default_description: form.value.seo_default_description || null,
                    default_robots_index: form.value.seo_default_robots_index,
                    default_robots_follow: form.value.seo_default_robots_follow,
                },
            },
            taxonomies: form.value.taxonomies,
        });
        applyType(updated);
        flash.value = 'Content type saved.';
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to save content type.';
        }
    } finally {
        saving.value = false;
    }
}

function onDelete() {
    if (!canManageContentTypes.value || !type.value || type.value.is_builtin) {
        return;
    }
    confirmOpen.value = true;
}

async function runDelete() {
    if (!type.value) return;
    saving.value = true;
    confirmOpen.value = false;
    try {
        await deleteContentType(type.value.key);
        router.visit(adminUrl('/content-types'));
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to delete content type.';
        saving.value = false;
    }
}

onMounted(load);
</script>

<template>
    <Head :title="type?.name ? `${type.name} content type` : 'Content type'" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 class="text-xl font-semibold tracking-tight">{{ type?.name || props.typeKey }}</h1>
                    <p class="text-sm text-muted-foreground">
                        Key <code class="text-xs">{{ props.typeKey }}</code>
                        <span v-if="type?.is_builtin"> · Built-in</span>
                    </p>
                </div>
                <div class="flex gap-2">
                    <Button as-child variant="outline">
                        <Link :href="adminUrl(`/content-types/${props.typeKey}/fields`)">Custom fields</Link>
                    </Button>
                    <Button as-child variant="ghost">
                        <Link :href="adminUrl('/content-types')">Back</Link>
                    </Button>
                </div>
            </div>

            <div
                v-if="forbidden"
                class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100"
            >
                You do not have permission to view this content type.
            </div>
            <div v-else-if="notFound" class="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Content type not found.</div>
            <div v-else-if="loading" class="space-y-3">
                <Skeleton class="h-10 w-full" />
                <Skeleton class="h-64 w-full" />
            </div>

            <template v-else-if="type">
                <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
                <p v-if="flash" class="text-sm text-emerald-600 dark:text-emerald-400">{{ flash }}</p>

                <fieldset :disabled="!canManageContentTypes || saving" class="space-y-6">
                    <div class="grid gap-4 md:grid-cols-2">
                        <div class="grid gap-2">
                            <Label for="name">Name</Label>
                            <Input id="name" v-model="form.name" />
                            <InputError :message="fieldErrors.name" />
                        </div>
                        <div class="grid gap-2">
                            <Label>Machine key</Label>
                            <Input :model-value="type.key" disabled />
                        </div>
                        <div class="grid gap-2">
                            <Label for="singular">Singular label</Label>
                            <Input id="singular" v-model="form.singular_label" />
                        </div>
                        <div class="grid gap-2">
                            <Label for="plural">Plural label</Label>
                            <Input id="plural" v-model="form.plural_label" />
                        </div>
                    </div>

                    <div class="grid gap-2">
                        <Label for="description">Description</Label>
                        <Textarea id="description" v-model="form.description" :rows="3" />
                    </div>

                    <div class="space-y-3">
                        <h2 class="text-sm font-medium">Features</h2>
                        <div class="grid gap-2 sm:grid-cols-2">
                            <label v-for="feature in featureKeys" :key="feature.key" class="flex items-center gap-2 text-sm">
                                <Checkbox :checked="form.features[feature.key]" @update:checked="form.features[feature.key] = $event === true" />
                                {{ feature.label }}
                            </label>
                        </div>
                    </div>

                    <div class="space-y-3">
                        <h2 class="text-sm font-medium">Visibility & archives</h2>
                        <label class="flex items-center gap-2 text-sm">
                            <Checkbox :checked="form.is_enabled" @update:checked="form.is_enabled = $event === true" />
                            Enabled
                        </label>
                        <label class="flex items-center gap-2 text-sm">
                            <Checkbox :checked="form.publicly_queryable" @update:checked="form.publicly_queryable = $event === true" />
                            Publicly queryable
                        </label>
                        <label class="flex items-center gap-2 text-sm">
                            <Checkbox :checked="form.has_archive" @update:checked="form.has_archive = $event === true" />
                            Has public archive
                        </label>
                        <label class="flex items-center gap-2 text-sm">
                            <Checkbox :checked="form.show_in_admin" @update:checked="form.show_in_admin = $event === true" />
                            Show in admin navigation
                        </label>
                        <div class="grid max-w-xs gap-2">
                            <Label for="order">Default ordering</Label>
                            <Select
                                id="order"
                                v-model="form.default_order"
                                :options="orderSelectOptions"
                                aria-label="Default ordering"
                                size="sm"
                                class="w-full"
                            />
                        </div>
                    </div>

                    <div class="space-y-3">
                        <h2 class="text-sm font-medium">SEO defaults</h2>
                        <p class="text-xs text-muted-foreground">
                            Applied when individual content items do not set their own SEO overrides. Placeholders:
                            <code class="text-xs">&#123;title&#125;</code>, <code class="text-xs">&#123;site_name&#125;</code>,
                            <code class="text-xs">&#123;separator&#125;</code>, <code class="text-xs">&#123;type&#125;</code>.
                        </p>
                        <div class="grid gap-2">
                            <Label for="seo-template">Title template</Label>
                            <Input id="seo-template" v-model="form.seo_title_template" placeholder="{title} | {site_name}" />
                        </div>
                        <div class="grid gap-2">
                            <Label for="seo-desc">Default meta description</Label>
                            <Textarea id="seo-desc" v-model="form.seo_default_description" :rows="2" />
                        </div>
                        <label class="flex items-center gap-2 text-sm">
                            <Checkbox
                                :checked="form.seo_default_robots_index !== false"
                                @update:checked="form.seo_default_robots_index = $event === true"
                            />
                            Index by default
                        </label>
                        <label class="flex items-center gap-2 text-sm">
                            <Checkbox
                                :checked="form.seo_default_robots_follow !== false"
                                @update:checked="form.seo_default_robots_follow = $event === true"
                            />
                            Follow links by default
                        </label>
                    </div>

                    <div class="space-y-3">
                        <h2 class="text-sm font-medium">Supported taxonomies</h2>
                        <p class="text-xs text-muted-foreground">Removing a taxonomy is blocked when content of this type still uses its terms.</p>
                        <div class="grid gap-2 sm:grid-cols-2">
                            <label v-for="taxonomy in taxonomies" :key="taxonomy.key" class="flex items-center gap-2 text-sm">
                                <Checkbox :checked="form.taxonomies.includes(taxonomy.key)" @update:checked="toggleTaxonomy(taxonomy.key, $event)" />
                                {{ taxonomy.name }}
                                <span class="text-xs text-muted-foreground">({{ taxonomy.key }})</span>
                            </label>
                        </div>
                        <InputError :message="fieldErrors.taxonomies" />
                    </div>

                    <div class="flex flex-wrap gap-2">
                        <Button type="button" :disabled="saving" @click="save">Save</Button>
                        <Button
                            v-if="canManageContentTypes && !type.is_builtin"
                            type="button"
                            variant="destructive"
                            :disabled="saving"
                            @click="onDelete"
                        >
                            Delete
                        </Button>
                    </div>
                </fieldset>
            </template>
        </div>

        <ConfirmDialog
            v-model:open="confirmOpen"
            title="Delete content type?"
            :description="`Delete “${type?.name ?? props.typeKey}”? This cannot be undone.`"
            confirm-label="Delete"
            variant="destructive"
            :loading="saving"
            @confirm="runDelete"
        />
    </AppLayout>
</template>
