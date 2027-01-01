<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/vue3';
import { Boxes, LayoutTemplate, Library, Paintbrush, Palette, Plus, Puzzle } from 'lucide-vue-next';
import { computed } from 'vue';

const { canViewBuilder, canCreateBuilder, canViewTemplates, canCreateTemplates, canViewDesignSystem, canViewComponents, canViewWidgetPackages } =
    useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const isIndexActive = computed(() => adminRelativeUrl.value === '/builder' || adminRelativeUrl.value.startsWith('/builder?'));
const isCreateActive = computed(() => adminRelativeUrl.value === '/builder/create');
const isTemplatesActive = computed(() => adminRelativeUrl.value.startsWith('/builder/templates'));
const isTemplateLibraryActive = computed(() => adminRelativeUrl.value.startsWith('/builder/template-library'));
const isComponentsActive = computed(() => adminRelativeUrl.value.startsWith('/builder/components'));
const isWidgetPackagesActive = computed(() => adminRelativeUrl.value.startsWith('/builder/widget-packages'));
const isDesignSystemActive = computed(() => adminRelativeUrl.value.startsWith('/builder/design-system'));
</script>

<template>
    <SidebarGroup v-if="canViewBuilder || canViewTemplates || canViewDesignSystem || canViewComponents || canViewWidgetPackages" class="px-2 py-0">
        <SidebarGroupLabel>Design &amp; Build</SidebarGroupLabel>
        <SidebarMenu>
            <SidebarMenuItem v-if="canViewBuilder">
                <SidebarMenuButton as-child :is-active="isIndexActive">
                    <Link :href="adminUrl('/builder')">
                        <LayoutTemplate />
                        <span>Documents</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canCreateBuilder">
                <SidebarMenuButton as-child :is-active="isCreateActive">
                    <Link :href="adminUrl('/builder/create')">
                        <Plus />
                        <span>New document</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canViewTemplates">
                <SidebarMenuButton as-child :is-active="isTemplatesActive && !page.url.includes('/create')">
                    <Link :href="adminUrl('/builder/templates')">
                        <Paintbrush />
                        <span>Theme templates</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canCreateTemplates">
                <SidebarMenuButton as-child :is-active="adminRelativeUrl === '/builder/templates/create'">
                    <Link :href="adminUrl('/builder/templates/create')">
                        <Plus />
                        <span>New template</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canViewTemplates">
                <SidebarMenuButton as-child :is-active="isTemplateLibraryActive">
                    <Link :href="adminUrl('/builder/template-library')">
                        <Library />
                        <span>Template library</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canViewComponents">
                <SidebarMenuButton as-child :is-active="isComponentsActive">
                    <Link :href="adminUrl('/builder/components')">
                        <Boxes />
                        <span>Components</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canViewWidgetPackages">
                <SidebarMenuButton as-child :is-active="isWidgetPackagesActive">
                    <Link :href="adminUrl('/builder/widget-packages')">
                        <Puzzle />
                        <span>Widget packages</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem v-if="canViewDesignSystem">
                <SidebarMenuButton as-child :is-active="isDesignSystemActive">
                    <Link :href="adminUrl('/builder/design-system')">
                        <Palette />
                        <span>Design System</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
