<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/vue3';
import { AlertTriangle, BookOpen, Globe, Image, Search, Shield } from 'lucide-vue-next';
import { computed } from 'vue';

const { canViewSettings, canResetSite } = useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const generalActive = computed(() => adminRelativeUrl.value.startsWith('/website-settings/general'));
const brandingActive = computed(() => adminRelativeUrl.value.startsWith('/website-settings/branding'));
const seoActive = computed(() => adminRelativeUrl.value.startsWith('/website-settings/seo'));
const readingActive = computed(() => adminRelativeUrl.value.startsWith('/website-settings/reading'));
const securityActive = computed(() => adminRelativeUrl.value.startsWith('/website-settings/security'));
const dangerActive = computed(() => adminRelativeUrl.value.startsWith('/website-settings/danger'));
</script>

<template>
    <SidebarGroup v-if="canViewSettings" class="px-2 py-0">
        <SidebarGroupLabel>Settings</SidebarGroupLabel>
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton as-child :is-active="generalActive">
                    <Link :href="adminUrl('/website-settings/general')">
                        <Globe />
                        <span>General</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
                <SidebarMenuButton as-child :is-active="brandingActive">
                    <Link :href="adminUrl('/website-settings/branding')">
                        <Image />
                        <span>Branding</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
                <SidebarMenuButton as-child :is-active="seoActive">
                    <Link :href="adminUrl('/website-settings/seo')">
                        <Search />
                        <span>SEO</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
                <SidebarMenuButton as-child :is-active="readingActive">
                    <Link :href="adminUrl('/website-settings/reading')">
                        <BookOpen />
                        <span>Reading</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
                <SidebarMenuButton as-child :is-active="securityActive">
                    <Link :href="adminUrl('/website-settings/security')">
                        <Shield />
                        <span>Security</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canResetSite">
                <SidebarMenuButton as-child :is-active="dangerActive">
                    <Link :href="adminUrl('/website-settings/danger')">
                        <AlertTriangle />
                        <span>Danger Zone</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
