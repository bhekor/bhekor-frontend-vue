<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/vue3';
import { Package, Sparkles } from 'lucide-vue-next';
import { computed } from 'vue';

const { canViewThemes, canViewStarterSites } = useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const isThemesActive = computed(
    () =>
        adminRelativeUrl.value === '/themes' ||
        (adminRelativeUrl.value.startsWith('/themes/') && !adminRelativeUrl.value.startsWith('/themes/starters')),
);
const isStartersActive = computed(() => adminRelativeUrl.value.startsWith('/themes/starters'));
</script>

<template>
    <SidebarGroup v-if="canViewThemes || canViewStarterSites" class="px-2 py-0">
        <SidebarGroupLabel>Themes</SidebarGroupLabel>
        <SidebarMenu>
            <SidebarMenuItem v-if="canViewThemes">
                <SidebarMenuButton as-child :is-active="isThemesActive">
                    <Link :href="adminUrl('/themes')">
                        <Package />
                        <span>Installed themes</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canViewStarterSites">
                <SidebarMenuButton as-child :is-active="isStartersActive">
                    <Link :href="adminUrl('/themes/starters')">
                        <Sparkles />
                        <span>Starter websites</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
