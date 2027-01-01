<script setup lang="ts">
import { Checkbox } from '@/components/ui/checkbox';
import { listContents, listContentTypes } from '@/lib/content-api';
import { listTerms } from '@/lib/taxonomy-api';
import type { ContentItem, ContentType } from '@/types/content';
import type { CreateMenuItemPayload } from '@/types/navigation';
import type { TermItem } from '@/types/taxonomy';
import { ChevronRight, ChevronUp, FileText, Layers, Link2, Plus, Search, Tag } from 'lucide-vue-next';
import { computed, onMounted, ref, watch, type Component } from 'vue';

type AccordionKey = 'pages' | 'posts' | 'custom' | 'categories' | 'tags' | 'content_types';
type SubTab = 'recent' | 'all' | 'search';

interface SelectableEntry {
    id: string;
    label: string;
    subtitle?: string;
}

const props = defineProps<{
    disabled?: boolean;
    adding?: boolean;
    defaultNewTab?: boolean;
}>();

const emit = defineEmits<{
    add: [items: CreateMenuItemPayload[]];
}>();

const openSection = ref<AccordionKey | null>('pages');
const subTab = ref<Record<'pages' | 'posts' | 'categories' | 'tags', SubTab>>({
    pages: 'recent',
    posts: 'recent',
    categories: 'recent',
    tags: 'recent',
});
const searchQuery = ref<Record<'pages' | 'posts' | 'categories' | 'tags' | 'content_types', string>>({
    pages: '',
    posts: '',
    categories: '',
    tags: '',
    content_types: '',
});

const selectedIds = ref<Record<'pages' | 'posts' | 'categories' | 'tags' | 'content_types', string[]>>({
    pages: [],
    posts: [],
    categories: [],
    tags: [],
    content_types: [],
});

const pages = ref<ContentItem[]>([]);
const posts = ref<ContentItem[]>([]);
const categories = ref<TermItem[]>([]);
const tags = ref<TermItem[]>([]);
const contentTypes = ref<ContentType[]>([]);
const selectedContentType = ref('');
const customTypeItems = ref<ContentItem[]>([]);

const loadingSection = ref<Record<string, boolean>>({});
const loadedSection = ref<Record<string, boolean>>({});

const customLink = ref({
    url: 'https://',
    label: '',
    newTab: false,
});

const sections: Array<{ key: AccordionKey; label: string; icon: Component }> = [
    { key: 'pages', label: 'Pages', icon: FileText },
    { key: 'posts', label: 'Posts', icon: FileText },
    { key: 'custom', label: 'Custom Links', icon: Link2 },
    { key: 'categories', label: 'Categories', icon: Tag },
    { key: 'tags', label: 'Tags', icon: Tag },
    { key: 'content_types', label: 'Content Types', icon: Layers },
];

function toggleSection(key: AccordionKey) {
    openSection.value = openSection.value === key ? null : key;
}

async function fetchPages() {
    if (loadedSection.value.pages) return;
    loadingSection.value.pages = true;
    try {
        const res = await listContents({ content_type: 'page', per_page: 50, sort: '-updated_at' });
        pages.value = res.items;
        loadedSection.value.pages = true;
    } catch {
        pages.value = [];
    } finally {
        loadingSection.value.pages = false;
    }
}

async function fetchPosts() {
    if (loadedSection.value.posts) return;
    loadingSection.value.posts = true;
    try {
        const res = await listContents({ content_type: 'post', per_page: 50, sort: '-updated_at' });
        posts.value = res.items;
        loadedSection.value.posts = true;
    } catch {
        posts.value = [];
    } finally {
        loadingSection.value.posts = false;
    }
}

