<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import TermTree from '@/components/taxonomy/TermTree.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { slugify } from '@/lib/slug';
import { createTerm, deleteTerm, getTaxonomy, listTerms, updateTerm } from '@/lib/taxonomy-api';
import { emptySeoMetadata, normalizeSeoMetadata, type SeoMetadata } from '@/types/seo';
import type { TaxonomyItem, TermItem } from '@/types/taxonomy';
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft, Check, CheckCircle2, FolderTree, Lightbulb, Plus, Search, Tags, X, XCircle } from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';

const props = defineProps<{
    taxonomyKey: string;
}>();

const { canViewTaxonomy, canViewTerm, canCreateTerm, canUpdateTerm, canDeleteTerm } = useCmsPermissions();

const taxonomy = ref<TaxonomyItem | null>(null);
const terms = ref<TermItem[]>([]);
const flatParents = ref<TermItem[]>([]);
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const forbidden = ref(false);
const notFound = ref(false);
const fieldErrors = ref<Record<string, string>>({});
const q = ref('');
const showForm = ref(false);
const editingId = ref<string | null>(null);
const slugManual = ref(false);

const form = ref({
    name: '',
    slug: '',
    description: '',
    parent_id: '' as string,
    sort_order: 0,
    seo: emptySeoMetadata() as SeoMetadata,
});

const termCount = computed(() => flattenTerms(terms.value).length);

const parentOptions = computed(() => flatParents.value.filter((item) => item.id !== editingId.value));

function flattenTerms(nodes: TermItem[], acc: TermItem[] = []): TermItem[] {
    for (const node of nodes) {
        acc.push(node);
        if (node.children?.length) {
            flattenTerms(node.children, acc);
        }
    }
    return acc;
}

function resetForm() {
    form.value = {
        name: '',
        slug: '',
        description: '',
        parent_id: '',
        sort_order: 0,
        seo: emptySeoMetadata(),
    };
    editingId.value = null;
    slugManual.value = false;
    fieldErrors.value = {};
}

function openCreate(parentId: string | null = null) {
    resetForm();
    form.value.parent_id = parentId ?? '';
    showForm.value = true;
}

function openEdit(term: TermItem) {
    editingId.value = term.id;
    showForm.value = true;
    slugManual.value = true;
    form.value = {
        name: term.name,
        slug: term.slug,
        description: term.description ?? '',
        parent_id: term.parent_id ?? '',
        sort_order: term.sort_order,
        seo: normalizeSeoMetadata(term.seo),
    };
    fieldErrors.value = {};
}

function closeForm() {
    showForm.value = false;
    resetForm();
}

function onNameInput(value: string | number) {
    form.value.name = String(value);
    if (!slugManual.value) {
        form.value.slug = slugify(form.value.name);
    }
}

async function loadTaxonomy() {
    taxonomy.value = await getTaxonomy(props.taxonomyKey);
}

async function loadTerms() {
    if (!canViewTerm.value) {
        terms.value = [];
        return;
    }

    const hierarchical = taxonomy.value?.is_hierarchical ? 1 : undefined;
    const result = await listTerms(props.taxonomyKey, {
        q: q.value || undefined,
        hierarchical,
        per_page: 100,
        sort: 'sort_order,name',
    });
    terms.value = result.items;
    flatParents.value = taxonomy.value?.is_hierarchical ? flattenTerms(result.items) : result.items;
}

async function load() {
    if (!canViewTaxonomy.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;
    notFound.value = false;

    try {
        await loadTaxonomy();
        await loadTerms();
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else if (err instanceof ApiClientError && err.status === 404) {
            notFound.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load taxonomy.';
        }
    } finally {
        loading.value = false;
    }
}

async function save() {
    if (!taxonomy.value) {
        return;
    }

    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    const payload = {
        name: form.value.name,
        slug: form.value.slug,
        description: form.value.description || null,
        parent_id: taxonomy.value.is_hierarchical ? form.value.parent_id || null : null,
        sort_order: Number(form.value.sort_order) || 0,
        seo: form.value.seo,
    };

    try {
        if (editingId.value) {
            if (!canUpdateTerm.value) {
                return;
            }
            await updateTerm(editingId.value, payload);
            flash.value = 'Term updated.';
        } else {
            if (!canCreateTerm.value) {
                return;
            }
            await createTerm(taxonomy.value.key, payload);
            flash.value = 'Term created.';
        }
        closeForm();
        await loadTerms();
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to save term.';
        }
    } finally {
        saving.value = false;
    }
}

