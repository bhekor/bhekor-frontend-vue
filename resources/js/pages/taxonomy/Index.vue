<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { listContentTypes } from '@/lib/content-api';
import { slugify } from '@/lib/slug';
import { createTaxonomy, listTaxonomies, updateTaxonomy } from '@/lib/taxonomy-api';
import type { ContentType } from '@/types/content';
import type { TaxonomyItem } from '@/types/taxonomy';
import { Head, Link } from '@inertiajs/vue3';
import { Check, CheckCircle2, ChevronRight, FolderTree, Lightbulb, Plus, Power, Search, Tags, X, XCircle } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';

const { canViewTaxonomy, canCreateTaxonomy, canUpdateTaxonomy } = useCmsPermissions();

const items = ref<TaxonomyItem[]>([]);
const contentTypes = ref<ContentType[]>([]);
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const forbidden = ref(false);
const fieldErrors = ref<Record<string, string>>({});
const showCreate = ref(false);
const editingKey = ref<string | null>(null);
const search = ref('');

const form = ref({
    key: '',
    name: '',
    singular_label: '',
    plural_label: '',
    description: '',
    is_hierarchical: false,
    is_enabled: true,
    content_types: [] as string[],
});

const keyManual = ref(false);

const editingItem = computed(() => items.value.find((item) => item.key === editingKey.value) ?? null);

const filteredItems = computed(() => {
    const query = search.value.trim().toLowerCase();
    if (!query) {
        return items.value;
    }
    return items.value.filter(
        (item) =>
            item.name.toLowerCase().includes(query) ||
            item.key.toLowerCase().includes(query) ||
            (item.description ?? '').toLowerCase().includes(query),
    );
});

const enabledCount = computed(() => items.value.filter((item) => item.is_enabled).length);
const hierarchicalCount = computed(() => items.value.filter((item) => item.is_hierarchical).length);

async function load() {
    if (!canViewTaxonomy.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;

    try {
        const [taxonomyResult, types] = await Promise.all([
            listTaxonomies({ sort: 'name', per_page: 100 }),
            listContentTypes(),
        ]);
        items.value = taxonomyResult.items;
        contentTypes.value = types;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load taxonomies.';
        }
    } finally {
        loading.value = false;
    }
}

function resetForm() {
    form.value = {
        key: '',
        name: '',
        singular_label: '',
        plural_label: '',
        description: '',
        is_hierarchical: false,
        is_enabled: true,
        content_types: contentTypes.value.filter((type) => type.key === 'post').map((type) => type.key),
    };
    keyManual.value = false;
    fieldErrors.value = {};
    editingKey.value = null;
}

function openCreate() {
    resetForm();
    showCreate.value = true;
    flash.value = null;
}

function openEdit(item: TaxonomyItem) {
    editingKey.value = item.key;
    showCreate.value = true;
    form.value = {
        key: item.key,
        name: item.name,
        singular_label: item.singular_label ?? item.name,
        plural_label: item.plural_label ?? item.name,
        description: item.description ?? '',
        is_hierarchical: item.is_hierarchical,
        is_enabled: item.is_enabled,
        content_types: [...item.content_types],
    };
    keyManual.value = true;
    fieldErrors.value = {};
    flash.value = null;
}

function closeForm() {
    showCreate.value = false;
    resetForm();
}

function onNameInput(value: string | number) {
    form.value.name = String(value);
    if (!keyManual.value && !editingKey.value) {
        form.value.key = slugify(form.value.name).replace(/-/g, '_').slice(0, 64);
        form.value.singular_label = form.value.name;
        form.value.plural_label = form.value.name ? `${form.value.name}` : '';
    }
}

function toggleContentType(key: string, checked: boolean | 'indeterminate') {
    const on = checked === true;
    if (on && !form.value.content_types.includes(key)) {
        form.value.content_types = [...form.value.content_types, key];
    } else if (!on) {
        form.value.content_types = form.value.content_types.filter((item) => item !== key);
    }
}