async function fetchTermsFor(taxonomyKey: 'category' | 'tag', sectionKey: 'categories' | 'tags') {
    if (loadedSection.value[sectionKey]) return;
    loadingSection.value[sectionKey] = true;
    try {
        const res = await listTerms(taxonomyKey, { per_page: 50, sort: 'name' });
        if (taxonomyKey === 'category') {
            categories.value = res.items;
        } else {
            tags.value = res.items;
        }
        loadedSection.value[sectionKey] = true;
    } catch {
        if (taxonomyKey === 'category') categories.value = [];
        else tags.value = [];
    } finally {
        loadingSection.value[sectionKey] = false;
    }
}

async function fetchContentTypesAndItems() {
    if (!loadedSection.value.content_types) {
        loadingSection.value.content_types = true;
        try {
            const types = await listContentTypes();
            contentTypes.value = types.filter((item) => item.is_enabled);
            if (!selectedContentType.value) {
                const custom = contentTypes.value.find((item) => item.key !== 'page' && item.key !== 'post');
                selectedContentType.value = custom?.key ?? contentTypes.value[0]?.key ?? '';
            }
            loadedSection.value.content_types = true;
        } catch {
            contentTypes.value = [];
        } finally {
            loadingSection.value.content_types = false;
        }
    }

    if (selectedContentType.value) {
        await fetchCustomTypeItems(selectedContentType.value);
    }
}

async function fetchCustomTypeItems(typeKey: string) {
    if (!typeKey) {
        customTypeItems.value = [];
        return;
    }
    loadingSection.value.content_type_items = true;
    try {
        const res = await listContents({ content_type: typeKey, per_page: 50, sort: '-updated_at' });
        customTypeItems.value = res.items;
    } catch {
        customTypeItems.value = [];
    } finally {
        loadingSection.value.content_type_items = false;
    }
}

watch(openSection, (section) => {
    if (section === 'pages') void fetchPages();
    else if (section === 'posts') void fetchPosts();
    else if (section === 'categories') void fetchTermsFor('category', 'categories');
    else if (section === 'tags') void fetchTermsFor('tag', 'tags');
    else if (section === 'content_types') void fetchContentTypesAndItems();
});

watch(selectedContentType, (typeKey) => {
    selectedIds.value.content_types = [];
    if (openSection.value === 'content_types' && typeKey) {
        void fetchCustomTypeItems(typeKey);
    }
});

onMounted(() => {
    void fetchPages();
});

function entriesFor(section: 'pages' | 'posts' | 'categories' | 'tags'): SelectableEntry[] {
    let raw: SelectableEntry[] = [];
    if (section === 'pages') {
        raw = pages.value.map((p) => ({ id: p.id, label: p.title, subtitle: p.slug }));
    } else if (section === 'posts') {
        raw = posts.value.map((p) => ({ id: p.id, label: p.title, subtitle: p.slug }));
    } else if (section === 'categories') {
        raw = categories.value.map((t) => ({ id: t.id, label: t.name, subtitle: t.slug }));
    } else {
        raw = tags.value.map((t) => ({ id: t.id, label: t.name, subtitle: t.slug }));
    }

    const activeTab = subTab.value[section];
    if (activeTab === 'recent') {
        return raw.slice(0, 6);
    }
    if (activeTab === 'search') {
        const q = searchQuery.value[section].trim().toLowerCase();
        if (!q) return raw;
        return raw.filter((item) => item.label.toLowerCase().includes(q) || (item.subtitle ?? '').toLowerCase().includes(q));
    }
    return [...raw].sort((a, b) => a.label.localeCompare(b.label));
}

const filteredCustomTypeEntries = computed<SelectableEntry[]>(() => {
    const q = searchQuery.value.content_types.trim().toLowerCase();
    const raw = customTypeItems.value.map((item) => ({ id: item.id, label: item.title, subtitle: item.slug }));
    if (!q) return raw;
    return raw.filter((item) => item.label.toLowerCase().includes(q) || (item.subtitle ?? '').toLowerCase().includes(q));
});

function isChecked(section: keyof typeof selectedIds.value, id: string): boolean {
    return selectedIds.value[section].includes(id);
}

