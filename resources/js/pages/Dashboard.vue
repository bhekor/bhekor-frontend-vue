<script setup lang="ts">
import { useDeveloperMode } from '@/composables/useDeveloperMode';

import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/vue3';
import {
    Activity,
    ArrowDown,
    ArrowUp,
    Check,
    ChevronDown,
    ExternalLink,
    FileText,
    Image,
    LayoutGrid,
    Menu,
    Pencil,
    Plus,
    Settings2,
    Sparkles,
    Users,
    X,
} from 'lucide-vue-next';
import { computed, ref } from 'vue';

type Trend = { value: number; trend: number | null };
type ActivityItem = { id: string; action: string; title: string; actor: string; status: string; timestamp: string | null; href: string };
const {
    canViewBuilder,
    canViewTemplates,
    canViewThemes,
    canViewContent,
    canViewUsers,
    canViewRoles,
    canManageSettings,
    canCreateContent,
    canViewMedia,
    canUploadMedia,
    canViewNavigation,
    canInstallExtensions,
} = useCmsPermissions();
const developerMode = useDeveloperMode();
const props = defineProps<{
    site: {
        name: string;
        tagline: string;
        url: string;
        host: string;
        status: string;
        updated_at: string | null;
        active_theme: string;
        homepage_builder_id: string | null;
    };
    stats: { users: Trend; pages: Trend; posts: Trend; media: number; builder_pages: number };
    systemStatus: {
        website: string;
        website_healthy: boolean;
        runtime: string;
        php_version: string;
        database: string;
        database_healthy: boolean;
        cache: string;
        queue: string;
        active_extensions: number;
    };
    recentActivity: ActivityItem[];
}>();

const page = usePage<SharedData>();
const greetingName = computed(() => page.props.auth?.user?.name || 'there');
const quickActions = computed(() =>
    [
        { label: 'Create Page', icon: Plus, href: '/content/create?type=page', create: true, allowed: canCreateContent.value },
        { label: 'Create Post', icon: Pencil, href: '/content/create?type=post', create: true, allowed: canCreateContent.value },
        { label: 'Upload Media', icon: Image, href: '/media', create: true, allowed: canViewMedia.value && canUploadMedia.value },
        { label: 'Manage Menus', icon: Menu, href: '/navigation', allowed: canViewNavigation.value },
        { label: 'Install Plugin', icon: Sparkles, href: '/extensions/install', allowed: canInstallExtensions.value },
        { label: 'Browse Themes', icon: LayoutGrid, href: '/themes', allowed: canViewThemes.value },
    ].filter((action) => action.allowed),
);
const createActions = computed(() => quickActions.value.filter((action) => action.create));
const createMenuOpen = ref(false);
const formattedUpdated = computed(() =>
    props.site.updated_at
        ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(props.site.updated_at))
        : 'No updates yet',
);
const cards = computed(() => [
    { label: 'Media files', value: props.stats.media, trend: null, icon: Image, tone: 'violet' },
    { label: 'Users', value: props.stats.users.value, trend: props.stats.users.trend, icon: Users, tone: 'green' },
    { label: 'Pages', value: props.stats.pages.value, trend: props.stats.pages.trend, icon: FileText, tone: 'blue' },
    { label: 'Posts', value: props.stats.posts.value, trend: props.stats.posts.trend, icon: Pencil, tone: 'pink' },
]);
const formatNumber = (value: number) => new Intl.NumberFormat().format(value);
const timeAgo = (timestamp: string | null) =>
    timestamp
        ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(
              -Math.max(1, Math.round((Date.now() - new Date(timestamp).getTime()) / 60000)),
              'minute',
          )
        : 'Recently';
</script>

