<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/vue3';
import { Plus, Users } from 'lucide-vue-next';
import { computed } from 'vue';

const { canViewUsersNav, canViewUsers, canCreateUsers } = useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const isIndexActive = computed(() => adminRelativeUrl.value === '/users' || adminRelativeUrl.value.startsWith('/users?'));
const isCreateActive = computed(() => adminRelativeUrl.value.startsWith('/users/create'));
</script>

<template>
    <SidebarGroup v-if="canViewUsersNav" class="px-2 py-0">
        <SidebarGroupLabel>Users</SidebarGroupLabel>
        <SidebarMenu>
            <SidebarMenuItem v-if="canViewUsers">
                <SidebarMenuButton as-child :is-active="isIndexActive">
                    <Link :href="adminUrl('/users')">
                        <Users />
                        <span>Directory</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canCreateUsers">
                <SidebarMenuButton as-child :is-active="isCreateActive">
                    <Link :href="adminUrl('/users/create')">
                        <Plus />
                        <span>Create user</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
