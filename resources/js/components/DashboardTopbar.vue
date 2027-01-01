<script setup lang="ts">
import NotificationBell from '@/components/inbox/NotificationBell.vue';
import UserMenuContent from '@/components/UserMenuContent.vue';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useSidebar } from '@/components/ui/sidebar';
import { useDashboardNavigation } from '@/composables/useDashboardNavigation';
import { adminUrl } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/vue3';
import { onClickOutside, onKeyStroke } from '@vueuse/core';
import { ChevronDown, CircleHelp, Command, ExternalLink, Menu, Monitor, PanelLeft, Search, Sparkles } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

const page = usePage<SharedData>();
const greetingName = computed(() => page.props.auth.user?.name || 'Account');
const { toggleSidebar, open: sidebarOpen, openMobile, isMobile } = useSidebar();
const sections = useDashboardNavigation();
const query = ref('');
const input = ref<HTMLInputElement>();
const root = ref<HTMLElement>();
const open = ref(false);
const selected = ref(0);
const results = computed(() =>
    sections.value
        .flatMap((section) => section.entries)
        .filter((entry) => entry.label.toLowerCase().includes(query.value.trim().toLowerCase()))
        .slice(0, 8),
);
watch(query, () => {
    selected.value = 0;
    open.value = true;
});
onClickOutside(root, () => (open.value = false));
onKeyStroke(['k', 'K'], (event) => {
    if (event.metaKey || event.ctrlKey) {
        event.preventDefault();
        input.value?.focus();
        input.value?.select();
        open.value = true;
    }
});
function visitResult() {
    const entry = results.value[selected.value];
    if (open.value && query.value.trim() && entry) {
        open.value = false;
        router.visit(adminUrl(entry.path));
    }
}
</script>

<template>
    <header
        class="dashboard-topbar sticky top-0 z-30 flex h-[62px] shrink-0 items-center gap-1 bg-[#faf9fd]/95 px-2 shadow-[0_1px_0_rgb(22_18_42_/_4%)] backdrop-blur-sm lg:gap-4 sm:px-5 lg:px-7"
    >
        <button
            type="button"
            class="sidebar-toggle"
            :aria-label="isMobile ? 'Open navigation' : 'Toggle sidebar'"
            :aria-expanded="isMobile ? openMobile : sidebarOpen"
            :title="isMobile ? 'Open navigation' : sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'"
            @click="toggleSidebar"
        >
            <Menu class="size-5 md:hidden" />
            <PanelLeft class="hidden size-[19px] md:block" />
        </button>
        <div
            ref="root"
            class="relative min-w-0 max-w-[420px] flex-1"
            @focusout="!root?.contains($event.relatedTarget as Node) && (open = false)"
            @keydown.esc="open = false"
        >
            <label
                class="dashboard-search flex h-10 items-center gap-2 rounded-[10px] border border-[#d9d5e7] bg-white px-2 text-slate-500 focus-within:ring-2 focus-within:ring-violet-400 lg:gap-3 lg:px-3.5"
            >
                <Search class="size-[18px] shrink-0" /><input
                    ref="input"
                    v-model="query"
                    aria-label="Search Branble CMS"
                    placeholder="Search Branble CMS..."
                    class="w-full min-w-0 border-0 bg-transparent p-0 text-[14px] text-slate-800 outline-none placeholder:text-slate-600 focus:ring-0"
                    @focus="open = true"
                    @click="open = true"
                    @keydown.down.prevent="
                        open = true;
                        selected = Math.min(selected + 1, Math.max(0, results.length - 1));
                    "
                    @keydown.up.prevent="selected = Math.max(0, selected - 1)"
                    @keydown.enter.prevent="visitResult"
                /><span class="hidden items-center gap-1 rounded border border-[#e5e1ed] px-1.5 py-0.5 text-xs text-slate-500 lg:flex"
                    ><Command class="size-3" /> K</span
                >
            </label>
            <div
                v-if="open && query.trim()"
                class="absolute mt-2 max-h-[65vh] w-full min-w-52 overflow-auto rounded-xl border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
            >
                <Link
                    v-for="(entry, index) in results"
                    :key="entry.path"
                    :href="adminUrl(entry.path)"
                    class="flex items-center gap-2 rounded-lg p-2 hover:bg-accent"
                    :class="{ 'bg-accent': selected === index }"
                    @click="open = false"
                    ><component :is="entry.icon" class="size-4" />{{ entry.label }}</Link
                >
                <p v-if="!results.length" class="p-2">No matching dashboard pages</p>
            </div>
        </div>
        <div class="ml-auto flex items-center gap-0 text-slate-700 lg:gap-3">
            <Link
                :href="adminUrl('/ai-chat')"
                class="rounded-lg p-2 text-violet-700 transition-colors hover:bg-violet-50 hover:text-violet-800"
                aria-label="AI Chat" title="AI Chat"
                ><Sparkles class="size-[19px]"
            /></Link>
            <span class="hidden h-7 border-l border-[#e4e0ec] lg:block" />
            <a
                :href="page.props.cms.site_url || '/'"
                target="_blank"
                rel="noreferrer"
                class="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white lg:flex"
                ><Monitor class="size-[18px]" /> View Site <ExternalLink class="size-3.5"
            /></a>
            <span class="hidden h-7 border-l border-[#e4e0ec] lg:block" />
            <NotificationBell v-if="page.props.auth.user" :key="page.props.auth.user.id" />
            <DropdownMenu :modal="false">
                <DropdownMenuTrigger class="rounded-lg p-2 hover:bg-white" aria-label="Help">
                    <CircleHelp class="size-[19px]" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" class="w-64 space-y-2 p-4 text-sm">
                    <strong>Dashboard shortcuts</strong>
                    <p>Press Ctrl or ⌘ + K to find a dashboard page. Use the arrow keys to choose a result and Enter to open it.</p>
                    <p>Open the bell to review site activity. Select your name for account settings and logout.</p>
                </DropdownMenuContent>
            </DropdownMenu>
            <span class="hidden h-7 border-l border-[#e4e0ec] lg:block" />
            <DropdownMenu v-if="page.props.auth.user" :modal="false">
                <DropdownMenuTrigger
                    aria-label="Account menu"
                    class="flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-white"
                >
                    <span class="flex size-9 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-800">{{
                        greetingName.slice(0, 1).toUpperCase()
                    }}</span>
                    <span class="hidden max-w-32 truncate leading-tight lg:block">
                        <span class="block text-[13px] font-semibold text-slate-900">{{ greetingName }}</span>
                        <span class="text-xs text-slate-500">{{ page.props.auth?.primary_role || 'Administrator' }}</span>
                    </span>
                    <ChevronDown class="hidden size-4 lg:block" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" :side-offset="8" :collision-padding="8" class="account-popover"><UserMenuContent :user="page.props.auth.user" /></DropdownMenuContent>
            </DropdownMenu>
        </div>
    </header>
</template>