<template>
    <Head title="Dashboard" />
    <AppLayout>
        <div class="dashboard-page flex-1 text-slate-950">
            <main class="dashboard-content mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 class="text-[22px] font-bold tracking-[-0.03em] text-[#11101b]">
                            Welcome, {{ greetingName }}! <span aria-hidden="true">👋</span>
                        </h1>
                        <p class="mt-0.5 text-[15px] text-[#55536a]">Here's what's happening with {{ site.name || 'your website' }} today.</p>
                    </div>
                    <div class="flex items-center gap-3">
                        <div v-if="createActions.length" class="relative">
                            <button
                                class="flex h-[42px] items-center gap-2 rounded-[10px] border border-[#d9d5e7] bg-white px-4 text-sm font-semibold hover:bg-violet-50"
                                @click="createMenuOpen = !createMenuOpen"
                            >
                                <Plus class="size-[18px]" /> Create New <ChevronDown class="ml-1 size-4" />
                            </button>
                            <div
                                v-if="createMenuOpen"
                                class="absolute right-0 z-20 mt-2 min-w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                            >
                                <Link
                                    v-for="action in createActions"
                                    :key="action.href"
                                    :href="adminUrl(action.href)"
                                    class="block rounded-lg px-3 py-2 text-sm hover:bg-violet-50"
                                    >{{ action.label }}</Link
                                >
                            </div>
                        </div>
                        <Link
                            v-if="developerMode && canViewBuilder"
                            :href="adminUrl('/builder')"
                            class="primary-button inline-flex h-[42px] items-center gap-2 rounded-[10px] px-4 text-sm font-semibold text-white"
                            ><Pencil class="size-[17px]" /> Edit Website</Link
                        >
                    </div>
                </section>

                <section class="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2.15fr)_minmax(300px,0.85fr)]">
                    <div class="dashboard-hero relative flex min-h-[265px] overflow-hidden rounded-[13px] bg-[#321071]">
                        <img src="/images/dashboard-wave.jpg" alt="" class="absolute inset-0 size-full object-cover opacity-80" />
                        <div class="relative z-[1] flex w-full items-center justify-between gap-5 px-7 py-7 md:px-8">
                            <div class="max-w-[470px] text-white">
                                <p class="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-violet-200">Your creative workspace</p>
                                <h2 class="text-[28px] font-bold leading-[1.12] tracking-[-0.03em] md:text-[32px]">
                                    Build, Design and Grow<br class="hidden sm:block" />
                                    Your Website
                                </h2>
                                <p class="mt-3 max-w-[410px] text-[15px] leading-6 text-violet-100">
                                    Create stunning pages, design your theme, manage content and extend your site with plugins and more.
                                </p>
                                <div class="mt-5 flex flex-wrap gap-3">
                                    <Link
                                        v-if="developerMode && canViewBuilder"
                                        :href="adminUrl('/builder')"
                                        class="inline-flex h-[40px] items-center gap-2 rounded-[10px] bg-white px-4 text-sm font-semibold text-[#5b21b6] hover:bg-violet-50"
                                        ><Pencil class="size-4" /> Open Page Builder</Link
                                    ><Link
                                        v-else-if="canViewContent"
                                        :href="adminUrl('/content?type=page')"
                                        class="inline-flex h-10 items-center gap-2 rounded-[10px] bg-white px-4 text-sm font-semibold text-[#5b21b6]"
                                        ><FileText class="size-4" />Manage Pages</Link
                                    ><Link
                                        v-if="(developerMode && canViewTemplates) || canViewThemes"
                                        :href="adminUrl(developerMode && canViewTemplates ? '/builder/templates' : '/themes')"
                                        class="inline-flex h-[40px] items-center gap-2 rounded-[10px] border border-white/65 bg-white/5 px-4 text-sm font-semibold text-white hover:bg-white/15"
                                        ><LayoutGrid class="size-4" />
                                        {{ developerMode && canViewTemplates ? 'Open Theme Builder' : 'Manage Themes' }}</Link
                                    >
                                </div>
                            </div>
                            <img
                                src="/images/dashboard-editor.png"
                                alt="Website design editor preview"
                                class="hidden w-[42%] max-w-[390px] object-contain drop-shadow-none lg:block"
                            />
                        </div>
                    </div>
                    <article class="overflow-hidden rounded-[13px] border border-[#e4e1ed] bg-white p-4 shadow-[0_1px_2px_rgba(22,18,42,0.04)]">
                        <div class="flex items-center justify-between">
                            <h2 class="text-[17px] font-bold tracking-tight">Your Website</h2>
                            <span class="inline-flex items-center gap-1.5 rounded-full bg-[#e2f7eb] px-2.5 py-1 text-xs font-semibold text-[#166534]"
                                ><Check class="size-3.5" />{{ site.status === 'online' ? 'Online' : site.status }}</span
                            >
                        </div>
                        <a
                            :href="site.url"
                            target="_blank"
                            rel="noreferrer"
                            class="website-preview mt-4 block overflow-hidden rounded-[10px] border border-[#ded9eb] bg-[#f2effb]"
                            ><div class="flex h-6 items-center justify-between bg-white px-3 text-[7px] font-semibold text-slate-700">
                                <span class="truncate text-violet-700">▣ {{ site.name || 'Branble' }}</span>
                            </div>
                            <div
                                class="relative flex h-[112px] items-center overflow-hidden bg-gradient-to-br from-[#fbf8ff] via-[#eee6ff] to-[#cbc0fa] px-4"
                            >
                                <div class="relative z-[1]">
                                    <p class="max-w-[135px] text-[17px] font-extrabold leading-[1.05] tracking-tight">{{ site.name || site.host }}</p>
                                    <p class="mt-1 max-w-[150px] text-[8px] text-slate-600">{{ site.tagline }}</p>
                                    <span class="mt-2 inline-block rounded bg-violet-700 px-2 py-1 text-[7px] font-semibold text-white"
                                        >Explore more</span
                                    >
                                </div>
                                <div
                                    class="absolute -right-3 bottom-[-25px] h-24 w-[58%] rotate-[-8deg] rounded-t-[60%] bg-gradient-to-br from-[#a779ff] to-[#4b24cc]"
                                />
                                <div
                                    class="absolute -right-2 bottom-[-32px] h-[82px] w-[45%] rotate-[8deg] rounded-t-[60%] bg-gradient-to-br from-[#b9a9fb] to-[#7c67da]"
                                /></div
                        ></a>
                        <div class="mt-3 flex items-start justify-between">
                            <div>
                                <a
                                    :href="site.url"
                                    target="_blank"
                                    rel="noreferrer"
                                    class="inline-flex items-center gap-1 text-sm font-semibold text-[#3f3b78]"
                                    >{{ site.host }} <ExternalLink class="size-3.5"
                                /></a>
                                <p class="mt-0.5 text-xs text-slate-500">Updated {{ formattedUpdated }}</p>
                            </div>
                        </div>
                    </article>
                </section>

                <section class="dashboard-stat-grid grid grid-cols-4 gap-4">
                    <article
                        v-for="card in cards"
                        :key="card.label"
                        class="stat-card relative flex min-h-[124px] min-w-0 items-start gap-4 overflow-hidden rounded-[15px] border border-[#e5e3ed] bg-white px-5 py-3"
                    >
                        <div class="flex size-[54px] shrink-0 items-center justify-center rounded-[13px]" :class="`tone-${card.tone}`">
                            <component :is="card.icon" class="size-[27px]" />
                        </div>
                        <div class="stat-card-copy relative z-[1] min-w-0 flex-1">
                            <p class="whitespace-nowrap text-[13px] font-medium text-slate-700">{{ card.label }}</p>
                            <p class="mt-1 text-[25px] font-bold leading-7 tracking-tight text-[#11101b]">{{ formatNumber(card.value) }}</p>
                            <template v-if="card.trend !== null"
                                ><p
                                    class="mt-2 flex items-center gap-0.5 whitespace-nowrap text-[12px] font-semibold"
                                    :class="card.trend >= 0 ? 'text-green-600' : 'text-red-600'"
                                >
                                    <component :is="card.trend >= 0 ? ArrowUp : ArrowDown" class="size-[14px] shrink-0" />{{
                                        card.trend >= 0 ? '+' : ''
                                    }}{{ card.trend }}%
                                </p>
                                <p class="mt-1 whitespace-nowrap text-[10px] text-slate-700">new vs. previous 30 days</p></template
                            >
                        </div>
                    </article>
                </section>

                <section class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)_minmax(270px,0.92fr)]">
                    <article class="min-w-0 rounded-[13px] border border-[#e4e1ed] bg-white p-5">
                        <div class="flex flex-wrap items-center justify-between gap-3">
                            <h2 class="text-[19px] font-bold tracking-tight">Website Traffic</h2>
                        </div>
                        <p class="mt-6 text-sm text-slate-500">Visitor tracking is unavailable. There are no measured page views to display.</p>
                    </article>
                    <article class="rounded-[13px] border border-[#e4e1ed] bg-white p-5">
                        <div class="flex items-center justify-between">
                            <h2 class="text-[19px] font-bold tracking-tight">Quick Actions</h2>
                            <Settings2 class="size-4 text-slate-400" />
                        </div>
                        <div class="mt-2.5 grid grid-cols-3 gap-2">
                            <p v-if="!quickActions.length">No quick actions are available for your role.</p>
                            <Link
                                v-for="action in quickActions"
                                :key="action.label"
                                :href="adminUrl(action.href)"
                                class="flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-[10px] border border-[#e8e4f0] bg-[#fbfaff] p-1.5 text-center hover:border-[#c8b1f4] hover:bg-[#f7f2ff]"
                                ><span class="flex size-8 items-center justify-center rounded-[9px] bg-[#f0e8ff] text-violet-700"
                                    ><component :is="action.icon" class="size-[18px]" /></span
                                ><span class="text-[10px] font-semibold leading-tight text-slate-800">{{ action.label }}</span></Link
                            >
                        </div>
                    </article>
                    <article class="rounded-[13px] border border-[#e4e1ed] bg-white p-5">
                        <h2 class="text-[19px] font-bold tracking-tight">System Status</h2>
                        <div class="mt-1.5 divide-y divide-[#efedf3]">
                            <div
                                v-for="row in [
                                    { label: 'Website', value: systemStatus.website, ok: systemStatus.website_healthy },
                                    { label: 'Runtime', value: systemStatus.runtime, ok: true },
                                    { label: 'Database', value: systemStatus.database, ok: systemStatus.database_healthy },
                                    { label: 'Cache', value: systemStatus.cache, ok: null },
                                    { label: 'Queue', value: systemStatus.queue, ok: null },
                                ]"
                                :key="row.label"
                                class="flex min-h-[34px] items-center gap-2 text-[12px]"
                            >
                                <span
                                    v-if="row.ok !== null"
                                    class="flex size-[18px] shrink-0 items-center justify-center rounded-full"
                                    :class="row.ok ? 'bg-[#22b45a] text-white' : 'bg-red-100 text-red-600'"
                                    ><Check v-if="row.ok" class="size-3" /><X v-else class="size-3" /></span
                                ><span class="font-semibold text-slate-800">{{ row.label }}</span
                                ><span class="ml-auto text-right font-medium text-slate-700">{{ row.value }}</span>
                            </div>
                        </div>
                    </article>
                </section>

                <section class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
                    <article class="rounded-[13px] border border-[#e4e1ed] bg-white p-5">
                        <div class="flex items-center justify-between">
                            <div>
                                <h2 class="text-[19px] font-bold tracking-tight">Recent Activity</h2>
                                <p class="mt-0.5 text-sm text-slate-500">The latest changes across your website.</p>
                            </div>
                            <Link
                                v-if="canViewUsers || canViewRoles || canManageSettings"
                                :href="adminUrl('/activity')"
                                class="text-sm font-semibold text-violet-700 hover:text-violet-900"
                                >View all</Link
                            >
                        </div>
                        <div v-if="recentActivity.length" class="mt-4 divide-y divide-[#efedf3]">
                            <a
                                v-for="event in recentActivity.slice(0, 5)"
                                :key="event.id"
                                :href="adminUrl(event.href)"
                                class="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                                ><span class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-violet-50 text-violet-700"
                                    ><Activity class="size-[18px]" /></span
                                ><span class="min-w-0 flex-1"
                                    ><span class="block truncate text-sm font-semibold text-slate-800">{{ event.title }}</span
                                    ><span class="block truncate text-xs text-slate-500">{{ event.actor }} {{ event.action }}</span></span
                                ><span class="shrink-0 text-xs text-slate-500">{{ timeAgo(event.timestamp) }}</span></a
                            >
                        </div>
                        <p v-else class="mt-5 rounded-lg bg-slate-50 px-4 py-5 text-sm text-slate-500">
                            Your recent content and site activity will appear here.
                        </p>
                    </article>
                    <article class="rounded-[13px] border border-[#e4e1ed] bg-white p-5">
                        <div class="flex items-center justify-between">
                            <h2 class="text-[19px] font-bold tracking-tight">Workspace</h2>
                            <span class="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">{{ site.active_theme }}</span>
                        </div>
                        <p class="mt-2 text-sm text-slate-500">Your site at a glance</p>
                        <div class="mt-4 grid grid-cols-2 gap-3">
                            <div class="rounded-lg bg-[#faf9fc] p-3">
                                <p class="text-xs text-slate-500">Media files</p>
                                <p class="mt-1 text-xl font-bold">{{ formatNumber(stats.media) }}</p>
                            </div>
                            <div class="rounded-lg bg-[#faf9fc] p-3">
                                <p class="text-xs text-slate-500">Builder pages</p>
                                <p class="mt-1 text-xl font-bold">{{ formatNumber(stats.builder_pages) }}</p>
                            </div>
                            <div class="rounded-lg bg-[#faf9fc] p-3">
                                <p class="text-xs text-slate-500">Active extensions</p>
                                <p class="mt-1 text-xl font-bold">{{ formatNumber(systemStatus.active_extensions) }}</p>
                            </div>
                            <div class="rounded-lg bg-[#faf9fc] p-3">
                                <p class="text-xs text-slate-500">PHP version</p>
                                <p class="mt-1 text-xl font-bold">{{ systemStatus.php_version }}</p>
                            </div>
                        </div>
                    </article>
                </section>
            </main>
        </div>
    </AppLayout>
