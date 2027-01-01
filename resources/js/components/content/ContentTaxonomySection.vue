<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { ApiClientError } from '@/lib/api';
import { slugify } from '@/lib/slug';
import { createTerm, listTaxonomies, listTerms } from '@/lib/taxonomy-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { ContentTermAssociation, TaxonomyItem, TermItem } from '@/types/taxonomy';
import { Search, X } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

const props = withDefaults(
    defineProps<{
        modelValue: ContentTermAssociation[];
        contentType: string;
        disabled?: boolean;
        /** Limit which taxonomies appear. */
        scope?: 'all' | 'hierarchical' | 'flat';
        variant?: 'default' | 'inspector';
    }>(),
    {
        disabled: false,
        scope: 'all',
        variant: 'default',
    },
);

const emit = defineEmits<{
    'update:modelValue': [value: ContentTermAssociation[]];
}>();

const { canViewTaxonomy, canViewTerm, canCreateTerm } = useCmsPermissions();

const taxonomies = ref<TaxonomyItem[]>([]);
const termsByTaxonomy = ref<Record<string, TermItem[]>>({});
const searchByTaxonomy = ref<Record<string, string>>({});
const loading = ref(false);
const error = ref<string | null>(null);
const creatingFor = ref<string | null>(null);
const newTermName = ref('');

const selectedIds = computed(() => new Set(props.modelValue.map((item) => item.id)));
const scopedTaxonomies = computed(() => {
    if (props.scope === 'hierarchical') return taxonomies.value.filter((item) => item.is_hierarchical);
    if (props.scope === 'flat') return taxonomies.value.filter((item) => !item.is_hierarchical);
    return taxonomies.value;
});
const showAdd = ref<Record<string, boolean>>({});
const addingName = ref<Record<string, string>>({});

function selectedFor(taxonomyKey: string) {
    return props.modelValue.filter((item) => item.taxonomy === taxonomyKey);
}

function setSelected(next: ContentTermAssociation[]) {
    emit('update:modelValue', next);
}

function isChecked(termId: string): boolean {
    return selectedIds.value.has(termId);
}

function toggleTerm(term: TermItem, taxonomyKey: string, checked: boolean | 'indeterminate') {
    const on = checked === true;
    if (on) {
        if (selectedIds.value.has(term.id)) {
            return;
        }
        setSelected([
            ...props.modelValue,
            {
                id: term.id,
                taxonomy: taxonomyKey,
                name: term.name,
                slug: term.slug,
                parent_id: term.parent_id,
            },
        ]);
        return;
    }

    setSelected(props.modelValue.filter((item) => item.id !== term.id));
}

function flatten(nodes: TermItem[], depth = 0): Array<TermItem & { depth: number }> {
    const rows: Array<TermItem & { depth: number }> = [];
    for (const node of nodes) {
        rows.push({ ...node, depth });
        if (node.children?.length) {
            rows.push(...flatten(node.children, depth + 1));
        }
    }
    return rows;
}

function filteredTerms(taxonomyKey: string): Array<TermItem & { depth?: number }> {
    const taxonomy = taxonomies.value.find((item) => item.key === taxonomyKey);
    const terms = termsByTaxonomy.value[taxonomyKey] ?? [];
    const q = (searchByTaxonomy.value[taxonomyKey] ?? '').trim().toLowerCase();
    const rows = taxonomy?.is_hierarchical ? flatten(terms) : terms.map((term) => ({ ...term, depth: 0 }));

    if (!q) {
        return rows;
    }

    return rows.filter((term) => term.name.toLowerCase().includes(q) || term.slug.toLowerCase().includes(q));
}

async function load() {
    if (!props.contentType || !canViewTaxonomy.value) {
        taxonomies.value = [];
        return;
    }

    loading.value = true;
    error.value = null;

    try {
        const result = await listTaxonomies({
            content_type: props.contentType,
            enabled: 1,
            per_page: 100,
            sort: 'name',
        });
        taxonomies.value = result.items;

        if (canViewTerm.value) {
            const entries = await Promise.all(
                result.items.map(async (taxonomy) => {
                    const terms = await listTerms(taxonomy.key, {
                        hierarchical: taxonomy.is_hierarchical ? 1 : undefined,
                        per_page: 100,
                        sort: 'sort_order,name',
                    });
                    return [taxonomy.key, terms.items] as const;
                }),
            );
            termsByTaxonomy.value = Object.fromEntries(entries);
        }
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to load taxonomies.';
        taxonomies.value = [];
    } finally {
        loading.value = false;
    }
}

