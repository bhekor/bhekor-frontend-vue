<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { listMarketplaceCategories, listMarketplacePackages } from '@/lib/marketplace-api';
import { notifyApiError } from '@/shared/notifications';
import type { MarketplaceCategory, MarketplacePackage } from '@/types/marketplace';
import { Head, Link, usePage } from '@inertiajs/vue3';
import { Boxes, Layers3, LayoutGrid, Monitor, Puzzle, Store, Upload } from 'lucide-vue-next';
import { onMounted, ref, watch } from 'vue';

const { canViewMarketplace, canManageMarketplace } = useCmsPermissions();
const items = ref<MarketplacePackage[]>([]);
const categories = ref<MarketplaceCategory[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref('');
const search = ref('');
const typeFilter = ref('');
const categoryFilter = ref('');
const featuredOnly = ref(false);
const categoryNav = [
    { key: '', name: 'Explore', icon: Store },
    { key: 'theme', name: 'Themes', icon: Layers3 },
    { key: 'starter_site', name: 'Starter Websites', icon: Monitor },
    { key: 'template', name: 'Templates', icon: LayoutGrid },
    { key: 'widget', name: 'Widgets', icon: Boxes },
    { key: 'extension', name: 'Plugins', icon: Puzzle },
    { key: 'component', name: 'Components', icon: Boxes },
];
const page = ref(1),
    pages = ref(1),
    total = ref(0);
const initialType = new URLSearchParams(usePage().url.split('?')[1]).get('type');
typeFilter.value = categoryNav.find((tab) => tab.key === initialType)?.key ?? '';
function selectCategory(type: string) {
    typeFilter.value = type;
}
let request = 0;
async function load() {
    if (!canViewMarketplace.value || forbidden.value) return;
    const current = ++request;
    loading.value = true;
    error.value = '';
    try {
        const result = await listMarketplacePackages({
            page: page.value,
            perPage: 24,
            q: search.value.trim() || undefined,
            type: typeFilter.value || undefined,
            category: categoryFilter.value || undefined,
            featured: featuredOnly.value || undefined,
        });
        if (current !== request) return;
        items.value = result.items;
        pages.value = result.meta.total_pages;
        total.value = result.meta.total;
    } catch (err) {
        if (current !== request) return;
        if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
        else error.value = err instanceof ApiClientError ? err.message : 'Unable to load marketplace.';
    } finally {
        if (current === request) loading.value = false;
    }
}
function navigate(n: number) {
    page.value = n;
    void load();
}
watch([typeFilter, search, categoryFilter, featuredOnly], () => navigate(1));
onMounted(() => {
    if (!canViewMarketplace.value) {
        forbidden.value = true;
        return;
    }
    void load();
    listMarketplaceCategories()
        .then((result) => (categories.value = result))
        .catch((err) => notifyApiError(err, { fallback: 'Unable to load categories.' }));
});
</script>
<template>
    <Head title="Marketplace" />
    <AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto max-w-[1700px] space-y-4 px-5 pb-7 pt-5 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                            ><Store class="size-[22px]"
                        /></span>
                        <div>
                            <h1 class="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">Marketplace</h1>
                            <p class="mt-1 text-[14px] text-[#25243e]">
                                Discover, install, and manage themes, starter websites, templates, widgets, and plugins for Branble CMS.
                            </p>
                        </div>
                    </div>
                    <div class="flex items-center gap-3">
                        <Button
                            v-if="canManageMarketplace"
                            as-child
                            class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold text-white shadow-none hover:from-[#9748f5] hover:to-[#7125e4]"
                            ><Link :href="adminUrl('/marketplace/manage/create')"><Upload class="size-4" />Submit Item</Link></Button
                        >
                    </div>
                </section>
                <input
                    v-model="search"
                    type="search"
                    aria-label="Search Marketplace"
                    placeholder="Search Marketplace..."
                    class="h-10 w-full max-w-xl rounded-[10px] border border-[#d9d5e7] bg-white px-4 text-sm"
                />
                <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                    {{ error }} <button class="underline" @click="load">Retry</button>
                </p>
                <p v-if="forbidden" class="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                    You do not have permission to view the marketplace.
                </p>
                <div v-else-if="!error" class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                    <div class="min-w-0 space-y-4">
                        <nav
                            class="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec]/80 bg-white/90 p-1"
                        >
                            <button
                                v-for="tab in categoryNav"
                                :key="tab.key"
                                class="flex h-[42px] shrink-0 items-center gap-2.5 rounded-[10px] px-4 text-[13px] font-semibold"
                                :class="
                                    typeFilter === tab.key
                                        ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white'
                                        : 'text-[#17172b] hover:bg-violet-50'
                                "
                                @click="selectCategory(tab.key)"
                            >
                                <component :is="tab.icon" class="size-[19px]" />{{ tab.name }}
                            </button>
                        </nav>
                        <div v-if="loading" class="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                            <div v-for="n in 4" :key="n" class="h-[305px] animate-pulse rounded-[13px] bg-white" />
                        </div>
                        <div v-else-if="items.length" class="grid gap-2.5 sm:grid-cols-2 2xl:grid-cols-4">
                            <article
                                v-for="item in items"
                                :key="item.id"
                                class="overflow-hidden rounded-[13px] border border-[#e5e2ed] bg-white p-2.5 shadow-[0_2px_5px_rgba(42,33,72,.035)]"
                            >
                                <Link :href="adminUrl(`/marketplace/packages/${item.id}`)" class="block space-y-2 p-3">
                                    <img
                                        v-if="item.thumbnail_path"
                                        :src="item.thumbnail_path"
                                        alt=""
                                        class="aspect-video w-full rounded-lg object-cover"
                                    />
                                    <h3 class="font-bold">{{ item.name }}</h3>
                                    <p v-if="item.vendor">{{ item.vendor }}</p>
                                    <p class="text-sm text-slate-600">{{ item.description }}</p>
                                    <span class="text-sm text-violet-700">View details</span></Link
                                >
                            </article>
                        </div>
                        <p v-else class="rounded-xl bg-white p-6">No packages found. Try another category or search term.</p>
                        <footer v-if="!loading && total" class="flex items-center gap-3">
                            {{ total }} packages
                            <Button variant="outline" :disabled="page <= 1" @click="navigate(page - 1)">Previous</Button>
                            {{ page }} / {{ pages }} <Button variant="outline" :disabled="page >= pages" @click="navigate(page + 1)">Next</Button>
                        </footer>
                    </div>
                    <aside class="space-y-4 rounded-xl border bg-white p-5">
                        <h2 class="font-bold">Filters</h2>
                        <select v-model="categoryFilter" aria-label="Category" class="w-full rounded-lg border p-2">
                            <option value="">All categories</option>
                            <option v-for="cat in categories" :key="cat.id" :value="cat.key">{{ cat.name }}</option>
                        </select>
                        <label class="flex items-center gap-2"><input v-model="featuredOnly" type="checkbox" />Featured only</label>
                        <Button
                            variant="outline"
                            @click="
                                search = '';
                                typeFilter = '';
                                categoryFilter = '';
                                featuredOnly = false;
                            "
                            >Reset filters</Button
                        >
                    </aside>
                </div>
            </main>
        </div>
    </AppLayout>
</template>
