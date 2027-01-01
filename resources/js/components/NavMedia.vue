<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/vue3';
import { Images } from 'lucide-vue-next';
import { computed } from 'vue';

const { canViewMedia } = useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const isActive = computed(() => adminRelativeUrl.value === '/media' || adminRelativeUrl.value.startsWith('/media?'));
</script>

<template>
    <SidebarGroup v-if="canViewMedia" class="px-2 py-0">
        <SidebarGroupLabel>Media</SidebarGroupLabel>
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton as-child :is-active="isActive">
                    <Link :href="adminUrl('/media')">
                        <Images />
                        <span>Media Library</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
