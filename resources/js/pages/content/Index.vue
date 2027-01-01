<script setup lang="ts">
import ContentStatusLabel from '@/components/content/ContentStatusLabel.vue';
import PagesManagement from '@/components/content/PagesManagement.vue';
import PostsManagement from '@/components/content/PostsManagement.vue';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { deleteContent, listContents, listContentTypes, publishContent, submitContentForReview } from '@/lib/content-api';
import { formatDateTime } from '@/lib/datetime';
import { notifyApiError, toast } from '@/shared/notifications';
import type { SharedData } from '@/types';
import type { ContentItem, ContentStatus, ContentType, PaginationMeta } from '@/types/content';
import { Head, Link, usePage } from '@inertiajs/vue3';
import { ChevronLeft, ChevronRight, Ellipsis, FileText, Layers, Newspaper, Plus, Search, Trash2, UserRound } from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';

const pageState = usePage<SharedData>();
const { canViewContent, canCreateContent, canUpdateContent, canDeleteContent, canPublishContent, canSubmitContentForReview } = useCmsPermissions();

const types = ref<ContentType[]>([]);
const items = ref<ContentItem[]>([]);
const meta = ref<PaginationMeta & { status_counts?: Record<string, number> }>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
});
const statusCounts = ref<Record<string, number>>({});

const loading = ref(true);
const actingId = ref<string | null>(null);
const error = ref<string | null>(null);
const forbidden = ref(false);

const q = ref('');
const status = ref<ContentStatus | ''>('');
const contentType = ref('');
const sort = ref('-updated_at');
const page = ref(1);
const authUser = computed(() => pageState.props.auth?.user);

const pageTitle = computed(() => {
    if (!contentType.value) {
        return 'All Content';
    }
    return types.value.find((type) => type.key === contentType.value)?.name ?? contentType.value;
});
const isPostsPage = computed(() => contentType.value === 'post');
const isPagesPage = computed(() => contentType.value === 'page');

const pageDescription = computed(() => {
    if (!contentType.value) {
        return 'Browse and manage posts, pages, and other registered content types.';
    }
    return `Manage ${pageTitle.value.toLowerCase()} content.`;
});

function readQueryFromUrl() {
    const params = new URLSearchParams(window.location.search);
    contentType.value = params.get('type') ?? '';
    status.value = filters.find(([key]) => key === params.get('status'))?.[0] ?? '';
    q.value = params.get('q') ?? '';
    sort.value = params.get('sort') ?? '-updated_at';
    page.value = Number(params.get('page') || 1) || 1;
}

function syncUrl() {
    const params = new URLSearchParams();
    if (contentType.value) {
        params.set('type', contentType.value);
    }
    if (status.value) {
        params.set('status', status.value);
    }
    if (q.value) {
        params.set('q', q.value);
    }
    if (sort.value && sort.value !== '-updated_at') {
        params.set('sort', sort.value);
    }
    if (page.value > 1) {
        params.set('page', String(page.value));
    }
    const query = params.toString();
    const next = query ? adminUrl(`/content?${query}`) : adminUrl('/content');
    window.history.replaceState(window.history.state, '', next);
}

async function loadTypes() {
    try {
        types.value = await listContentTypes();
    } catch {
        // Listing can still work without type labels.
    }
}

let requestId = 0;
async function loadContents() {
    if (!canViewContent.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }

    const current = ++requestId;
    loading.value = true;
    syncUrl();
    error.value = null;
    forbidden.value = false;

    try {
        const result = await listContents({
            page: page.value,
            per_page: 20,
            content_type: contentType.value || undefined,
            status: status.value || undefined,
            author: authorFilter.value || undefined,
            q: q.value || undefined,
            sort: sort.value || undefined,
            include_counts: 1,
        });
        if (current !== requestId) return;
        items.value = result.items;
        meta.value = result.meta;
        statusCounts.value = (result.meta as { status_counts?: Record<string, number> }).status_counts ?? {};
    } catch (err) {
        if (current !== requestId) return;
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load content.';
        }
        items.value = [];
    } finally {
        if (current === requestId) loading.value = false;
    }
}

function applyFilters() {
    page.value = 1;
    void loadContents();
}

function typeLabel(key: string) {
    return types.value.find((type) => type.key === key)?.name ?? key;
}

