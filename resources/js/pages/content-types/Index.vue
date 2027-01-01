<script setup lang="ts">
/**
 * Content Types admin hub.
 * Visual design is locked — wire behaviour without changing layout or styling.
 * Reuses Select, SearchField, ConfirmDialog, EmptyState, DropdownMenu from Posts/Pages/Media.
 */
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { SearchField } from '@/components/ui/filter-bar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, type SelectOption } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { createContentType, deleteContentType, listContentTypes, updateContentType } from '@/lib/content-api';
import { slugify } from '@/lib/slug';
import { listTaxonomies } from '@/lib/taxonomy-api';
import type { ContentType, ContentTypeFeatures, FieldDefinition } from '@/types/content';
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowDownToLine,
    ArrowUpFromLine,
    BriefcaseBusiness,
    Check,
    ChevronDown,
    ChevronRight,
    FileText,
    Grid2X2,
    History,
    Image as ImageIcon,
    Layers3,
    LayoutGrid,
    Lightbulb,
    List,
    MessageSquare,
    MoreVertical,
    Pencil,
    Plus,
    Quote,
    Settings2,
    Shapes,
    ShoppingBag,
    SquarePen,
    SquarePlus,
    Star,
    Tag,
    UserRound,
    UsersRound,
    Zap,
} from 'lucide-vue-next';
import { computed, onMounted, ref, type Component } from 'vue';

type HubTab = 'post-types' | 'taxonomies' | 'custom-fields' | 'field-groups';
type SortField = 'name' | 'slug' | 'entries' | 'status';
type TypeIconKey = 'post' | 'page' | 'portfolio' | 'team' | 'testimonial' | 'product';
type TypeRow = {
    key: string;
    name: string;
    description: string;
    slug: string;
    entries: number;
    support: string[];
    icon: TypeIconKey;
    item: ContentType;
    enabled: boolean;
    builtin: boolean;
};
type FieldRow = FieldDefinition & { typeName: string; typeKey: string };
type GroupRow = { name: string; slug: string; fields: number; assigned: string };
type ConfirmKind = 'bulk-enable' | 'bulk-disable' | 'delete';

const { canViewContent, canManageContentTypes } = useCmsPermissions();

const items = ref<ContentType[]>([]);
const taxonomies = ref<{ key: string; name: string; description: string | null; is_enabled: boolean; is_builtin?: boolean }[]>([]);
const loading = ref(true);
const saving = ref(false);
const acting = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const forbidden = ref(false);
const fieldErrors = ref<Record<string, string>>({});
const showCreate = ref(false);
const activeTab = ref<HubTab>('post-types');
const search = ref('');
const statusFilter = ref('all');
const viewMode = ref<'grid' | 'list'>('list');
const selectedKeys = ref<string[]>([]);
const bulkAction = ref('');
const importInput = ref<HTMLInputElement | null>(null);
const sortField = ref<SortField>('name');
const sortDir = ref<'asc' | 'desc'>('asc');
const confirmOpen = ref(false);
const confirmKind = ref<ConfirmKind>('delete');
const confirmTargetKey = ref<string | null>(null);

const statusSelectOptions: SelectOption[] = [
    { value: 'all', label: 'All Statuses' },
    { value: 'active', label: 'Active' },
    { value: 'disabled', label: 'Disabled' },
];

const bulkSelectOptions: SelectOption[] = [
    { value: '', label: 'Bulk Actions' },
    { value: 'enable', label: 'Enable selected' },
    { value: 'disable', label: 'Disable selected' },
    { value: 'export', label: 'Export selected' },
];

function iconKeyFor(key: string): TypeIconKey {
    if (key === 'portfolio') return 'portfolio';
    if (key === 'team') return 'team';
    if (key === 'testimonial') return 'testimonial';
    if (key === 'product') return 'product';
    if (key === 'page') return 'page';
    return 'post';
}

function supportFromFeatures(features?: ContentTypeFeatures | null): string[] {
    const icons: string[] = ['pencil'];
    if (features?.featured_image) icons.push('image');
    if (features?.excerpt) icons.push('quote');
    if (features?.author) icons.push('user');
    if (features?.taxonomies) icons.push('tag');
    if (features?.custom_fields) icons.push('layout');
    if (features?.revisions) icons.push('history');
    if (features?.body) icons.push('comments');
    return icons;
}

const typeRows = computed<TypeRow[]>(() =>
    items.value.map((item) => ({
        key: item.key,
        name: item.name,
        description: item.description ?? 'Custom content type.',
        slug: item.key,
        entries: item.entries_count ?? 0,
        support: supportFromFeatures(item.features ?? item.settings?.features),
        icon: iconKeyFor(item.key),
        item,
        enabled: item.is_enabled,
        builtin: !!item.is_builtin,
    })),
);

const fieldRows = computed<FieldRow[]>(() =>
    typeRows.value.flatMap((type) =>
        (type.item.fields ?? []).map((field) => ({
            ...field,
            typeName: type.name,
            typeKey: type.key,
        })),
    ),
);

