<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/vue3';
import { Tags } from 'lucide-vue-next';
import { computed } from 'vue';

const { canViewTaxonomy } = useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const isActive = computed(() => adminRelativeUrl.value === '/taxonomies' || adminRelativeUrl.value.startsWith('/taxonomies/'));
</script>

<template>
    <SidebarGroup v-if="canViewTaxonomy" class="px-2 py-0">
        <SidebarGroupLabel>Taxonomy</SidebarGroupLabel>
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton as-child :is-active="isActive">
                    <Link :href="adminUrl('/taxonomies')">
                        <Tags />
                        <span>Taxonomies</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