async function save() {
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    try {
        if (editingKey.value) {
            if (!canUpdateTaxonomy.value) {
                return;
            }
            const updated = await updateTaxonomy(editingKey.value, {
                name: form.value.name,
                singular_label: form.value.singular_label || form.value.name,
                plural_label: form.value.plural_label || form.value.name,
                description: form.value.description || null,
                is_hierarchical: form.value.is_hierarchical,
                is_enabled: form.value.is_enabled,
                content_types: form.value.content_types,
            });
            items.value = items.value.map((item) => (item.key === updated.key ? updated : item));
            flash.value = 'Taxonomy updated.';
        } else {
            if (!canCreateTaxonomy.value) {
                return;
            }
            const created = await createTaxonomy({
                key: form.value.key,
                name: form.value.name,
                singular_label: form.value.singular_label || form.value.name,
                plural_label: form.value.plural_label || form.value.name,
                description: form.value.description || null,
                is_hierarchical: form.value.is_hierarchical,
                is_enabled: form.value.is_enabled,
                content_types: form.value.content_types,
            });
            items.value = [...items.value, created].sort((a, b) => a.name.localeCompare(b.name));
            flash.value = 'Taxonomy created.';
        }
        closeForm();
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to save taxonomy.';
        }
    } finally {
        saving.value = false;
    }
}

async function toggleEnabled(item: TaxonomyItem) {
    if (!canUpdateTaxonomy.value) {
        return;
    }
    try {
        const updated = await updateTaxonomy(item.key, { is_enabled: !item.is_enabled });
        items.value = items.value.map((row) => (row.key === updated.key ? updated : row));
        flash.value = updated.is_enabled ? `“${updated.name}” enabled.` : `“${updated.name}” disabled.`;
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to update taxonomy.';
    }
}

onMounted(load);
</script>