</template>

<style scoped>
.dashboard-page {
    background: #f8f7fb;
}
.dashboard-page article.border,
.dashboard-page article a.border,
.dashboard-page article button.border {
    border-color: transparent;
}
.dashboard-page article.border {
    box-shadow:
        0 1px 2px rgb(22 18 42 / 4%),
        0 8px 22px rgb(42 32 78 / 5%);
}
.dashboard-stat-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
}
.stat-card-copy {
    margin-right: 104px;
}
.primary-button {
    border: 1px solid #5a20c2;
    background: linear-gradient(180deg, #8b5cf6 0%, #6828da 100%);
    transition:
        background 140ms ease,
        border-color 140ms ease;
}
.primary-button:hover {
    border-color: #511bb3;
    background: linear-gradient(180deg, #956af8 0%, #7233e2 100%);
}
.primary-button:active {
    border-color: #4917a4;
    background: linear-gradient(180deg, #7a44f2 0%, #5b1ec8 100%);
}
.primary-button:focus-visible {
    outline: 2px solid #7c3aed;
    outline-offset: 2px;
}
.tone-violet {
    background: #f1e9ff;
    color: #9333ea;
}
.tone-green {
    background: #e8f7ec;
    color: #16a34a;
}
.tone-blue {
    background: #e9efff;
    color: #2563eb;
}
.tone-pink {
    background: #f6eafe;
    color: #a855f7;
}
.stat-card {
    box-shadow: 0 1px 2px rgb(22 18 42 / 3%);
}
.dark .dashboard-page {
    background: #0d0b1a;
    color: #f3f1fb;
}
.dark .dashboard-page h1,
.dark .dashboard-page h2 {
    color: #f5f3fc;
}
.dark .dashboard-page .dashboard-hero h2 {
    color: #ffffff;
}
.dark .dashboard-page .text-\[\#11101b\] {
    color: #f5f3fc;
}
.dark .dashboard-page .text-\[\#55536a\],
.dark .dashboard-page .text-slate-500,
.dark .dashboard-page .text-slate-600 {
    color: #a9a4c4;
}
.dark .dashboard-page .text-slate-700,
.dark .dashboard-page .text-slate-800 {
    color: #ddd9ee;
}
.dark .dashboard-page .text-\[\#3f3b78\] {
    color: #c4b5fd;
}
.dark .dashboard-page article.bg-white,
.dark .dashboard-page article {
    background: #161329;
    border-color: rgb(255 255 255 / 10%);
    box-shadow: none;
}
.dark .dashboard-page article .border-\[\#dedbe7\],
.dark .dashboard-page article .border-\[\#efedf3\],
.dark .dashboard-page article .divide-\[\#efedf3\] > :not([hidden]) ~ :not([hidden]) {
    border-color: rgb(255 255 255 / 9%);
}
.dark .dashboard-page article a.border {
    background: #1c1833;
    border-color: rgb(255 255 255 / 10%);
}
.dark .dashboard-page article a.border:hover {
    border-color: rgb(167 139 250 / 45%);
    background: #241f42;
}
.dark .dashboard-page article .bg-\[\#f0e8ff\],
.dark .dashboard-page article .bg-violet-50 {
    background: rgb(139 92 246 / 18%);
    color: #c4b5fd;
}
.dark .dashboard-page article .bg-\[\#faf9fc\],
.dark .dashboard-page article .bg-slate-50 {
    background: #1d1a33;
}
.dark .dashboard-page article .bg-\[\#e2f7eb\] {
    background: rgb(34 197 94 / 16%);
    color: #4ade80;
}
.dark .dashboard-page article .text-violet-700 {
    color: #c4b5fd;
}
.dark .dashboard-page article .text-violet-700:hover {
    color: #ddd6fe;
}
.dark .dashboard-page article .hover\:bg-violet-50:hover,
.dark .dashboard-page article .hover\:bg-slate-100:hover {
    background: rgb(255 255 255 / 8%);
}
.dark .dashboard-page button.bg-white,
.dark .dashboard-page div.bg-white {
    background: #19162d;
    border-color: rgb(255 255 255 / 12%);
    color: #f3f1fb;
}
.dark .dashboard-page button.bg-white:hover,
.dark .dashboard-page div.bg-white a:hover {
    background: #241f42;
}
.dark .dashboard-page .website-preview {
    background: #f2effb;
    border-color: rgb(255 255 255 / 16%);
}
.dark .dashboard-page .website-preview .text-slate-700 {
    color: #334155;
}
.dark .dashboard-page .website-preview .text-slate-600 {
    color: #475569;
}
.dark .dashboard-page .website-preview p:first-child {
    color: #11101b;
}
.dark .dashboard-page .tone-violet {
    background: rgb(147 51 234 / 20%);
    color: #c084fc;
}
.dark .dashboard-page .tone-green {
    background: rgb(22 163 74 / 20%);
    color: #4ade80;
}
.dark .dashboard-page .tone-blue {
    background: rgb(37 99 235 / 20%);
    color: #60a5fa;
}
.dark .dashboard-page .tone-pink {
    background: rgb(168 85 247 / 20%);
    color: #d8b4fe;
}
@media (max-width: 639px) {
    .dashboard-hero {
        min-height: 310px;
    }
}
</style>