async function quickCreate(taxonomyKey: string) {
    if (!canCreateTerm.value || !newTermName.value.trim()) {
        return;
    }

    creatingFor.value = taxonomyKey;
    error.value = null;

    try {
        const created = await createTerm(taxonomyKey, {
            name: newTermName.value.trim(),
            slug: slugify(newTermName.value.trim()),
        });
        const current = termsByTaxonomy.value[taxonomyKey] ?? [];
        termsByTaxonomy.value = {
            ...termsByTaxonomy.value,
            [taxonomyKey]: [...current, created],
        };
        toggleTerm(created, taxonomyKey, true);
        toast.success(`“${created.name}” added.`);
        newTermName.value = '';
        addingName.value = { ...addingName.value, [taxonomyKey]: '' };
        searchByTaxonomy.value = { ...searchByTaxonomy.value, [taxonomyKey]: '' };
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to create term.';
        notifyApiError(err, { fallback: 'Unable to create term.', dedupeKey: 'content-taxonomy-term' });
    } finally {
        creatingFor.value = null;
    }
}

watch(
    () => props.contentType,
    () => {
        void load();
    },
    { immediate: true },
);
</script>

<template>
    <section v-if="variant === 'inspector'" class="space-y-3">
        <p v-if="!canViewTaxonomy" class="text-[12px] leading-4 text-[#655F76]">You do not have permission to browse taxonomies.</p>
        <div v-else-if="loading" class="space-y-2" role="status" aria-label="Loading">
            <Skeleton class="h-8 w-full" />
            <Skeleton class="h-16 w-full rounded-lg" />
        </div>
        <p v-else-if="error" class="text-[12px] text-[#B42318]">{{ error }}</p>
        <p v-else-if="!scopedTaxonomies.length" class="text-[12px] leading-4 text-[#655F76]">
            {{ scope === 'hierarchical' ? 'No categories are available for this content type.' : scope === 'flat' ? 'No tags are available for this content type.' : 'No taxonomies apply to this content type.' }}
        </p>
        <div v-else class="space-y-4">
            <div v-for="taxonomy in scopedTaxonomies" :key="taxonomy.key" class="space-y-2">
                <label v-if="canViewTerm" class="relative block">
                    <Search class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#655F76]" />
                    <input
                        class="h-8 w-full rounded-md border border-[#E6E1EE] bg-white pl-8 pr-2 text-[12px] text-[#1B1730] outline-none placeholder:text-[#655F76] focus:border-[#C4B5FD] focus:shadow-[0_0_0_3px_rgba(124,58,237,0.12)]"
                        :value="searchByTaxonomy[taxonomy.key] ?? ''"
                        :placeholder="taxonomy.is_hierarchical ? 'Search categories' : 'Add or search tags'"
                        :disabled="disabled"
                        @input="searchByTaxonomy[taxonomy.key] = ($event.target as HTMLInputElement).value"
                        @keydown.enter.prevent="newTermName = searchByTaxonomy[taxonomy.key] ?? ''; quickCreate(taxonomy.key)"
                    />
                </label>

                <div v-if="!taxonomy.is_hierarchical && selectedFor(taxonomy.key).length" class="flex flex-wrap gap-1.5">
                    <span
                        v-for="term in selectedFor(taxonomy.key)"
                        :key="term.id"
                        class="inline-flex h-7 items-center gap-1 rounded-full bg-[#F3EDFF] px-2.5 text-[11px] font-semibold text-[#6D28D9]"
                    >
                        {{ term.name }}
                        <button
                            type="button"
                            class="grid size-4 place-items-center rounded-full text-[#6D28D9] hover:bg-white/80"
                            :disabled="disabled"
                            :aria-label="`Remove ${term.name}`"
                            @click="setSelected(modelValue.filter((item) => item.id !== term.id))"
                        >
                            <X class="size-3" />
                        </button>
                    </span>
                </div>

                <p v-if="!canViewTerm" class="text-[12px] text-[#655F76]">You need permission to select terms.</p>
                <ul
                    v-else-if="filteredTerms(taxonomy.key).length || (searchByTaxonomy[taxonomy.key] || '').trim()"
                    class="max-h-44 space-y-0.5 overflow-y-auto pr-0.5"
                >
                    <li
                        v-for="term in filteredTerms(taxonomy.key)"
                        :key="term.id"
                        class="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-[#F7F4FC]"
                        :style="{ paddingLeft: `${4 + (term.depth ?? 0) * 14}px` }"
                    >
                        <Checkbox
                            size="sm"
                            :aria-label="term.name" :checked="isChecked(term.id)"
                            :disabled="disabled"
                            @update:checked="(value) => toggleTerm(term, taxonomy.key, value)"
                        />
                        <span class="text-[13px] text-[#3A3550]">{{ term.name }}</span>
                    </li>
                    <li v-if="!filteredTerms(taxonomy.key).length" class="px-1 py-2 text-[12px] text-[#655F76]">No matching terms.</li>
                </ul>

                <div v-if="canCreateTerm">
                    <button
                        v-if="!showAdd[taxonomy.key]"
                        type="button"
                        class="text-[12px] font-semibold text-[#7C3AED] hover:text-[#6D28D9]"
                        @click="showAdd[taxonomy.key] = true"
                    >
                        + Add new {{ taxonomy.singular_label || taxonomy.name.toLowerCase() }}
                    </button>
                    <div v-else class="flex gap-1.5">
                        <input
                            class="h-8 min-w-0 flex-1 rounded-md border border-[#E6E1EE] bg-white px-2 text-[12px] outline-none focus:border-[#C4B5FD]"
                            :value="addingName[taxonomy.key] ?? ''"
                            :placeholder="`New ${taxonomy.singular_label || taxonomy.name.toLowerCase()}`"
                            :disabled="disabled || creatingFor === taxonomy.key"
                            @input="addingName[taxonomy.key] = ($event.target as HTMLInputElement).value; newTermName = ($event.target as HTMLInputElement).value"
                            @keydown.enter.prevent="quickCreate(taxonomy.key)"
                        />
                        <button
                            type="button"
                            class="h-8 shrink-0 rounded-md bg-[#7C3AED] px-2.5 text-[12px] font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                            :disabled="disabled || creatingFor === taxonomy.key || !(addingName[taxonomy.key] ?? '').trim()"
                            @click="newTermName = addingName[taxonomy.key] ?? ''; quickCreate(taxonomy.key)"
                        >
                            {{ creatingFor === taxonomy.key ? 'Adding…' : 'Add' }}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <section v-else class="space-y-4">
        <div>
            <h3 class="text-sm font-medium">Taxonomies</h3>
            <p class="text-sm text-muted-foreground">Assign categories, tags, and other terms enabled for this content type.</p>
        </div>

        <p v-if="!canViewTaxonomy" class="text-sm text-muted-foreground">
            You need <code class="text-xs">taxonomy.view</code> to browse taxonomies for this content.
        </p>

        <div v-else-if="loading" class="space-y-3" role="status" aria-label="Loading taxonomies">
            <Skeleton class="h-8 w-40" />
            <Skeleton class="h-24 w-full rounded-lg" />
            <Skeleton class="h-24 w-full rounded-lg" />
        </div>

        <p v-else-if="error" class="text-sm text-destructive">{{ error }}</p>

        <p v-else-if="!taxonomies.length" class="text-sm text-muted-foreground">No enabled taxonomies apply to this content type.</p>

        <div v-else class="space-y-5">
            <div
                v-for="taxonomy in taxonomies"
                :key="taxonomy.key"
                class="space-y-3 rounded-xl border border-sidebar-border/70 p-3 dark:border-sidebar-border"
            >
                <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <Label class="text-sm font-medium">{{ taxonomy.name }}</Label>
                        <p class="text-xs text-muted-foreground">{{ taxonomy.is_hierarchical ? 'Hierarchical' : 'Flat' }}</p>
                    </div>
                    <Input
                        v-if="canViewTerm"
                        class="max-w-xs"
                        :model-value="searchByTaxonomy[taxonomy.key] ?? ''"
                        placeholder="Search terms…"
                        :disabled="disabled"
                        @update:model-value="(value) => (searchByTaxonomy[taxonomy.key] = String(value))"
                    />
                </div>

                <p v-if="!canViewTerm" class="text-sm text-muted-foreground">You need <code class="text-xs">term.view</code> to select terms.</p>

                <ul v-else class="max-h-48 space-y-1 overflow-y-auto">
                    <li
                        v-for="term in filteredTerms(taxonomy.key)"
                        :key="term.id"
                        class="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-muted/40"
                        :style="{ paddingLeft: `${8 + (term.depth ?? 0) * 16}px` }"
                    >
                        <Checkbox
                            :aria-label="term.name" :checked="isChecked(term.id)"
                            :disabled="disabled"
                            @update:checked="(value) => toggleTerm(term, taxonomy.key, value)"
                        />
                        <span class="text-sm">{{ term.name }}</span>
                    </li>
                    <li v-if="!filteredTerms(taxonomy.key).length" class="px-1 py-1 text-sm text-muted-foreground">No matching terms.</li>
                </ul>

                <div v-if="canCreateTerm" class="flex flex-col gap-2 sm:flex-row">
                    <Input
                        v-model="newTermName"
                        class="flex-1"
                        :placeholder="`New ${taxonomy.name.toLowerCase()}…`"
                        :disabled="disabled || creatingFor === taxonomy.key"
                        @keyup.enter="quickCreate(taxonomy.key)"
                    />
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        :disabled="disabled || creatingFor === taxonomy.key || !newTermName.trim()"
                        @click="quickCreate(taxonomy.key)"
                    >
                        {{ creatingFor === taxonomy.key ? 'Creating…' : 'Add term' }}
                    </Button>
                </div>
            </div>

            <div v-if="modelValue.length" class="flex flex-wrap gap-2">
                <span v-for="term in modelValue" :key="term.id" class="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs">
                    {{ term.taxonomy ? `${term.taxonomy}: ` : '' }}{{ term.name }}
                    <button
                        type="button"
                        class="text-muted-foreground hover:text-foreground"
                        :disabled="disabled"
                        @click="setSelected(modelValue.filter((item) => item.id !== term.id))"
                    >
                        ×
                    </button>
                </span>
            </div>
        </div>
    </section>
</template>