async function onPublish(item: ContentItem) {
    if (!canPublishContent.value) {
        return;
    }
    if (!window.confirm(`Publish “${item.title}” immediately?`)) {
        return;
    }
    actingId.value = item.id;
    try {
        const updated = await publishContent(item.id);
        items.value = items.value.map((row) => (row.id === item.id ? { ...row, ...updated } : row));
        toast.success(`“${item.title}” published.`);
        await loadContents();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Publish failed.';
        notifyApiError(err, { fallback: 'Publish failed.', dedupeKey: 'content-publish' });
    } finally {
        actingId.value = null;
    }
}

async function onSubmitForReview(item: ContentItem) {
    if (!canSubmitContentForReview.value) {
        return;
    }
    actingId.value = item.id;
    try {
        const updated = await submitContentForReview(item.id);
        items.value = items.value.map((row) => (row.id === item.id ? { ...row, ...updated } : row));
        toast.success(`“${item.title}” submitted for review.`);
        await loadContents();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Submit for review failed.';
        notifyApiError(err, { fallback: 'Submit for review failed.', dedupeKey: 'content-review' });
    } finally {
        actingId.value = null;
    }
}

const authorFilter = ref('');
const filters = [
    ['', 'All'],
    ['published', 'Published'],
    ['draft', 'Drafts'],
    ['pending_review', 'Pending review'],
    ['scheduled', 'Scheduled'],
    ['archived', 'Archived'],
] as const;
const filtered = computed(() => Boolean(q.value || authorFilter.value || status.value || contentType.value));

function clearFilters() {
    q.value = authorFilter.value = status.value = contentType.value = '';
    applyFilters();
}

async function onDelete(item: ContentItem) {
    if (!canDeleteContent.value) {
        return;
    }
    if (!window.confirm(`Delete “${item.title}”? This soft-deletes the content.`)) {
        return;
    }
    actingId.value = item.id;
    try {
        await deleteContent(item.id);
        toast.success(`“${item.title}” moved to trash.`);
        await loadContents();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Delete failed.';
        notifyApiError(err, { fallback: 'Delete failed.', dedupeKey: 'content-delete-index' });
    } finally {
        actingId.value = null;
    }
}

function createHref() {
    return contentType.value ? adminUrl(`/content/create?type=${encodeURIComponent(contentType.value)}`) : adminUrl('/content/create');
}

onMounted(async () => {
    readQueryFromUrl();
    await loadTypes();
    if (!isPostsPage.value && !isPagesPage.value) await loadContents();
});

watch(
    () => pageState.url,
    () => {
        readQueryFromUrl();
        if (!isPostsPage.value && !isPagesPage.value) void loadContents();
    },
);
</script>

