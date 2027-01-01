<script setup lang="ts">
import AppLogo from '@/components/AppLogo.vue';
import AppearanceSwitch from '@/components/AppearanceSwitch.vue';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { useDashboardNavigation } from '@/composables/useDashboardNavigation';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import { Link, usePage } from '@inertiajs/vue3';
import { ChevronRight } from 'lucide-vue-next';
import { onClickOutside } from '@vueuse/core';
import type { SharedData } from '@/types';
import { computed, ref, watch } from 'vue';

const page = usePage<SharedData>();
const currentPath = computed(() => stripAdminPath(page.url));
const { open, isMobile, openMobile, setOpenMobile } = useSidebar();
const compact = computed(() => !isMobile.value && !open.value);
const runtimeMenuOpen = ref(false);
const runtimeBlock = ref<HTMLElement>();
const runtimeToggle = ref<HTMLButtonElement>();

function dismissRuntimeMenu() {
    runtimeMenuOpen.value = false;
}

function leaveRuntimeMenu() {
    dismissRuntimeMenu();
    if (isMobile.value) setOpenMobile(false);
}

function escapeRuntimeMenu(event: KeyboardEvent) {
    if (!runtimeMenuOpen.value) return;
    event.stopPropagation();
    dismissRuntimeMenu();
    runtimeToggle.value?.focus();
}

onClickOutside(runtimeBlock, dismissRuntimeMenu);
watch([compact, isMobile, openMobile, currentPath], dismissRuntimeMenu);

const sectionData = useDashboardNavigation();

function isActive(path: string) {
    const [pathname, query] = path.split('?');
    if (query) {
        const currentQuery = new URLSearchParams(page.url.split('?')[1] ?? '');
        return currentPath.value === pathname && [...new URLSearchParams(query)].every(([key, value]) => currentQuery.get(key) === value);
    }

    if (pathname === '/themes' || pathname === '/builder') return currentPath.value === pathname;
    return currentPath.value === pathname || currentPath.value.startsWith(`${pathname}/`);
}
</script>

<template>
    <Sidebar collapsible="icon" variant="sidebar" class="branble-sidebar">
        <SidebarHeader class="px-3 pb-3 pt-4 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-2.5">
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton size="lg" as-child class="h-11 px-1.5 hover:bg-white/5 hover:text-white">
                        <Link :href="adminUrl('/dashboard')" aria-label="Dashboard"><AppLogo /></Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        </SidebarHeader>

        <SidebarContent class="admin-sidebar-scroll gap-0 px-2 pb-2">
            <SidebarGroup v-for="section in sectionData" :key="section.label" class="nav-section px-1 py-2">
                <SidebarGroupLabel class="h-7 px-2 text-[12px] font-medium tracking-[0.01em] text-[#b5b1ce]/90">{{ section.label }}</SidebarGroupLabel>
                <SidebarMenu class="gap-0.5">
                    <SidebarMenuItem v-for="item in section.entries" :key="item.label">
                        <SidebarMenuButton as-child :is-active="isActive(item.path)" class="h-[38px] rounded-[9px] px-3 text-[14px] font-medium text-[#f0eef9]/95 hover:bg-white/[0.08] hover:text-white data-[active=true]:bg-gradient-to-r data-[active=true]:from-[#8b35f2] data-[active=true]:to-[#711ee8] data-[active=true]:text-white data-[active=true]:shadow-none">
                            <Link :href="adminUrl(item.path)" :title="item.label" :aria-label="item.label"><component :is="item.icon" class="size-[19px] stroke-[1.8]" /><span>{{ item.label }}</span></Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarGroup>
        </SidebarContent>

        <SidebarFooter class="gap-2.5 px-3 pb-4 pt-2 group-data-[collapsible=icon]:px-2">
            <AppearanceSwitch />
            <div
                ref="runtimeBlock"
                class="admin-runtime"
                :data-compact="compact"
                @keydown.esc="escapeRuntimeMenu"
                @focusout="!runtimeBlock?.contains($event.relatedTarget as Node) && dismissRuntimeMenu()"
            >
                <Link
                    class="admin-runtime-link"
                    :href="adminUrl('/infrastructure/runtime')"
                    aria-label="Runtime and system health"
                    :aria-current="isActive('/infrastructure/runtime') ? 'page' : undefined"
                    title="Runtime and system health"
                    @click="leaveRuntimeMenu"
                >
                    <span class="admin-runtime-dot" aria-hidden="true" />
                    <span v-if="!compact" class="min-w-0 leading-tight">
                        <span class="block text-[13px] font-semibold text-white">Runtime</span>
                        <span class="mt-0.5 block truncate text-[11px] text-[#c5c1d8]">{{ page.props.cms?.runtime_label || 'Laravel PHP' }}</span>
                    </span>
                </Link>
                <button
                    v-if="!compact"
                    ref="runtimeToggle"
                    type="button"
                    class="admin-runtime-toggle"
                    aria-label="Show infrastructure links"
                    :aria-expanded="runtimeMenuOpen"
                    @click="runtimeMenuOpen = !runtimeMenuOpen"
                >
                    <ChevronRight class="size-4" />
                </button>
                <div v-if="runtimeMenuOpen" class="absolute bottom-full right-0 mb-2 w-48 rounded-lg border border-white/10 bg-[#201d38] p-1.5 shadow-lg">
                    <Link :href="adminUrl('/infrastructure/runtime') + '#runtime-details'" class="block rounded-md px-3 py-2 text-xs text-white hover:bg-white/10" @click="leaveRuntimeMenu">Runtime details</Link>
                    <Link :href="adminUrl('/infrastructure/runtime') + '#system-health'" class="block rounded-md px-3 py-2 text-xs text-white hover:bg-white/10" @click="leaveRuntimeMenu">System health</Link>
                </div>
            </div>
        </SidebarFooter>
    </Sidebar>
    <slot />
</template>

<style>
.branble-sidebar { --sidebar-width-icon: 3.25rem; }
.branble-sidebar [data-sidebar='group']:not(:first-child) { border-top: 1px solid rgb(255 255 255 / 9%); }
.branble-sidebar [data-sidebar='group-label'] { color: #b5b1ce; }
</style>