async function onRemove(term: TermItem) {
    if (!canDeleteTerm.value) {
        return;
    }
    if (!window.confirm(`Delete term “${term.name}”?`)) {
        return;
    }
    try {
        await deleteTerm(term.id);
        flash.value = 'Term deleted.';
        await loadTerms();
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 422) {
            if (
                window.confirm(
                    `Term “${term.name}” is still assigned to content. Detach associations and delete the term? Content items are not deleted.`,
                )
            ) {
                try {
                    await deleteTerm(term.id, { force: true });
                    flash.value = 'Term deleted; content associations detached.';
                    await loadTerms();
                    return;
                } catch (forceErr) {
                    error.value = forceErr instanceof ApiClientError ? forceErr.message : 'Unable to delete term.';
                    return;
                }
            }
            error.value = err.message;
            return;
        }
        error.value = err instanceof ApiClientError ? err.message : 'Unable to delete term.';
    }
}

watch(q, () => {
    void loadTerms().catch((err) => {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to search terms.';
    });
});

onMounted(load);
</script>

<template>
    <Head :title="taxonomy?.name ? `${taxonomy.name} terms` : 'Taxonomy terms'" />

    <AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
                <div class="mb-5">
                    <Link
                        :href="adminUrl('/taxonomies')"
                        class="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b5674] hover:text-violet-700"
                    >
                        <ArrowLeft class="size-4" />
                        Back to Taxonomies
                    </Link>
                </div>

                <header class="mb-7 flex flex-wrap items-start justify-between gap-4">
                    <div class="flex min-w-0 items-start gap-4">
                        <div class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                            <component :is="taxonomy?.is_hierarchical ? FolderTree : Tags" class="size-[22px]" />
                        </div>
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-2">
                                <h1 class="text-[22px] font-extrabold leading-tight tracking-[-.03em]">
                                    {{ taxonomy?.name || 'Taxonomy' }}
                                </h1>
                                <span
                                    v-if="taxonomy"
                                    class="rounded-full px-3 py-1 text-[11px] font-bold"
                                    :class="
                                        taxonomy.is_enabled
                                            ? 'bg-[#d8fbe3] text-[#087536]'
                                            : 'bg-[#f1eff7] text-[#66637a]'
                                    "
                                >
                                    {{ taxonomy.is_enabled ? 'Enabled' : 'Disabled' }}
                                </span>
                                <span
                                    v-if="taxonomy"
                                    class="rounded-full bg-[#efe6ff] px-3 py-1 text-[11px] font-bold text-violet-800"
                                >
                                    {{ taxonomy.is_hierarchical ? 'Hierarchical' : 'Flat' }}
                                </span>
                            </div>
                            <p class="mt-1 text-[14px] font-medium text-[#4b4663]">
                                <template v-if="taxonomy">
                                    <code class="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[12px]">{{ taxonomy.key }}</code>
                                    <span v-if="taxonomy.description"> · {{ taxonomy.description }}</span>
                                    <span v-else> · Manage terms for this taxonomy.</span>
                                </template>
                                <template v-else>Manage terms for this taxonomy.</template>
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2.5">
                        <Button
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            as-child
                        >
                            <Link :href="adminUrl('/taxonomies')">All taxonomies</Link>
                        </Button>
                        <Button
                            v-if="canCreateTerm && taxonomy"
                            class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                            type="button"
                            @click="openCreate()"
                        >
                            <Plus class="mr-2 size-[17px]" />
                            Add term
                        </Button>
                    </div>
                </header>

                <div
                    v-if="forbidden"
                    class="mb-4 flex items-start gap-3 rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950"
                >
                    <XCircle class="mt-0.5 size-4 shrink-0" />
                    You do not have permission to view this taxonomy.
                </div>

                <div
                    v-else-if="notFound"
                    class="mb-4 rounded-[14px] border border-dashed border-[#dfdbea] bg-white px-4 py-8 text-center text-[13px] text-[#5b5674]"
                >
                    Taxonomy not found.
                </div>

                <div v-else-if="loading" class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                    <Skeleton class="h-[420px] w-full rounded-[15px]" />
                    <Skeleton class="h-56 w-full rounded-[15px]" />
                </div>

                <template v-else-if="taxonomy">
                    <div v-if="error || flash" class="mb-4 space-y-2">
                        <div
                            v-if="error"
                            class="flex items-start justify-between gap-3 rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800"
                        >
                            <span class="flex items-start gap-2">
                                <XCircle class="mt-0.5 size-4 shrink-0" />
                                {{ error }}
                            </span>
                            <button type="button" class="rounded p-1 hover:bg-red-100" aria-label="Dismiss" @click="error = null">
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
                            <button type="button" class="rounded p-1 hover:bg-emerald-100" aria-label="Dismiss" @click="flash = null">
                                <X class="size-4" />
                            </button>
                        </div>
                    </div>

                    <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                        <div class="min-w-0 space-y-4">
                            <section
                                v-if="showForm"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 class="text-[16px] font-extrabold">
                                            {{ editingId ? 'Edit term' : 'Create term' }}
                                        </h2>
                                        <p class="mt-1 text-[13px] text-[#5b5674]">
                                            {{
                                                editingId
                                                    ? 'Update labels, hierarchy, and SEO for this term.'
                                                    : 'Add a new term to this taxonomy.'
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
                                        <Label for="term-name" class="text-[12px] font-semibold text-[#4b4663]">Name</Label>
                                        <Input
                                            id="term-name"
                                            class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                            :model-value="form.name"
                                            @update:model-value="onNameInput"
                                        />
                                        <InputError :message="fieldErrors.name" />
                                    </div>
                                    <div class="grid gap-2">
                                        <Label for="term-slug" class="text-[12px] font-semibold text-[#4b4663]">Slug</Label>
                                        <Input
                                            id="term-slug"
                                            v-model="form.slug"
                                            class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                            @update:model-value="slugManual = true"
                                        />
                                        <InputError :message="fieldErrors.slug" />
                                    </div>
                                </div>

                                <div class="mt-4 grid gap-2">
                                    <Label for="term-description" class="text-[12px] font-semibold text-[#4b4663]">
                                        Description
                                    </Label>
                                    <Textarea
                                        id="term-description"
                                        v-model="form.description"
                                        :rows="2"
                                        class="rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                    />
                                </div>

                                <div class="mt-4 grid gap-4 md:grid-cols-2">
                                    <div v-if="taxonomy.is_hierarchical" class="grid gap-2">
                                        <Label for="term-parent" class="text-[12px] font-semibold text-[#4b4663]">
                                            Parent
                                        </Label>
                                        <select
                                            id="term-parent"
                                            v-model="form.parent_id"
                                            class="flex h-10 w-full rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] px-3 text-sm outline-none focus:border-violet-400"
                                        >
                                            <option value="">No parent (root)</option>
                                            <option
                                                v-for="parent in parentOptions"
                                                :key="parent.id"
                                                :value="parent.id"
                                            >
                                                {{ parent.name }}
                                            </option>
                                        </select>
                                        <InputError :message="fieldErrors.parent_id" />
                                    </div>
                                    <div class="grid gap-2 md:max-w-xs">
                                        <Label for="term-order" class="text-[12px] font-semibold text-[#4b4663]">
                                            Sort order
                                        </Label>
                                        <Input
                                            id="term-order"
                                            v-model.number="form.sort_order"
                                            type="number"
                                            min="0"
                                            class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                        />
                                    </div>
                                </div>

                                <div class="mt-5 border-t border-[#efedf3] pt-5">
                                    <h3 class="text-[13px] font-extrabold text-[#171626]">SEO</h3>
                                    <div class="mt-3 grid gap-4 md:grid-cols-2">
                                        <div class="grid gap-2">
                                            <Label for="term-seo-title" class="text-[12px] font-semibold text-[#4b4663]">
                                                SEO title
                                            </Label>
                                            <Input
                                                id="term-seo-title"
                                                class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                                :model-value="form.seo.title ?? ''"
                                                @update:model-value="form.seo.title = String($event || '') || null"
                                            />
                                        </div>
                                        <div class="grid gap-2">
                                            <Label
                                                for="term-seo-canonical"
                                                class="text-[12px] font-semibold text-[#4b4663]"
                                            >
                                                Canonical URL
                                            </Label>
                                            <Input
                                                id="term-seo-canonical"
                                                class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                                :model-value="form.seo.canonical_url ?? ''"
                                                placeholder="/category/example"
                                                @update:model-value="
                                                    form.seo.canonical_url = String($event || '') || null
                                                "
                                            />
                                        </div>
                                        <div class="grid gap-2 md:col-span-2">
                                            <Label
                                                for="term-seo-description"
                                                class="text-[12px] font-semibold text-[#4b4663]"
                                            >
                                                Meta description
                                            </Label>
                                            <Textarea
                                                id="term-seo-description"
                                                class="rounded-[10px] border-[#dfdbea] bg-[#faf9fd] focus-visible:ring-violet-400"
                                                :model-value="form.seo.description ?? ''"
                                                :rows="2"
                                                @update:model-value="
                                                    form.seo.description = String($event || '') || null
                                                "
                                            />
                                        </div>
                                        <label class="flex items-center gap-2 text-[13px] font-medium text-[#302d45]">
                                            <input
                                                type="checkbox"
                                                class="size-4 rounded border-[#dfdbea]"
                                                :checked="form.seo.robots_index !== false"
                                                @change="
                                                    form.seo.robots_index = ($event.target as HTMLInputElement).checked
                                                        ? null
                                                        : false
                                                "
                                            />
                                            Allow indexing
                                        </label>
                                    </div>
                                </div>

                                <div class="mt-5 flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        class="h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                                        :disabled="saving"
                                        @click="save"
                                    >
                                        {{ saving ? 'Saving…' : 'Save term' }}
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
                                        <h2 class="text-[16px] font-extrabold">Terms</h2>
                                        <p class="mt-1 text-[13px] text-[#5b5674]">
                                            {{
                                                taxonomy.is_hierarchical
                                                    ? 'Nested terms for this taxonomy.'
                                                    : 'Flat list of terms for this taxonomy.'
                                            }}
                                        </p>
                                    </div>
                                    <div class="flex flex-wrap items-center gap-2">
                                        <label class="relative w-full min-w-[220px] sm:w-auto">
                                            <Search
                                                class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8a859f]"
                                            />
                                            <Input
                                                v-model="q"
                                                class="h-10 rounded-[10px] border-[#dfdbea] bg-[#faf9fd] pl-9 focus-visible:ring-violet-400"
                                                placeholder="Search terms…"
                                            />
                                        </label>
                                        <Button
                                            v-if="canCreateTerm && !showForm"
                                            type="button"
                                            variant="outline"
                                            class="h-10 rounded-[10px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                            @click="openCreate()"
                                        >
                                            <Plus class="mr-1.5 size-3.5" />
                                            Add
                                        </Button>
                                    </div>
                                </div>

                                <p v-if="!canViewTerm" class="rounded-[12px] border border-dashed border-[#dfdbea] bg-[#faf9fd] px-4 py-6 text-center text-[13px] text-[#5b5674]">
                                    You need <code class="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[12px]">term.view</code>
                                    to list terms.
                                </p>

                                <div v-else-if="terms.length" class="rounded-[12px] border border-[#efedf3] bg-[#faf9fd] p-2">
                                    <TermTree
                                        :terms="terms"
                                        :can-update="canUpdateTerm"
                                        :can-delete="canDeleteTerm"
                                        @edit="openEdit"
                                        @remove="onRemove"
                                    />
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
                                    <p class="mt-3 text-[14px] font-extrabold text-[#171626]">No terms yet</p>
                                    <p class="mx-auto mt-1 max-w-sm text-[13px] text-[#5b5674]">
                                        {{
                                            q
                                                ? 'No terms match your search.'
                                                : 'Create the first term to start organizing content.'
                                        }}
                                    </p>
                                    <Button
                                        v-if="canCreateTerm && !q"
                                        type="button"
                                        class="mt-4 h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px]"
                                        @click="openCreate()"
                                    >
                                        <Plus class="mr-2 size-4" />
                                        Add term
                                    </Button>
                                </div>
                            </section>
                        </div>

                        <aside class="space-y-4 xl:sticky xl:top-[78px]">
                            <section
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="mb-3 text-[16px] font-extrabold">Overview</h2>
                                <dl class="space-y-3 text-[13px]">
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Key</dt>
                                        <dd>
                                            <code class="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[11px]">{{
                                                taxonomy.key
                                            }}</code>
                                        </dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Terms</dt>
                                        <dd class="font-extrabold">{{ termCount }}</dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Structure</dt>
                                        <dd class="font-semibold">
                                            {{ taxonomy.is_hierarchical ? 'Hierarchical' : 'Flat' }}
                                        </dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Status</dt>
                                        <dd class="font-semibold">
                                            {{ taxonomy.is_enabled ? 'Enabled' : 'Disabled' }}
                                        </dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Singular</dt>
                                        <dd class="truncate font-semibold">
                                            {{ taxonomy.singular_label || taxonomy.name }}
                                        </dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-[#8a859f]">Plural</dt>
                                        <dd class="truncate font-semibold">
                                            {{ taxonomy.plural_label || taxonomy.name }}
                                        </dd>
                                    </div>
                                </dl>
                            </section>

                            <section
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="mb-3 text-[16px] font-extrabold">Assigned content types</h2>
                                <div v-if="taxonomy.content_types?.length" class="flex flex-wrap gap-1.5">
                                    <span
                                        v-for="typeKey in taxonomy.content_types"
                                        :key="typeKey"
                                        class="rounded-full bg-[#efe6ff] px-2.5 py-1 text-[11px] font-bold text-violet-800"
                                    >
                                        {{ typeKey }}
                                    </span>
                                </div>
                                <p v-else class="text-[13px] text-[#5b5674]">No content types assigned.</p>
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
                                        Slugs should stay stable once content is using them.
                                    </li>
                                    <li class="flex gap-2.5">
                                        <Check
                                            class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                        />
                                        Hierarchical taxonomies can nest parents and children.
                                    </li>
                                    <li class="flex gap-2.5">
                                        <Check
                                            class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white"
                                        />
                                        Deleting a term in use asks before detaching associations.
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