<template>
    <PagesManagement v-if="isPagesPage" />
    <PostsManagement v-else-if="isPostsPage" />
    <template v-else>
        <Head :title="pageTitle" />

        <AppLayout>
            <main class="content-library mx-auto w-full max-w-[1700px] space-y-5 px-4 py-6 md:px-7">
                <header class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700"
                            ><Layers class="size-6"
                        /></span>
                        <div>
                            <h1 class="text-[22px] font-bold tracking-tight">{{ pageTitle }}</h1>
                            <p class="text-sm text-muted-foreground">{{ pageDescription }}</p>
                        </div>
                    </div>
                    <Button v-if="canCreateContent" as-child class="rounded-lg bg-violet-600 text-white hover:bg-violet-700"
                        ><Link :href="createHref()"><Plus />Create content</Link></Button
                    >
                </header>
                <p v-if="forbidden" role="alert" class="rounded-xl border p-6 text-sm">You need content.view permission to view this list.</p>
                <section v-else class="overflow-hidden rounded-2xl border bg-card shadow-sm">
                    <div class="flex gap-5 overflow-x-auto border-b px-5" aria-label="Filter by status" role="group">
                        <button
                            v-for="[key, label] in filters"
                            :key="key"
                            class="flex shrink-0 items-center gap-2 border-b-2 py-4 text-sm font-medium transition-colors hover:text-violet-500"
                            :class="
                                status === key ? 'border-violet-600 text-violet-600 dark:text-violet-400' : 'border-transparent text-muted-foreground'
                            "
                            :aria-pressed="status === key"
                            @click="
                                status = key;
                                applyFilters();
                            "
                        >
                            {{ label }}
                            <span
                                v-if="!q && !authorFilter && statusCounts[key || 'all'] != null"
                                class="rounded-md px-1.5 text-xs tabular-nums leading-5"
                                :class="status === key ? 'bg-violet-500/10' : 'bg-muted'"
                                >{{ statusCounts[key || 'all'] }}</span
                            >
                        </button>
                    </div>
                    <form class="flex flex-wrap items-center gap-3 p-4" @submit.prevent="applyFilters">
                        <div class="relative min-w-0 flex-[1_1_240px]">
                            <Input
                                v-model="q"
                                type="search"
                                class="rounded-lg pl-10"
                                aria-label="Search by title or slug"
                                placeholder="Search by title or slug"
                                @search="!q && applyFilters()"
                            />
                            <button
                                class="absolute inset-y-0 left-0 grid w-10 place-items-center text-muted-foreground hover:text-violet-600"
                                aria-label="Search"
                            >
                                <Search class="size-4" />
                            </button>
                        </div>
                        <select
                            v-model="contentType"
                            aria-label="Content type"
                            class="h-9 max-w-full rounded-lg border bg-background px-3 text-sm"
                            @change="applyFilters"
                        >
                            <option value="">All types</option>
                            <option v-for="type in types" :key="type.key" :value="type.key">{{ type.name }}</option>
                        </select>
                        <select v-model="sort" aria-label="Sort by" class="h-9 rounded-lg border bg-background px-3 text-sm" @change="applyFilters">
                            <option value="-updated_at">Last updated</option>
                            <option value="-created_at">Newest created</option>
                            <option value="title">Title A–Z</option>
                            <option value="-title">Title Z–A</option>
                            <option value="-published_at">Published date</option>
                        </select>
                        <Button
                            v-if="authUser?.public_id"
                            type="button"
                            variant="outline"
                            :aria-pressed="!!authorFilter"
                            class="rounded-lg aria-pressed:border-violet-400 aria-pressed:bg-violet-500/10"
                            @click="
                                authorFilter = authorFilter ? '' : (authUser?.public_id ?? '');
                                applyFilters();
                            "
                            ><UserRound />My content</Button
                        >
                        <Button v-if="filtered" type="button" variant="ghost" @click="clearFilters">Clear filters</Button>
                    </form>
                    <p v-if="error" role="alert" class="p-5 text-sm text-destructive">
                        {{ error }} <Button variant="outline" @click="loadContents">Retry</Button>
                    </p>
                    <div v-if="loading" role="status" aria-label="Loading content" class="space-y-3 p-5">
                        <Skeleton v-for="i in 5" :key="i" class="h-12" />
                    </div>
                    <div v-else-if="!items.length && !error" class="grid justify-items-center gap-3 border-t py-16">
                        <Layers class="size-8 text-violet-500" />
                        <p class="font-semibold">{{ filtered ? 'No matching content' : 'No content yet' }}</p>
                        <Button v-if="filtered" variant="outline" @click="clearFilters">Clear filters</Button>
                        <Button v-else-if="canCreateContent" as-child><Link :href="createHref()">Create content</Link></Button>
                    </div>
                    <div v-else-if="items.length" class="content-list">
                        <div class="list-heading content-row hidden border-y bg-muted/50 px-5 py-3 text-xs font-semibold text-muted-foreground">
                            <span>Title</span><span>Status</span><span>Author</span><span>Updated</span><span class="sr-only">Actions</span>
                        </div>
                        <ul class="divide-y">
                            <li
                                v-for="item in items"
                                :key="item.id"
                                class="content-row relative grid items-center gap-y-2 px-5 py-4 text-sm hover:bg-violet-500/[0.035]"
                            >
                                <div class="row-title flex min-w-0 items-center gap-3 pr-10">
                                    <span
                                        class="grid size-10 shrink-0 place-items-center rounded-xl"
                                        :class="item.content_type === 'post' ? 'bg-violet-500/10 text-violet-500' : 'bg-sky-500/10 text-sky-600'"
                                    >
                                        <component :is="item.content_type === 'post' ? Newspaper : FileText" class="size-5"
                                    /></span>
                                    <div class="min-w-0">
                                        <Link
                                            :href="adminUrl(`/content/${item.id}/edit`)"
                                            class="block truncate font-semibold hover:text-violet-600"
                                            :title="item.title"
                                            >{{ item.title || 'Untitled' }}</Link
                                        >
                                        <p class="mt-1 truncate text-xs text-muted-foreground">
                                            {{ typeLabel(item.content_type) }} · {{ item.slug }}
                                        </p>
                                    </div>
                                </div>
                                <div>
                                    <span class="inline-flex items-center gap-2 rounded-full bg-muted px-2.5 py-1 [&>span]:text-xs"
                                        ><span
                                            class="size-1.5 rounded-full"
                                            :class="
                                                item.status === 'published'
                                                    ? 'bg-emerald-500'
                                                    : item.status === 'pending_review'
                                                      ? 'bg-sky-500'
                                                      : item.status === 'scheduled'
                                                        ? 'bg-amber-500'
                                                        : 'bg-slate-400'
                                            " /><ContentStatusLabel :status="item.status"
                                    /></span>
                                </div>
                                <div class="truncate pr-3"><span class="mobile-label">By </span>{{ item.author?.name ?? '—' }}</div>
                                <div class="text-xs text-muted-foreground">
                                    <span class="mobile-label">Updated </span>{{ formatDateTime(item.updated_at) }}
                                    <p v-if="item.published_at" class="mt-1">Published {{ formatDateTime(item.published_at) }}</p>
                                </div>
                                <div class="row-actions absolute right-4 top-4">
                                    <DropdownMenu
                                        ><DropdownMenuTrigger as-child
                                            ><Button
                                                variant="ghost"
                                                size="icon"
                                                :aria-label="'Actions for ' + item.title"
                                                :disabled="actingId === item.id"
                                                ><Ellipsis /></Button
                                        ></DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem as-child
                                                ><Link :href="adminUrl(`/content/${item.id}/edit`)">{{
                                                    canUpdateContent ? 'Edit' : 'View'
                                                }}</Link></DropdownMenuItem
                                            >
                                            <DropdownMenuItem
                                                v-if="canSubmitContentForReview && item.status === 'draft'"
                                                @select="onSubmitForReview(item)"
                                                >Submit for review</DropdownMenuItem
                                            >
                                            <DropdownMenuItem
                                                v-if="canPublishContent && ['draft', 'pending_review', 'scheduled'].includes(item.status)"
                                                @select="onPublish(item)"
                                                >Publish</DropdownMenuItem
                                            >
                                            <DropdownMenuItem v-if="canDeleteContent" class="text-destructive" @select="onDelete(item)"
                                                ><Trash2 />Move to trash</DropdownMenuItem
                                            >
                                        </DropdownMenuContent></DropdownMenu
                                    >
                                </div>
                            </li>
                        </ul>
                    </div>
                    <footer v-if="!loading && items.length" class="flex flex-wrap items-center justify-between gap-3 border-t p-4">
                        <p class="text-sm text-muted-foreground">Page {{ meta.page }} of {{ meta.total_pages }} · {{ meta.total }} items</p>
                        <div class="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                :disabled="meta.page <= 1"
                                @click="
                                    page = meta.page - 1;
                                    loadContents();
                                "
                            >
                                <ChevronLeft class="size-4" />
                                Previous
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                :disabled="meta.page >= meta.total_pages"
                                @click="
                                    page = meta.page + 1;
                                    loadContents();
                                "
                            >
                                Next
                                <ChevronRight class="size-4" />
                            </Button>
                        </div>
                    </footer>
                </section></main></AppLayout
    ></template>
</template>
<style scoped>
.content-library,
.content-library select,
.content-library form button,
.row-actions button {
    color: #242238;
}
.content-library select,
.content-library form button[aria-pressed] {
    border: 1px solid #dedce8;
    background: white;
}
.content-library form button[aria-pressed='true'] {
    color: #6d28d9;
    background: #f3ecff;
}
.content-list {
    container-type: inline-size;
}
@container (min-width: 760px) {
    .content-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 150px 17% 205px 40px;
    }
    .row-title {
        padding-right: 1rem;
    }
    .row-actions {
        position: static;
    }
    .mobile-label {
        display: none;
    }
}
:global(.dark .content-library) {
    color: #eceaf6;
}
:global(.dark .content-library select),
:global(.dark .content-library form button),
:global(.dark .row-actions button) {
    color: #eceaf6;
    background: #252439;
    border-color: #45435b;
}
</style>