function toggleChecked(section: keyof typeof selectedIds.value, id: string, checked: boolean | 'indeterminate') {
    const list = selectedIds.value[section];
    if (checked === true) {
        if (!list.includes(id)) {
            selectedIds.value[section] = [...list, id];
        }
    } else {
        selectedIds.value[section] = list.filter((item) => item !== id);
    }
}

function addFromCollection(section: 'pages' | 'posts' | 'categories' | 'tags' | 'content_types') {
    const ids = selectedIds.value[section];
    if (!ids.length || props.disabled || props.adding) return;

    const target = props.defaultNewTab ? '_blank' : '_self';
    let payloads: CreateMenuItemPayload[] = [];

    if (section === 'pages' || section === 'posts' || section === 'content_types') {
        const source = section === 'pages' ? pages.value : section === 'posts' ? posts.value : customTypeItems.value;
        const byId = new Map(source.map((item) => [item.id, item]));
        payloads = ids
            .map((id) => byId.get(id))
            .filter((item): item is ContentItem => Boolean(item))
            .map((item) => ({
                label: item.title,
                type: 'content' as const,
                content_id: item.id,
                target,
                is_enabled: true,
            }));
    } else {
        const source = section === 'categories' ? categories.value : tags.value;
        const byId = new Map(source.map((item) => [item.id, item]));
        payloads = ids
            .map((id) => byId.get(id))
            .filter((item): item is TermItem => Boolean(item))
            .map((item) => ({
                label: item.name,
                type: 'taxonomy' as const,
                term_id: item.id,
                target,
                is_enabled: true,
            }));
    }

    if (payloads.length) {
        emit('add', payloads);
        selectedIds.value[section] = [];
    }
}

const canAddCustomLink = computed(() => {
    const url = customLink.value.url.trim();
    const label = customLink.value.label.trim();
    return Boolean(label && url && url !== 'https://' && url !== 'http://');
});

function addCustomLink() {
    if (!canAddCustomLink.value || props.disabled || props.adding) return;
    const rawUrl = customLink.value.url.trim();
    const isExternal = /^https?:\/\//i.test(rawUrl);
    emit('add', [
        {
            label: customLink.value.label.trim(),
            type: isExternal ? 'external' : 'custom',
            url: rawUrl,
            target: customLink.value.newTab || props.defaultNewTab ? '_blank' : '_self',
            is_enabled: true,
        },
    ]);
    customLink.value = { url: 'https://', label: '', newTab: false };
}

function isTabSection(key: AccordionKey): key is 'pages' | 'posts' | 'categories' | 'tags' {
    return key === 'pages' || key === 'posts' || key === 'categories' || key === 'tags';
}
</script>

