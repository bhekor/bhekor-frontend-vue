<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/vue3';
import { Store } from 'lucide-vue-next';
import { computed } from 'vue';

const { canViewMarketplace, canManageMarketplace } = useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const isCatalogueActive = computed(
    () =>
        adminRelativeUrl.value === '/marketplace' ||
        (adminRelativeUrl.value.startsWith('/marketplace/packages') && !adminRelativeUrl.value.startsWith('/marketplace/manage')),
);
const isManageActive = computed(() => adminRelativeUrl.value.startsWith('/marketplace/manage'));
</script>

<template>
    <SidebarGroup v-if="canViewMarketplace || canManageMarketplace" class="px-2 py-0">
        <SidebarGroupLabel>Marketplace</SidebarGroupLabel>
        <SidebarMenu>
            <SidebarMenuItem v-if="canViewMarketplace">
                <SidebarMenuButton as-child :is-active="isCatalogueActive">
                    <Link :href="adminUrl('/marketplace')">
                        <Store />
                        <span>Catalogue</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canManageMarketplace">
                <SidebarMenuButton as-child :is-active="isManageActive">
                    <Link :href="adminUrl('/marketplace/manage')">
                        <Store />
                        <span>Manage listings</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
