<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/vue3';
import { Blocks, Plus } from 'lucide-vue-next';
import { computed } from 'vue';

const { canViewExtensions, canInstallExtensions } = useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const isIndexActive = computed(
    () =>
        adminRelativeUrl.value === '/extensions' ||
        (adminRelativeUrl.value.startsWith('/extensions/') && !adminRelativeUrl.value.startsWith('/extensions/install')),
);
const isInstallActive = computed(() => adminRelativeUrl.value.startsWith('/extensions/install'));
</script>

<template>
    <SidebarGroup v-if="canViewExtensions || canInstallExtensions" class="px-2 py-0">
        <SidebarGroupLabel>Extensions</SidebarGroupLabel>
        <SidebarMenu>
            <SidebarMenuItem v-if="canViewExtensions">
                <SidebarMenuButton as-child :is-active="isIndexActive">
                    <Link :href="adminUrl('/extensions')">
                        <Blocks />
                        <span>Installed</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canInstallExtensions">
                <SidebarMenuButton as-child :is-active="isInstallActive">
                    <Link :href="adminUrl('/extensions/install')">
                        <Plus />
                        <span>Install</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