<template>
    <section class="rounded-[14px] border border-[#e4e1ed] bg-white p-4 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
        <h2 class="mb-3.5 text-[15px] font-bold tracking-[-0.015em] text-[#141326]">Add Menu Items</h2>

        <div class="space-y-2.5">
            <div v-for="section in sections" :key="section.key" class="overflow-hidden rounded-[10px] border border-[#e3e0ee] bg-white">
                <button
                    type="button"
                    class="flex h-[42px] w-full items-center gap-2.5 px-3.5 text-left text-[13.5px] font-bold text-[#171628] transition-colors hover:bg-[#faf8fe]"
                    :aria-expanded="openSection === section.key"
                    @click="toggleSection(section.key)"
                >
                    <component :is="section.icon" class="size-[17px] shrink-0 text-[#322f47] stroke-[1.8]" />
                    <span class="flex-1 truncate">{{ section.label }}</span>
                    <ChevronUp v-if="openSection === section.key" class="size-4 shrink-0 text-[#4a4761]" />
                    <ChevronRight v-else class="size-4 shrink-0 text-[#4a4761]" />
                </button>

                <div v-if="openSection === section.key" class="border-t border-[#eeecf5] px-3.5 pb-3.5 pt-3">
                    <!-- Pages / Posts / Categories / Tags -->
                    <template v-if="isTabSection(section.key)">
                        <div class="mb-3 flex items-center gap-1">
                            <button
                                v-for="tab in (
                                    [
                                        { key: 'recent', label: 'Most Recent' },
                                        { key: 'all', label: 'View All' },
                                        { key: 'search', label: 'Search' },
                                    ] as const
                                )"
                                :key="tab.key"
                                type="button"
                                class="rounded-[7px] px-2.5 py-1 text-[12px] transition-colors"
                                :class="
                                    subTab[section.key] === tab.key
                                        ? 'bg-[#efe7ff] font-semibold text-[#6d28d9]'
                                        : 'font-medium text-[#2c2a40] hover:bg-[#f7f5fc]'
                                "
                                @click="subTab[section.key] = tab.key"
                            >
                                {{ tab.label }}
                            </button>
                        </div>

                        <div v-if="subTab[section.key] === 'search'" class="relative mb-2.5">
                            <Search class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#6e6a85]" />
                            <input
                                v-model="searchQuery[section.key]"
                                type="search"
                                :placeholder="`Search ${section.label.toLowerCase()}...`"
                                class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white pl-8 pr-3 text-[12.5px] text-[#171628] outline-none placeholder:text-[#7c7892] focus:border-[#8b5cf6] focus:ring-2 focus:ring-violet-100"
                            />
                        </div>

                        <div v-if="loadingSection[section.key]" class="py-4 text-center text-xs text-[#6e6a85]">
                            Loading {{ section.label.toLowerCase() }}…
                        </div>
                        <div v-else-if="entriesFor(section.key).length === 0" class="py-4 text-center text-xs text-[#6e6a85]">
                            No {{ section.label.toLowerCase() }} found.
                        </div>
                        <ul v-else class="max-h-[210px] space-y-2 overflow-y-auto pr-1">
                            <li v-for="entry in entriesFor(section.key)" :key="entry.id">
                                <label class="flex cursor-pointer items-center gap-2.5 rounded-md py-0.5 text-[13px] font-medium text-[#1e1c30] hover:text-[#6d28d9]">
                                    <Checkbox
                                        size="sm"
                                        :checked="isChecked(section.key, entry.id)"
                                        :disabled="disabled || adding"
                                        @update:checked="toggleChecked(section.key, entry.id, $event)"
                                    />
                                    <span class="truncate">{{ entry.label }}</span>
                                </label>
                            </li>
                        </ul>

                        <div class="mt-3.5 flex justify-end">
                            <button
                                type="button"
                                class="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#c7b4f3] bg-white px-3 text-[12px] font-semibold text-[#3f1c82] transition-colors hover:border-[#8b5cf6] hover:bg-[#f7f3ff] disabled:cursor-not-allowed disabled:opacity-45"
                                :disabled="disabled || adding || selectedIds[section.key].length === 0"
                                @click="addFromCollection(section.key)"
                            >
                                <Plus class="size-3.5" />
                                Add to Menu
                            </button>
                        </div>
                    </template>

                    <!-- Custom Links -->
                    <template v-else-if="section.key === 'custom'">
                        <form class="space-y-2.5" @submit.prevent="addCustomLink">
                            <div class="space-y-1">
                                <label class="block text-[12px] font-semibold text-[#2a2740]">URL</label>
                                <input
                                    v-model="customLink.url"
                                    type="text"
                                    placeholder="https://example.com or /about"
                                    :disabled="disabled || adding"
                                    class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[12.5px] text-[#171628] outline-none placeholder:text-[#7c7892] focus:border-[#8b5cf6] focus:ring-2 focus:ring-violet-100"
                                />
                            </div>
                            <div class="space-y-1">
                                <label class="block text-[12px] font-semibold text-[#2a2740]">Link Text</label>
                                <input
                                    v-model="customLink.label"
                                    type="text"
                                    placeholder="Navigation label"
                                    :disabled="disabled || adding"
                                    class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[12.5px] text-[#171628] outline-none placeholder:text-[#7c7892] focus:border-[#8b5cf6] focus:ring-2 focus:ring-violet-100"
                                />
                            </div>
                            <label class="flex cursor-pointer items-center gap-2 pt-0.5 text-[12px] font-medium text-[#2c2a40]">
                                <Checkbox
                                    size="sm"
                                    :checked="customLink.newTab"
                                    :disabled="disabled || adding"
                                    @update:checked="customLink.newTab = $event === true"
                                />
                                Open link in a new tab
                            </label>
                            <div class="flex justify-end pt-1">
                                <button
                                    type="submit"
                                    class="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#c7b4f3] bg-white px-3 text-[12px] font-semibold text-[#3f1c82] transition-colors hover:border-[#8b5cf6] hover:bg-[#f7f3ff] disabled:cursor-not-allowed disabled:opacity-45"
                                    :disabled="disabled || adding || !canAddCustomLink"
                                >
                                    <Plus class="size-3.5" />
                                    Add to Menu
                                </button>
                            </div>
                        </form>
                    </template>

                    <!-- Content Types -->
                    <template v-else>
                        <div class="space-y-2.5">
                            <div class="space-y-1">
                                <label class="block text-[12px] font-semibold text-[#2a2740]">Content Type</label>
                                <select
                                    v-model="selectedContentType"
                                    :disabled="disabled || loadingSection.content_types"
                                    class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-2.5 text-[12.5px] font-medium text-[#171628] outline-none focus:border-[#8b5cf6]"
                                >
                                    <option v-for="type in contentTypes" :key="type.key" :value="type.key">
                                        {{ type.plural_label || type.name }}
                                    </option>
                                </select>
                            </div>

                            <div class="relative">
                                <Search class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#6e6a85]" />
                                <input
                                    v-model="searchQuery.content_types"
                                    type="search"
                                    placeholder="Filter items..."
                                    class="h-[34px] w-full rounded-[8px] border border-[#dcd8e8] bg-white pl-8 pr-3 text-[12.5px] text-[#171628] outline-none placeholder:text-[#7c7892] focus:border-[#8b5cf6]"
                                />
                            </div>

                            <div v-if="loadingSection.content_type_items" class="py-3 text-center text-xs text-[#6e6a85]">
                                Loading items…
                            </div>
                            <div v-else-if="filteredCustomTypeEntries.length === 0" class="py-3 text-center text-xs text-[#6e6a85]">
                                No items available for this type.
                            </div>
                            <ul v-else class="max-h-[180px] space-y-2 overflow-y-auto pr-1">
                                <li v-for="entry in filteredCustomTypeEntries" :key="entry.id">
                                    <label class="flex cursor-pointer items-center gap-2.5 rounded-md py-0.5 text-[13px] font-medium text-[#1e1c30] hover:text-[#6d28d9]">
                                        <Checkbox
                                            size="sm"
                                            :checked="isChecked('content_types', entry.id)"
                                            :disabled="disabled || adding"
                                            @update:checked="toggleChecked('content_types', entry.id, $event)"
                                        />
                                        <span class="truncate">{{ entry.label }}</span>
                                    </label>
                                </li>
                            </ul>

                            <div class="flex justify-end pt-1">
                                <button
                                    type="button"
                                    class="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#c7b4f3] bg-white px-3 text-[12px] font-semibold text-[#3f1c82] transition-colors hover:border-[#8b5cf6] hover:bg-[#f7f3ff] disabled:cursor-not-allowed disabled:opacity-45"
                                    :disabled="disabled || adding || selectedIds.content_types.length === 0"
                                    @click="addFromCollection('content_types')"
                                >
                                    <Plus class="size-3.5" />
                                    Add to Menu
                                </button>
                            </div>
                        </div>
                    </template>
                </div>
            </div>
        </div>
    </section>
</template>
