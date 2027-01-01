<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/vue3';
import { KeyRound, Shield, Users } from 'lucide-vue-next';
import { computed } from 'vue';

const { canViewAccessNav, canViewRoles, canViewUsers } = useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const rolesActive = computed(() => adminRelativeUrl.value.startsWith('/access/roles'));
const permissionsActive = computed(() => adminRelativeUrl.value.startsWith('/access/permissions'));
const usersActive = computed(() => adminRelativeUrl.value.startsWith('/access/users'));
</script>

<template>
    <SidebarGroup v-if="canViewAccessNav" class="px-2 py-0">
        <SidebarGroupLabel>Access Control</SidebarGroupLabel>
        <SidebarMenu>
            <SidebarMenuItem v-if="canViewRoles">
                <SidebarMenuButton as-child :is-active="rolesActive">
                    <Link :href="adminUrl('/access/roles')">
                        <Shield />
                        <span>Roles</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canViewRoles">
                <SidebarMenuButton as-child :is-active="permissionsActive">
                    <Link :href="adminUrl('/access/permissions')">
                        <KeyRound />
                        <span>Permissions</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canViewUsers">
                <SidebarMenuButton as-child :is-active="usersActive">
                    <Link :href="adminUrl('/access/users')">
                        <Users />
                        <span>User Access</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