const groupRows = computed<GroupRow[]>(() => {
    const groups = new Map<string, { name: string; slug: string; fields: number; assigned: Set<string> }>();
    typeRows.value.forEach((type) => {
        (type.item.fields ?? []).forEach((field) => {
            const name = field.group?.trim() || 'General';
            const slug = slugify(name) || 'general';
            const existing = groups.get(slug) ?? { name, slug, fields: 0, assigned: new Set<string>() };
            existing.fields += 1;
            existing.assigned.add(type.name);
            groups.set(slug, existing);
        });
    });
    return Array.from(groups.values())
        .map((group) => ({
            name: group.name,
            slug: group.slug,
            fields: group.fields,
            assigned: Array.from(group.assigned).sort((a, b) => a.localeCompare(b)).join(', ') || '—',
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
});

const shownTypes = computed(() => {
    let rows = typeRows.value.filter((row) => {
        const matchesSearch = `${row.name} ${row.slug} ${row.description}`.toLowerCase().includes(search.value.toLowerCase());
        const matchesStatus =
            statusFilter.value === 'all' || (statusFilter.value === 'active' ? row.enabled : !row.enabled);
        return matchesSearch && matchesStatus;
    });

    const direction = sortDir.value === 'asc' ? 1 : -1;
    rows = [...rows].sort((a, b) => {
        if (sortField.value === 'entries') return (a.entries - b.entries) * direction;
        if (sortField.value === 'status') return (Number(a.enabled) - Number(b.enabled)) * direction;
        if (sortField.value === 'slug') return a.slug.localeCompare(b.slug) * direction;
        return a.name.localeCompare(b.name) * direction;
    });
    return rows;
});

const shownTaxonomies = computed(() =>
    taxonomies.value.filter((row) =>
        `${row.name} ${row.key} ${row.description ?? ''}`.toLowerCase().includes(search.value.toLowerCase()),
    ),
);

const shownFields = computed(() =>
    fieldRows.value.filter((field) =>
        `${field.label} ${field.key} ${field.typeName} ${field.data_type}`.toLowerCase().includes(search.value.toLowerCase()),
    ),
);

const shownGroups = computed(() =>
    groupRows.value.filter((group) =>
        `${group.name} ${group.slug} ${group.assigned}`.toLowerCase().includes(search.value.toLowerCase()),
    ),
);

const currentCount = computed(() => {
    if (activeTab.value === 'post-types') return typeRows.value.length;
    if (activeTab.value === 'taxonomies') return taxonomies.value.length;
    if (activeTab.value === 'custom-fields') return fieldRows.value.length;
    return groupRows.value.length;
});

const shownCount = computed(() => {
    if (activeTab.value === 'post-types') return shownTypes.value.length;
    if (activeTab.value === 'taxonomies') return shownTaxonomies.value.length;
    if (activeTab.value === 'custom-fields') return shownFields.value.length;
    return shownGroups.value.length;
});

const headerChecked = computed(() => {
    if (shownTypes.value.length === 0 || selectedKeys.value.length === 0) return false;
    if (shownTypes.value.every((row) => selectedKeys.value.includes(row.key))) return true;
    return 'indeterminate' as const;
});

const firstFieldsTypeKey = computed(() => items.value.find((item) => item.key === 'post')?.key ?? items.value[0]?.key ?? 'post');

const confirmTitle = computed(() => {
    if (confirmKind.value === 'bulk-enable') return 'Enable content types?';
    if (confirmKind.value === 'bulk-disable') return 'Disable content types?';
    return 'Delete content type?';
});

const confirmDescription = computed(() => {
    if (confirmKind.value === 'bulk-enable') {
        return `Enable ${selectedKeys.value.length} selected content type${selectedKeys.value.length === 1 ? '' : 's'}?`;
    }
    if (confirmKind.value === 'bulk-disable') {
        return `Disable ${selectedKeys.value.length} selected content type${selectedKeys.value.length === 1 ? '' : 's'}? Disabled types stay in the library but are hidden from creation flows.`;
    }
    const row = typeRows.value.find((item) => item.key === confirmTargetKey.value);
    return `Delete “${row?.name ?? confirmTargetKey.value}”? This cannot be undone.`;
});

const confirmLabel = computed(() => {
    if (confirmKind.value === 'bulk-enable') return 'Enable';
    if (confirmKind.value === 'bulk-disable') return 'Disable';
    return 'Delete';
});

function supportIcon(name: string): Component {
    return (
        (
            {
                pencil: Pencil,
                image: ImageIcon,
                comments: MessageSquare,
                history: History,
                layout: LayoutGrid,
                user: UserRound,
                quote: Quote,
                tag: Tag,
                cart: ShoppingBag,
            } as Record<string, Component>
        )[name] ?? Check
    );
}

function selectAll(checked: boolean | 'indeterminate') {
    selectedKeys.value = checked === true ? shownTypes.value.map((row) => row.key) : [];
}

function setSelected(key: string, checked: boolean | 'indeterminate') {
    selectedKeys.value =
        checked === true
            ? selectedKeys.value.includes(key)
                ? selectedKeys.value
                : [...selectedKeys.value, key]
            : selectedKeys.value.filter((value) => value !== key);
}

function toggleSort(field: SortField) {
    if (sortField.value === field) {
        sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
        return;
    }
    sortField.value = field;
    sortDir.value = 'asc';
}

function requestBulk() {
    if (!bulkAction.value) return;
    if (bulkAction.value === 'export') {
        exportData(selectedKeys.value.length ? selectedKeys.value : undefined);
        bulkAction.value = '';
        return;
    }
    if (!canManageContentTypes.value || !selectedKeys.value.length) return;
    confirmKind.value = bulkAction.value === 'enable' ? 'bulk-enable' : 'bulk-disable';
    confirmTargetKey.value = null;
    confirmOpen.value = true;
}

function requestDelete(key: string) {
    if (!canManageContentTypes.value) return;
    confirmKind.value = 'delete';
    confirmTargetKey.value = key;
    confirmOpen.value = true;
}

async function runConfirmedAction() {
    acting.value = true;
    error.value = null;
    try {
        if (confirmKind.value === 'delete' && confirmTargetKey.value) {
            await deleteContentType(confirmTargetKey.value);
            items.value = items.value.filter((item) => item.key !== confirmTargetKey.value);
            selectedKeys.value = selectedKeys.value.filter((key) => key !== confirmTargetKey.value);
            flash.value = 'Content type deleted.';
        } else {
            const enabled = confirmKind.value === 'bulk-enable';
            for (const key of selectedKeys.value) {
                const row = items.value.find((item) => item.key === key);
                if (row && row.is_enabled !== enabled) {
                    const updated = await updateContentType(key, { is_enabled: enabled });
                    items.value = items.value.map((item) => (item.key === updated.key ? updated : item));
                }
            }
            selectedKeys.value = [];
            flash.value = enabled ? 'Selected content types enabled.' : 'Selected content types disabled.';
        }
        bulkAction.value = '';
        confirmOpen.value = false;
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to complete that action.';
        confirmOpen.value = false;
    } finally {
        acting.value = false;
    }
}

function exportData(keys?: string[]) {
    const payload = keys?.length ? items.value.filter((item) => keys.includes(item.key)) : items.value;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'branble-content-types.json';
    anchor.click();
    URL.revokeObjectURL(url);
    flash.value = `Exported ${payload.length} content type${payload.length === 1 ? '' : 's'}.`;
}

async function importData(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !canManageContentTypes.value) return;
    try {
        const parsed = JSON.parse(await file.text()) as Partial<ContentType>[];
        if (!Array.isArray(parsed)) throw new Error('The import file must contain a JSON array.');
        let createdCount = 0;
        for (const row of parsed) {
            if (!row.key || !row.name || items.value.some((item) => item.key === row.key)) continue;
            const created = await createContentType({
                key: row.key,
                name: row.name,
                singular_label: row.singular_label ?? row.name,
                plural_label: row.plural_label ?? `${row.name}s`,
                description: row.description ?? null,
                is_enabled: row.is_enabled ?? true,
            });
            items.value = [...items.value, created];
            createdCount += 1;
        }
        flash.value = createdCount ? `Imported ${createdCount} content type${createdCount === 1 ? '' : 's'}.` : 'No new content types to import.';
    } catch (err) {
        error.value = err instanceof Error ? err.message : 'Unable to import content types.';
    } finally {
        input.value = '';
    }
}

const form = ref({
    key: '',
    name: '',
    singular_label: '',
    plural_label: '',
    description: '',
    is_enabled: true,
});
const keyManual = ref(false);

async function load() {
    if (!canViewContent.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    forbidden.value = false;
    try {
        items.value = await listContentTypes();
        try {
            const taxonomyResult = await listTaxonomies({ sort: 'name', per_page: 100 });
            taxonomies.value = taxonomyResult.items;
        } catch {
            taxonomies.value = [];
        }
        selectedKeys.value = selectedKeys.value.filter((key) => items.value.some((item) => item.key === key));
    } catch (err) {
        items.value = [];
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load content types.';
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
        is_enabled: true,
    };
    keyManual.value = false;
    fieldErrors.value = {};
}

function openCreate() {
    resetForm();
    showCreate.value = true;
    flash.value = null;
}

function onNameInput(value: string | number) {
    form.value.name = String(value);
    if (!keyManual.value) {
        const base = slugify(form.value.name).replace(/-/g, '_').slice(0, 64);
        form.value.key = base;
        form.value.singular_label = form.value.name;
        form.value.plural_label = form.value.name ? `${form.value.name}s` : '';
    }
}

async function save() {
    if (!canManageContentTypes.value) return;
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;
    try {
        const created = await createContentType({
            key: form.value.key,
            name: form.value.name,
            singular_label: form.value.singular_label || form.value.name,
            plural_label: form.value.plural_label || `${form.value.name}s`,
            description: form.value.description || null,
            is_enabled: form.value.is_enabled,
        });
        items.value = [...items.value, created];
        showCreate.value = false;
        resetForm();
        flash.value = 'Content type created.';
        activeTab.value = 'post-types';
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to create content type.';
        }
    } finally {
        saving.value = false;
    }
}

async function toggleEnabled(item: ContentType) {
    if (!canManageContentTypes.value) return;
    try {
        const updated = await updateContentType(item.key, { is_enabled: !item.is_enabled });
        items.value = items.value.map((row) => (row.key === updated.key ? updated : row));
        flash.value = updated.is_enabled ? 'Content type enabled.' : 'Content type disabled.';
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to update content type.';
    }
}

onMounted(load);
</script>

<template>
    <Head title="Content types" />

    <AppLayout>
        <div class="content-types-page min-h-full text-[#171626]">
            <main class="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-7 md:px-7">
        <div class="flex min-h-0 flex-col gap-12">
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div class="flex min-w-0 items-center gap-4">
                    <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#eee2ff] text-[#7417df]"><Layers3 class="size-[22px]" /></span>
                    <div>
                        <h1 class="text-[22px] font-bold leading-tight tracking-[-0.03em] text-[#171626]">Content Types</h1>
                        <p class="mt-1 text-[15px] text-[#55536a]">Create and manage custom content types, taxonomies, and custom fields for structured content.</p>
                    </div>
                </div>
                <div class="flex shrink-0 items-center gap-3">
                    <input ref="importInput" type="file" accept="application/json,.json" class="hidden" @change="importData" />
                            <DropdownMenu v-if="canManageContentTypes">
                                <DropdownMenuTrigger as-child><Button type="button" variant="outline" class="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"><ArrowUpFromLine class="size-4"/>Import / Export<ChevronDown class="size-4"/></Button></DropdownMenuTrigger>
                                <DropdownMenuContent align="end" class="min-w-[180px] rounded-[12px] border border-[#e5e1ed] bg-white p-1.5">
                                    <DropdownMenuItem class="cursor-pointer gap-2 rounded-[8px] px-3 py-2 text-sm" @select="importInput?.click()"><ArrowUpFromLine class="size-4"/>Import</DropdownMenuItem>
                                    <DropdownMenuItem class="cursor-pointer gap-2 rounded-[8px] px-3 py-2 text-sm" @select="exportData()"><ArrowDownToLine class="size-4"/>Export</DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                    <Button v-if="canManageContentTypes" type="button" class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]" @click="openCreate"><Plus class="size-5" />Add Content Type</Button>
                </div>
            </div>

            <div v-if="forbidden" class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">You do not have permission to view content types.</div>
            <div v-else-if="loading" class="space-y-3"><Skeleton class="h-12 w-full" /><Skeleton class="h-80 w-full" /></div>

            <template v-else>
                <p v-if="error" class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">{{ error }} <button class="ml-2 underline" @click="error = null">Dismiss</button></p>
                <p v-if="flash" class="text-sm text-emerald-700">{{ flash }}</p>

                <div class="content-types-layout grid min-h-0 flex-1 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                    <section class="min-w-0">
                        <div class="mb-6 flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[14px] border border-[#e0deeb]/80 bg-white/65 p-1">
                            <button
                                v-for="tab in [
                                    { id: 'post-types', label: 'Post Types', count: typeRows.length },
                                    { id: 'taxonomies', label: 'Taxonomies', count: taxonomies.length },
                                    { id: 'custom-fields', label: 'Custom Fields', count: fieldRows.length },
                                    { id: 'field-groups', label: 'Field Groups', count: groupRows.length },
                                ]"
                                :key="tab.id"
                                class="flex h-[36px] shrink-0 items-center gap-3 rounded-[11px] px-5 text-[13px] font-semibold transition-colors"
                                :class="activeTab === tab.id ? 'bg-gradient-to-b from-[#8b29f4] to-[#6410d0] text-white shadow-[0_1px_3px_rgba(92,20,182,.22)]' : 'text-[#19182e] hover:bg-violet-50'"
                                @click="activeTab = tab.id as HubTab"
                            >
                                <span>{{ tab.label }}</span>
                                <span class="rounded-full px-2 py-0.5 text-[11px]" :class="activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-[#efedf6] text-[#29273c]'">{{ tab.count }}</span>
                            </button>
                        </div>

                        <div class="mb-6 flex flex-wrap items-center gap-3">
                            <SearchField
                                v-model="search"
                                :placeholder="activeTab === 'post-types' ? 'Search post types...' : `Search ${activeTab.replace('-', ' ')}...`"
                                :aria-label="activeTab === 'post-types' ? 'Search post types' : `Search ${activeTab}`"
                                class="min-w-[220px] max-w-[368px] border-[#dedce9]"
                            />
                            <Select
                                v-if="activeTab === 'post-types'"
                                v-model="statusFilter"
                                :options="statusSelectOptions"
                                placeholder="All Statuses"
                                aria-label="Filter by status"
                                class="min-w-[185px]"
                            />
                            <div class="ml-auto flex h-[42px] overflow-hidden rounded-[10px] border border-[#dedce9] bg-white p-[2px]">
                                <button type="button" aria-label="Grid view" class="flex w-[54px] items-center justify-center rounded-[8px]" :class="viewMode === 'grid' ? 'bg-gradient-to-b from-[#8b29f4] to-[#6410d0] text-white' : 'text-[#28273c]'" @click="viewMode = 'grid'"><Grid2X2 class="size-[18px]" /></button>
                                <button type="button" aria-label="List view" class="flex w-[54px] items-center justify-center rounded-[8px]" :class="viewMode === 'list' ? 'bg-gradient-to-b from-[#8b29f4] to-[#6410d0] text-white' : 'text-[#28273c]'" @click="viewMode = 'list'"><List class="size-[20px]" /></button>
                            </div>
                        </div>

                        <template v-if="activeTab === 'post-types'">
                            <EmptyState v-if="shownTypes.length === 0" title="No content types found" description="Try adjusting your search or create a new content type." class="border border-[#dfddeb]/80 bg-white/80">
                                <template #icon>
                                    <span class="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700"><Layers3 class="size-7" /></span>
                                </template>
                                <template v-if="canManageContentTypes" #action>
                                    <Button class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none" @click="openCreate"><Plus class="size-5" />Add Content Type</Button>
                                </template>
                            </EmptyState>

                            <div v-else-if="viewMode === 'grid'" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                <article
                                    v-for="row in shownTypes"
                                    :key="row.key"
                                    class="overflow-hidden rounded-[13px] border border-[#dfddeb]/80 bg-white/80 shadow-[0_2px_8px_rgba(32,24,64,.025)]"
                                >
                                    <div class="flex items-start justify-between gap-3 p-4">
                                        <div class="flex min-w-0 items-start gap-3">
                                            <span class="flex size-[44px] shrink-0 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-[#7017df]">
                                                <BriefcaseBusiness v-if="row.icon === 'portfolio'" class="size-[22px]" />
                                                <UsersRound v-else-if="row.icon === 'team'" class="size-[22px]" />
                                                <Star v-else-if="row.icon === 'testimonial'" class="size-[22px]" />
                                                <ShoppingBag v-else-if="row.icon === 'product'" class="size-[22px]" />
                                                <FileText v-else class="size-[22px]" />
                                            </span>
                                            <div class="min-w-0">
                                                <div class="flex flex-wrap items-center gap-2">
                                                    <Link :href="adminUrl(`/content-types/${row.key}`)" class="text-[14px] font-extrabold text-[#151527] hover:underline">{{ row.name }}</Link>
                                                    <span v-if="row.builtin" class="rounded-full bg-[#efe3ff] px-2 py-0.5 text-[10px] font-bold text-[#6720c4]">Core</span>
                                                </div>
                                                <p class="mt-0.5 line-clamp-2 text-[11px] leading-4 text-[#25243b]">{{ row.description }}</p>
                                            </div>
                                        </div>
                                        <Checkbox :checked="selectedKeys.includes(row.key)" :aria-label="`Select ${row.name}`" @update:checked="(value) => setSelected(row.key, value)" />
                                    </div>
                                    <div class="space-y-3 border-t border-[#e9e7ef] px-4 py-3">
                                        <div class="flex items-center justify-between gap-2 text-[12px]">
                                            <span class="rounded-[9px] bg-[#f0eef8] px-3 py-1.5 font-semibold text-[#17172c]">{{ row.slug }}</span>
                                            <span class="font-semibold text-[#17172c]">{{ row.entries }} entries</span>
                                        </div>
                                        <div class="flex w-fit items-center gap-2 rounded-full bg-[#f4f2fa] px-2.5 py-1.5 text-[#131326]">
                                            <component :is="supportIcon(icon)" v-for="(icon, index) in row.support" :key="`${row.key}-grid-${index}`" class="size-[16px]" />
                                        </div>
                                        <div class="flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold"
                                                :class="row.enabled ? 'bg-[#dcf7e5] text-[#135b2d]' : 'bg-[#f3e9e9] text-[#8f2929]'"
                                                :disabled="!canManageContentTypes"
                                                @click="toggleEnabled(row.item)"
                                            >
                                                <Check class="size-3.5 rounded-full bg-[#19ad4b] p-0.5 text-white" />{{ row.enabled ? 'Active' : 'Disabled' }}
                                            </button>
                                            <div class="flex items-center gap-2">
                                                <Link :href="adminUrl(`/content-types/${row.key}`)" class="rounded p-1 text-[#17172c] hover:bg-violet-50" :aria-label="`Configure ${row.name}`"><Pencil class="size-[17px]" /></Link>
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger as-child>
                                                        <button type="button" class="rounded p-1 text-[#17172c] hover:bg-violet-50" :aria-label="`More actions for ${row.name}`"><MoreVertical class="size-[18px]" /></button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end" class="min-w-[180px] rounded-[12px] border border-[#e5e1ed] bg-white p-1.5">
                                                        <DropdownMenuItem as-child class="cursor-pointer rounded-[8px] px-3 py-2 text-sm">
                                                            <Link :href="adminUrl(`/content-types/${row.key}`)">Configure</Link>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem as-child class="cursor-pointer rounded-[8px] px-3 py-2 text-sm">
                                                            <Link :href="adminUrl(`/content-types/${row.key}/fields`)">Manage fields</Link>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem v-if="canManageContentTypes" class="cursor-pointer rounded-[8px] px-3 py-2 text-sm" @select="toggleEnabled(row.item)">{{ row.enabled ? 'Disable' : 'Enable' }}</DropdownMenuItem>
                                                        <DropdownMenuItem v-if="canManageContentTypes && !row.builtin" class="cursor-pointer rounded-[8px] px-3 py-2 text-sm text-red-600" @select="requestDelete(row.key)">Delete</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </div>
                                    </div>
                                </article>
                            </div>

                            <div v-else class="overflow-x-auto rounded-[13px] border border-[#dfddeb]/80 bg-white/80 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                                <table class="w-full min-w-[890px] border-collapse text-left">
                                    <thead class="h-[48px] border-b border-[#e6e4ee] text-[12px] font-bold text-[#17172b]">
                                        <tr>
                                            <th class="w-14 px-4"><Checkbox :checked="headerChecked" aria-label="Select all content types" @update:checked="selectAll" /></th>
                                            <th class="px-2"><button type="button" class="inline-flex items-center" @click="toggleSort('name')">Name <span class="ml-1 text-[10px]">↕</span></button></th>
                                            <th class="px-3"><button type="button" class="inline-flex items-center" @click="toggleSort('slug')">Slug <span class="ml-1 text-[10px]">↕</span></button></th>
                                            <th class="px-3 text-center"><button type="button" class="inline-flex items-center" @click="toggleSort('entries')">Entries <span class="ml-1 text-[10px]">↕</span></button></th>
                                            <th class="px-3">Support</th>
                                            <th class="px-3"><button type="button" class="inline-flex items-center" @click="toggleSort('status')">Status <span class="ml-1 text-[10px]">↕</span></button></th>
                                            <th class="px-4 text-center">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr v-for="row in shownTypes" :key="row.key" class="h-[72px] border-b border-[#e9e7ef] last:border-0 hover:bg-[#fcfbff]">
                                            <td class="px-4"><Checkbox :checked="selectedKeys.includes(row.key)" :aria-label="`Select ${row.name}`" @update:checked="(value) => setSelected(row.key, value)" /></td>
                                            <td class="px-2">
                                                <div class="flex min-w-0 items-center gap-3">
                                                    <span class="flex size-[44px] shrink-0 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-[#7017df]">
                                                        <BriefcaseBusiness v-if="row.icon === 'portfolio'" class="size-[22px]" />
                                                        <UsersRound v-else-if="row.icon === 'team'" class="size-[22px]" />
                                                        <Star v-else-if="row.icon === 'testimonial'" class="size-[22px]" />
                                                        <ShoppingBag v-else-if="row.icon === 'product'" class="size-[22px]" />
                                                        <FileText v-else class="size-[22px]" />
                                                    </span>
                                                    <div class="min-w-0">
                                                        <div class="flex items-center gap-2">
                                                            <Link :href="adminUrl(`/content-types/${row.key}`)" class="text-[14px] font-extrabold text-[#151527] hover:underline">{{ row.name }}</Link>
                                                            <span v-if="row.builtin" class="rounded-full bg-[#efe3ff] px-2 py-0.5 text-[10px] font-bold text-[#6720c4]">Core</span>
                                                        </div>
                                                        <p class="mt-0.5 max-w-[260px] truncate text-[11px] leading-4 text-[#25243b]">{{ row.description }}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td class="px-3"><span class="rounded-[9px] bg-[#f0eef8] px-3 py-1.5 text-[12px] font-semibold text-[#17172c]">{{ row.slug }}</span></td>
                                            <td class="px-3 text-center text-[13px] font-semibold text-[#17172c]">{{ row.entries }}</td>
                                            <td class="px-3">
                                                <div class="flex w-fit items-center gap-2 rounded-full bg-[#f4f2fa] px-2.5 py-1.5 text-[#131326]">
                                                    <component :is="supportIcon(icon)" v-for="(icon, index) in row.support" :key="`${row.key}-${index}`" class="size-[16px]" />
                                                </div>
                                            </td>
                                            <td class="px-3">
                                                <button
                                                    type="button"
                                                    class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold"
                                                    :class="row.enabled ? 'bg-[#dcf7e5] text-[#135b2d]' : 'bg-[#f3e9e9] text-[#8f2929]'"
                                                    :disabled="!canManageContentTypes"
                                                    @click="toggleEnabled(row.item)"
                                                >
                                                    <Check class="size-3.5 rounded-full bg-[#19ad4b] p-0.5 text-white" />{{ row.enabled ? 'Active' : 'Disabled' }}
                                                </button>
                                            </td>
                                            <td class="px-4">
                                                <div class="flex items-center justify-center gap-3">
                                                    <Link :href="adminUrl(`/content-types/${row.key}`)" class="rounded p-1 text-[#17172c] hover:bg-violet-50" :aria-label="`Configure ${row.name}`"><Pencil class="size-[17px]" /></Link>
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger as-child>
                                                            <button type="button" class="rounded p-1 text-[#17172c] hover:bg-violet-50" :aria-label="`More actions for ${row.name}`"><MoreVertical class="size-[18px]" /></button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end" class="min-w-[180px] rounded-[12px] border border-[#e5e1ed] bg-white p-1.5">
                                                            <DropdownMenuItem as-child class="cursor-pointer rounded-[8px] px-3 py-2 text-sm">
                                                                <Link :href="adminUrl(`/content-types/${row.key}`)">Configure</Link>
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem as-child class="cursor-pointer rounded-[8px] px-3 py-2 text-sm">
                                                                <Link :href="adminUrl(`/content-types/${row.key}/fields`)">Manage fields</Link>
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem v-if="canManageContentTypes" class="cursor-pointer rounded-[8px] px-3 py-2 text-sm" @select="toggleEnabled(row.item)">{{ row.enabled ? 'Disable' : 'Enable' }}</DropdownMenuItem>
                                                            <DropdownMenuItem v-if="canManageContentTypes && !row.builtin" class="cursor-pointer rounded-[8px] px-3 py-2 text-sm text-red-600" @select="requestDelete(row.key)">Delete</DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </div>
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </template>

                        <div v-else-if="activeTab === 'taxonomies'" class="overflow-x-auto rounded-[13px] border border-[#dfddeb]/80 bg-white/80">
                            <EmptyState v-if="shownTaxonomies.length === 0" title="No taxonomies found" description="Create taxonomies to organize content across your content types." class="border-0 bg-transparent">
                                <template #icon><span class="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700"><Layers3 class="size-7" /></span></template>
                                <template #action>
                                    <Button as-child variant="outline" class="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5">
                                        <Link :href="adminUrl('/taxonomies')">Manage Taxonomies</Link>
                                    </Button>
                                </template>
                            </EmptyState>
                            <table v-else class="w-full min-w-[650px] text-left">
                                <thead class="h-[48px] border-b border-[#e6e4ee] text-[12px] font-bold"><tr><th class="w-14 px-4"></th><th class="px-3">Name</th><th class="px-3">Slug</th><th class="px-3">Type</th><th class="px-3">Status</th></tr></thead>
                                <tbody>
                                    <tr v-for="row in shownTaxonomies" :key="row.key" class="h-[64px] border-b border-[#e9e7ef] last:border-0">
                                        <td class="px-4"><span class="flex size-9 items-center justify-center rounded-lg bg-[#f0e5ff] text-violet-700"><Layers3 class="size-5" /></span></td>
                                        <td class="px-3">
                                            <Link :href="adminUrl(`/taxonomies/${row.key}`)" class="text-sm font-bold hover:text-violet-700">{{ row.name }}</Link>
                                            <div class="text-[11px] text-slate-600">{{ row.description }}</div>
                                        </td>
                                        <td class="px-3"><span class="rounded-lg bg-[#f0eef8] px-3 py-1.5 text-xs">{{ row.key }}</span></td>
                                        <td class="px-3 text-xs">{{ row.is_builtin ? 'Core' : 'Custom' }}</td>
                                        <td class="px-3"><span class="rounded-full px-3 py-1.5 text-[11px] font-bold" :class="row.is_enabled ? 'bg-[#dcf7e5] text-[#135b2d]' : 'bg-[#f3e9e9] text-[#8f2929]'">{{ row.is_enabled ? 'Active' : 'Disabled' }}</span></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <div v-else-if="activeTab === 'custom-fields'" class="overflow-x-auto rounded-[13px] border border-[#dfddeb]/80 bg-white/80">
                            <EmptyState v-if="shownFields.length === 0" title="No custom fields yet" description="Add field definitions on a content type to extend its structured data." class="border-0 bg-transparent">
                                <template #icon><span class="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700"><FileText class="size-7" /></span></template>
                                <template #action>
                                    <Button as-child class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none">
                                        <Link :href="adminUrl(`/content-types/${firstFieldsTypeKey}/fields`)">Create Custom Field</Link>
                                    </Button>
                                </template>
                            </EmptyState>
                            <table v-else class="w-full min-w-[650px] text-left">
                                <thead class="h-[48px] border-b border-[#e6e4ee] text-[12px] font-bold"><tr><th class="w-14 px-4"></th><th class="px-3">Field</th><th class="px-3">Key</th><th class="px-3">Type</th><th class="px-3">Content Type</th><th class="px-3">Required</th></tr></thead>
                                <tbody>
                                    <tr v-for="field in shownFields" :key="`${field.typeKey}-${field.id}`" class="h-[58px] border-b border-[#e9e7ef] last:border-0">
                                        <td class="px-4"><span class="flex size-9 items-center justify-center rounded-lg bg-[#f0e5ff] text-violet-700"><FileText class="size-5" /></span></td>
                                        <td class="px-3">
                                            <Link :href="adminUrl(`/content-types/${field.typeKey}/fields`)" class="text-sm font-bold hover:text-violet-700">{{ field.label }}</Link>
                                        </td>
                                        <td class="px-3"><span class="rounded-lg bg-[#f0eef8] px-3 py-1.5 text-xs">{{ field.key }}</span></td>
                                        <td class="px-3 text-xs capitalize">{{ field.data_type.replace('_', ' ') }}</td>
                                        <td class="px-3 text-xs">{{ field.typeName }}</td>
                                        <td class="px-3 text-xs">{{ field.required ? 'Yes' : 'No' }}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <div v-else class="overflow-x-auto rounded-[13px] border border-[#dfddeb]/80 bg-white/80">
                            <EmptyState v-if="shownGroups.length === 0" title="No field groups yet" description="Field groups are derived from the group labels on your custom fields." class="border-0 bg-transparent">
                                <template #icon><span class="flex size-14 items-center justify-center rounded-[15px] bg-[#f0e7ff] text-violet-700"><Settings2 class="size-7" /></span></template>
                            </EmptyState>
                            <table v-else class="w-full min-w-[650px] text-left">
                                <thead class="h-[48px] border-b border-[#e6e4ee] text-[12px] font-bold"><tr><th class="px-5">Name</th><th class="px-3">Slug</th><th class="px-3">Fields</th><th class="px-3">Assigned to</th><th class="px-4">Actions</th></tr></thead>
                                <tbody>
                                    <tr v-for="group in shownGroups" :key="group.slug" class="h-[62px] border-b border-[#e9e7ef] last:border-0">
                                        <td class="px-5 text-sm font-bold">{{ group.name }}</td>
                                        <td class="px-3"><span class="rounded-lg bg-[#f0eef8] px-3 py-1.5 text-xs">{{ group.slug }}</span></td>
                                        <td class="px-3 text-sm">{{ group.fields }}</td>
                                        <td class="px-3 text-xs">{{ group.assigned }}</td>
                                        <td class="px-4">
                                            <Link :href="adminUrl(`/content-types/${firstFieldsTypeKey}/fields`)" class="inline-flex text-violet-700 hover:text-violet-900" :aria-label="`Manage fields for ${group.name}`">
                                                <Pencil class="size-4" />
                                            </Link>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <div class="mt-6 flex flex-wrap items-center gap-3">
                            <Select v-model="bulkAction" :options="bulkSelectOptions" placeholder="Bulk Actions" aria-label="Bulk actions" size="sm" class="min-w-[160px]" />
                            <Button variant="outline" class="h-10 rounded-[9px] border-[#b578f4] px-5 font-semibold text-[#6c16d3] shadow-none hover:bg-violet-50" :disabled="!bulkAction || (bulkAction !== 'export' && !selectedKeys.length) || acting" @click="requestBulk">Apply</Button>
                            <span class="ml-auto text-[12px] text-[#25243b]">Showing {{ shownCount ? 1 : 0 }}–{{ shownCount }} of {{ currentCount }} {{ activeTab === 'post-types' ? 'content types' : activeTab.replace('-', ' ') }}</span>
                        </div>
                    </section>

                    <aside class="space-y-3 xl:mt-4">
                        <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                            <div class="mb-3 flex items-center gap-3"><span class="flex size-11 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700"><Layers3 class="size-6" /></span><h2 class="text-[17px] font-extrabold tracking-tight text-[#151527]">About Content Types</h2></div>
                            <p class="text-[13px] leading-[1.52] text-[#25243b]">Content types let you go beyond the default Posts and Pages. Create custom content structures for your specific website needs, such as portfolios, team members, testimonials, products, and more.</p>
                        </section>
                        <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                            <div class="mb-2 flex items-center gap-3"><span class="flex size-10 items-center justify-center rounded-[10px] bg-[#f0e5ff] text-violet-700"><Zap class="size-5" /></span><h2 class="text-[17px] font-extrabold tracking-tight text-[#151527]">Quick Actions</h2></div>
                            <div class="space-y-1">
                                <button v-if="canManageContentTypes" class="flex h-[44px] w-full items-center gap-3 rounded-[10px] border border-[#e6e3ef] bg-white px-3 text-left text-[13px] font-semibold hover:bg-[#fbf8ff]" @click="openCreate"><span class="flex size-8 items-center justify-center rounded-lg bg-[#f2eaff] text-violet-700"><SquarePen class="size-[17px]" /></span>Add Custom Post Type<ChevronRight class="ml-auto size-4" /></button>
                                <Link :href="adminUrl('/taxonomies')" class="flex h-[44px] items-center gap-3 rounded-[10px] border border-[#e6e3ef] bg-white px-3 text-[13px] font-semibold hover:bg-[#fbf8ff]"><span class="flex size-8 items-center justify-center rounded-lg bg-[#f2eaff] text-violet-700"><Shapes class="size-[17px]" /></span>Manage Taxonomies<ChevronRight class="ml-auto size-4" /></Link>
                                <Link :href="adminUrl(`/content-types/${firstFieldsTypeKey}/fields`)" class="flex h-[44px] items-center gap-3 rounded-[10px] border border-[#e6e3ef] bg-white px-3 text-[13px] font-semibold hover:bg-[#fbf8ff]"><span class="flex size-8 items-center justify-center rounded-lg bg-[#f2eaff] text-violet-700"><SquarePlus class="size-[17px]" /></span>Create Custom Field<ChevronRight class="ml-auto size-4" /></Link>
                                <button class="flex h-[44px] w-full items-center gap-3 rounded-[10px] border border-[#e6e3ef] bg-white px-3 text-left text-[13px] font-semibold hover:bg-[#fbf8ff]" @click="activeTab = 'field-groups'"><span class="flex size-8 items-center justify-center rounded-lg bg-[#f2eaff] text-violet-700"><Settings2 class="size-[17px]" /></span>Manage Field Groups<ChevronRight class="ml-auto size-4" /></button>
                            </div>
                        </section>
                        <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white/80 p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                            <div class="rounded-[10px] bg-[#f3eaff] p-3.5"><div class="mb-2 flex items-center gap-3"><Lightbulb class="size-6 text-violet-700" /><h2 class="text-[17px] font-extrabold text-[#151527]">Tip</h2></div><p class="text-[13px] leading-[1.5] text-[#25243b]">Use custom fields and taxonomies together with content types to build rich, structured content that works seamlessly with the Page Builder and Theme Builder.</p></div>
                        </section>
                    </aside>
                </div>
            </template>
        </div>
            </main>
        </div>

        <div v-if="showCreate" class="fixed inset-0 z-50 flex items-center justify-center bg-[#17122a]/35 p-4" @click.self="showCreate = false">
            <div class="w-full max-w-[560px] rounded-2xl border border-[#e2dfed] bg-white p-6 shadow-xl">
                <div class="mb-5 flex items-start justify-between"><div><h2 class="text-xl font-bold">New content type</h2><p class="mt-1 text-sm text-muted-foreground">Define the structure and labels for this content type.</p></div><button class="rounded-md p-1 text-slate-500 hover:bg-violet-50" aria-label="Close" @click="showCreate = false">×</button></div>
                <div class="grid gap-4 md:grid-cols-2">
                    <div class="grid gap-2"><Label for="ct-name">Name</Label><Input id="ct-name" :model-value="form.name" @update:model-value="onNameInput" /><InputError :message="fieldErrors.name" /></div>
                    <div class="grid gap-2"><Label for="ct-key">Key</Label><Input id="ct-key" v-model="form.key" @update:model-value="keyManual = true" /><InputError :message="fieldErrors.key" /></div>
                    <div class="grid gap-2"><Label for="ct-singular">Singular label</Label><Input id="ct-singular" v-model="form.singular_label" /></div>
                    <div class="grid gap-2"><Label for="ct-plural">Plural label</Label><Input id="ct-plural" v-model="form.plural_label" /></div>
                </div>
                <div class="mt-4 grid gap-2"><Label for="ct-desc">Description</Label><Textarea id="ct-desc" v-model="form.description" :rows="2" /></div>
                <label class="mt-4 flex items-center gap-2"><Checkbox id="ct-enabled" :checked="form.is_enabled" @update:checked="form.is_enabled = $event === true" /><span class="text-sm">Enabled</span></label>
                <div class="mt-6 flex justify-end gap-2"><Button type="button" variant="outline" @click="showCreate = false">Cancel</Button><Button type="button" :disabled="saving" @click="save">{{ saving ? 'Creating…' : 'Create Content Type' }}</Button></div>
            </div>
        </div>

        <ConfirmDialog
            v-model:open="confirmOpen"
            :title="confirmTitle"
            :description="confirmDescription"
            :confirm-label="confirmLabel"
            :variant="confirmKind === 'delete' || confirmKind === 'bulk-disable' ? 'destructive' : 'default'"
            :loading="acting"
            @confirm="runConfirmedAction"
        />
    </AppLayout>
</template>