<template>
    <Head title="Taxonomies" />

    <AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
                <header class="mb-7 flex flex-wrap items-start justify-between gap-4">
                    <div class="flex min-w-0 items-start gap-4">
                        <div class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                            <Tags class="size-[22px]" />
                        </div>
                        <div class="min-w-0">
                            <h1 class="text-[22px] font-extrabold leading-tight tracking-[-.03em]">Taxonomies</h1>
                            <p class="mt-1 text-[14px] font-medium text-[#4b4663]">
                                Manage categories, tags, and custom taxonomies for your content.
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2.5">
                        <Button
                            v-if="canCreateTaxonomy"
                            type="button"
                            class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                            @click="openCreate"
                        >
                            <Plus class="mr-2 size-[17px]" />
                            Create taxonomy
                        </Button>
                    </div>
                </header>

                <div
                    v-if="forbidden"
                    class="mb-4 flex items-start gap-3 rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950"
                >
                    <XCircle class="mt-0.5 size-4 shrink-0" />
                    You do not have permission to view taxonomies.
                </div>

                <div v-else-if="loading" class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                    <div class="space-y-3">
                        <Skeleton class="h-24 w-full rounded-[15px]" />
                        <Skeleton class="h-24 w-full rounded-[15px]" />
                        <Skeleton class="h-24 w-full rounded-[15px]" />
                    </div>
                    <Skeleton class="h-56 w-full rounded-[15px]" />
                </div>

                <template v-else>
                    <div v-if="error || flash" class="mb-4 space-y-2">
                        <div
                            v-if="error"
                            class="flex items-start justify-between gap-3 rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800"
                        >
                            <span class="flex items-start gap-2">
                                <XCircle class="mt-0.5 size-4 shrink-0" />
                                {{ error }}
                            </span>
                            <button
                                type="button"
                                class="rounded p-1 hover:bg-red-100"
                                aria-label="Dismiss"
                                @click="error = null"
                            >
                                <X class="size-4" />
                            </button>
                        </div>
                        <div
                            v-if="flash"
                            class="flex items-start justify-between gap-3 rounded-[14px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900"
                        >
                            <span class="flex items-start gap-2">
                                <CheckCircle2 class="mt-0.5 size-4 shrink-0" />
                                {{ flash }}
                            </span>
                            <button
                                type="button"
                                class="rounded p-1 hover:bg-emerald-100"
                                aria-label="Dismiss"
                                @click="flash = null"
                            >
                                <X class="size-4" />
                            </button>
                        </div>
                    </div>

                    <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                        <div class="min-w-0 space-y-4">
                            <section
                                v-if="showCreate"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 class="text-[16px] font-extrabold">
                                            {{ editingItem ? `Edit ${editingItem.name}` : 'Create custom taxonomy' }}
                                        </h2>
                                        <p class="mt-1 text-[13px] text-[#5b5674]">
                                            {{
                                                editingItem
                                                    ? 'Update labels, structure, and content type assignments.'
                                                    : 'Define a new taxonomy and choose where it applies.'
                                            }}
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        class="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                        :disabled="saving"
                                        @click="closeForm"
                                    >
                                        Cancel
                                    </Button>
                                </div>

                                <div class="grid gap-4 md:grid-cols-2">
                                    <div class="grid gap-2">
                                        <Label for="tax-name" class="text-[12px] font-semibold text-[#4b4663]">Name</Label>
                                        <Input
                                            id="tax-name"
                                            class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                            :model-value="form.name"
                                            @update:model-value="onNameInput"
                                        />
                                        <InputError :message="fieldErrors.name" />
                                    </div>
                                    <div class="grid gap-2">
                                        <Label for="tax-key" class="text-[12px] font-semibold text-[#4b4663]">Key</Label>
                                        <Input
                                            id="tax-key"
                                            v-model="form.key"
                                            class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                            :disabled="!!editingKey"
                                            @update:model-value="keyManual = true"
                                        />
                                        <InputError :message="fieldErrors.key" />
                                    </div>
                                    <div class="grid gap-2">
                                        <Label for="tax-singular" class="text-[12px] font-semibold text-[#4b4663]">
                                            Singular label
                                        </Label>
                                        <Input
                                            id="tax-singular"
                                            v-model="form.singular_label"
                                            class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                        />
                                    </div>
                                    <div class="grid gap-2">
                                        <Label for="tax-plural" class="text-[12px] font-semibold text-[#4b4663]">
                                            Plural label
                                        </Label>
                                        <Input
                                            id="tax-plural"
                                            v-model="form.plural_label"
                                            class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                        />
                                    </div>
                                </div>

                                <div class="mt-4 grid gap-2">
                                    <Label for="tax-description" class="text-[12px] font-semibold text-[#4b4663]">
                                        Description
                                    </Label>
                                    <Textarea
                                        id="tax-description"
                                        v-model="form.description"
                                        :rows="2"
                                        class="rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                    />
                                </div>

                                <div class="mt-4 flex flex-wrap gap-5">
                                    <label class="flex items-center gap-2 text-[13px] font-medium text-[#302d45]">
                                        <Checkbox
                                            v-model:checked="form.is_hierarchical"
                                            :disabled="!!editingKey && ['category', 'tag'].includes(editingKey)"
                                        />
                                        Hierarchical
                                    </label>
                                    <label class="flex items-center gap-2 text-[13px] font-medium text-[#302d45]">
                                        <Checkbox v-model:checked="form.is_enabled" />
                                        Enabled
                                    </label>
                                </div>

                                <div class="mt-5 space-y-2">
                                    <Label class="text-[12px] font-semibold text-[#4b4663]">
                                        Applicable content types
                                    </Label>
                                    <div class="flex flex-wrap gap-2">
                                        <label
                                            v-for="type in contentTypes"
                                            :key="type.key"
                                            class="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#efedf3] bg-[#faf9fd] px-3 py-2 text-[12px] font-semibold text-[#302d45] transition hover:border-violet-200"
                                            :class="
                                                form.content_types.includes(type.key)
                                                    ? 'border-violet-300 bg-[#fbf8ff] text-violet-800'
                                                    : ''
                                            "
                                        >
                                            <Checkbox
                                                :checked="form.content_types.includes(type.key)"
                                                @update:checked="(value) => toggleContentType(type.key, value)"
                                            />
                                            {{ type.name }}
                                        </label>
                                    </div>
                                    <InputError :message="fieldErrors.content_types" />
                                </div>

                                <div class="mt-5 flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        class="h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                                        :disabled="saving"
                                        @click="save"
                                    >
                                        {{ saving ? 'Saving…' : 'Save taxonomy' }}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        class="h-10 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                                        :disabled="saving"
                                        @click="closeForm"
                                    >
                                        Cancel
                                    </Button>
                                </div>
                            </section>

                            <section
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2 class="text-[16px] font-extrabold">Registered taxonomies</h2>
                                        <p class="mt-1 text-[13px] text-[#5b5674]">
                                            Open a taxonomy to manage its terms.
                                        </p>
                                    </div>
                                    <label class="relative w-full max-w-[280px]">
                                        <Search
                                            class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8a859f]"
                                        />
                                        <Input
                                            v-model="search"
                                            class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] pl-9 focus-visible:ring-violet-400"
                                            placeholder="Search taxonomies…"
                                        />
                                    </label>
                                </div>

                                <div v-if="filteredItems.length" class="space-y-2.5">
                                    <article
                                        v-for="item in filteredItems"
                                        :key="item.key"
                                        class="rounded-[14px] border border-[#efedf3] bg-[#faf9fd] p-4 transition hover:border-violet-200 hover:bg-[#fbf8ff]"
                                    >
                                        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                            <div class="flex min-w-0 gap-3">
                                                <div
                                                    class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700"
                                                >
                                                    <component
                                                        :is="item.is_hierarchical ? FolderTree : Tags"
                                                        class="size-5"
                                                    />
                                                </div>
                                                <div class="min-w-0">
                                                    <div class="flex flex-wrap items-center gap-2">
                                                        <Link
                                                            :href="adminUrl(`/taxonomies/${item.key}`)"
                                                            class="truncate text-[15px] font-extrabold text-[#171626] hover:text-violet-700"
                                                        >
                                                            {{ item.name }}
                                                        </Link>
                                                        <span
                                                            class="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                                                            :class="
                                                                item.is_enabled
                                                                    ? 'bg-[#d8fbe3] text-[#087536]'
                                                                    : 'bg-[#f1eff7] text-[#66637a]'
                                                            "
                                                        >
                                                            {{ item.is_enabled ? 'Enabled' : 'Disabled' }}
                                                        </span>
                                                        <span
                                                            v-if="item.is_builtin"
                                                            class="rounded-full bg-[#e8f1ff] px-2.5 py-0.5 text-[10px] font-bold text-[#1d4ed8]"
                                                        >
                                                            Built-in
                                                        </span>
                                                        <span
                                                            class="rounded-full bg-[#efe6ff] px-2.5 py-0.5 text-[10px] font-bold text-violet-800"
                                                        >
                                                            {{ item.is_hierarchical ? 'Hierarchical' : 'Flat' }}
                                                        </span>
                                                    </div>
                                                    <p class="mt-1.5 text-[12px] text-[#5b5674]">
                                                        <code class="rounded bg-white px-1.5 py-0.5 text-[11px]">{{
                                                            item.key
                                                        }}</code>
                                                        <span v-if="item.description"> · {{ item.description }}</span>
                                                    </p>
                                                    <div
                                                        v-if="item.content_types?.length"
                                                        class="mt-2 flex flex-wrap gap-1.5"
                                                    >
                                                        <span
                                                            v-for="typeKey in item.content_types"
                                                            :key="typeKey"
                                                            class="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#4b4663]"
                                                        >
                                                            {{ typeKey }}
                                                        </span>
                                                    </div>
                                                    <p v-else class="mt-2 text-[11px] font-medium text-[#8a859f]">
                                                        No content types assigned
                                                    </p>
                                                </div>
                                            </div>

                                            <div class="flex flex-wrap gap-2 sm:justify-end">
                                                <Button
                                                    as-child
                                                    class="h-9 rounded-[8px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-3 text-[12px]"
                                                >
                                                    <Link :href="adminUrl(`/taxonomies/${item.key}`)">
                                                        Manage terms
                                                        <ChevronRight class="ml-1 size-3.5" />
                                                    </Link>
                                                </Button>
                                                <Button
                                                    v-if="canUpdateTaxonomy"
                                                    type="button"
                                                    variant="outline"
                                                    class="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                                    @click="openEdit(item)"
                                                >
                                                    Edit
                                                </Button>
                                                <Button
                                                    v-if="canUpdateTaxonomy"
                                                    type="button"
                                                    variant="outline"
                                                    class="h-9 rounded-[8px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                                    @click="toggleEnabled(item)"
                                                >
                                                    <Power class="mr-1.5 size-3.5" />
                                                    {{ item.is_enabled ? 'Disable' : 'Enable' }}
                                                </Button>
                                            </div>
                                        </div>
                                    </article>
                                </div>

                                <div
                                    v-else
                                    class="rounded-[12px] border border-dashed border-[#dfdbea] bg-[#faf9fd] px-4 py-10 text-center"
                                >
                                    <span
                                        class="mx-auto grid size-12 place-items-center rounded-[14px] bg-[#efe6ff] text-violet-700"
                                    >
                                        <Tags class="size-6" />
                                    </span>
                                    <p class="mt-3 text-[14px] font-extrabold text-[#171626]">
                                        {{ search ? 'No taxonomies match your search' : 'No taxonomies registered yet' }}
                                    </p>
                                    <p class="mx-auto mt-1 max-w-sm text-[13px] text-[#5b5674]">
                                        {{
                                            search
                                                ? 'Try a different name or key.'
                                                : 'Create a custom taxonomy or manage built-in categories and tags.'
                                        }}
                                    </p>
                                    <Button
                                        v-if="canCreateTaxonomy && !search"
                                        type="button"
                                        class="mt-4 h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                        @click="openCreate"
                                    >
                                        <Plus class="mr-2 size-4" />
                                        Create taxonomy
                                    </Button>
                                </div>
                            </section>
                        </div>

                        <aside class="space-y-4 xl:sticky xl:top-[78px]">
                            <section
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="mb-3 text-[16px] font-extrabold">Overview</h2>
                                <div class="grid grid-cols-3 gap-2">
                                    <div class="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-3 py-3 text-center">
                                        <p class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Total</p>
                                        <p class="mt-1 text-[22px] font-extrabold">{{ items.length }}</p>
                                    </div>
                                    <div class="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-3 py-3 text-center">
                                        <p class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Enabled</p>
                                        <p class="mt-1 text-[22px] font-extrabold">{{ enabledCount }}</p>
                                    </div>
                                    <div class="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] px-3 py-3 text-center">
                                        <p class="text-[11px] font-bold uppercase tracking-wide text-[#8a859f]">Nested</p>
                                        <p class="mt-1 text-[22px] font-extrabold">{{ hierarchicalCount }}</p>
                                    </div>
                                </div>
                            </section>

                            <section
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                                    <Lightbulb class="size-5 text-violet-700" />
                                    Tips
                                </h2>
                                <ul class="space-y-2.5 text-[12px] leading-[18px]">
                                    <li class="flex gap-2.5">
                                        <Check
                                            class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                        />
                                        Built-in category and tag keys stay fixed after creation.
                                    </li>
                                    <li class="flex gap-2.5">
                                        <Check
                                            class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                        />
                                        Hierarchical taxonomies support parent/child terms.
                                    </li>
                                    <li class="flex gap-2.5">
                                        <Check
                                            class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                        />
                                        Assign content types so editors see the taxonomy where needed.
                                    </li>
                                </ul>
                            </section>
                        </aside>
                    </div>
                </template>
            </main>
        </div>
    </AppLayout>
</template>
