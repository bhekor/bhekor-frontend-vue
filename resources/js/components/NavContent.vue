<script setup lang="ts">
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl, stripAdminPath } from '@/lib/admin-url';
import { listContentTypes } from '@/lib/content-api';
import type { SharedData } from '@/types';
import type { ContentType } from '@/types/content';
import { Link, usePage } from '@inertiajs/vue3';
import { FileText, Files, Menu, Newspaper } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';

const { canViewContent, canViewNavigation, canManageContentFields, canManageContentTypes } = useCmsPermissions();
const page = usePage<SharedData>();

const adminRelativeUrl = computed(() => stripAdminPath(page.url));

const types = ref<ContentType[]>([]);
const loadError = ref(false);
const loading = ref(false);

const iconFor = (key: string) => {
    if (key === 'post') {
        return Newspaper;
    }
    if (key === 'page') {
        return FileText;
    }
    return Files;
};

const sortedTypes = computed(() =>
    [...types.value].sort((a, b) => {
        const order = (key: string) => (key === 'post' ? 0 : key === 'page' ? 1 : 2);
        const byBuiltIn = order(a.key) - order(b.key);
        return byBuiltIn !== 0 ? byBuiltIn : a.name.localeCompare(b.name);
    }),
);

const currentType = computed(() => {
    const url = new URL(page.url, window.location.origin);
    return url.searchParams.get('type') ?? '';
});

const isContentIndex = computed(() => adminRelativeUrl.value === '/content' || adminRelativeUrl.value.startsWith('/content?'));

const isAllActive = computed(() => isContentIndex.value && !currentType.value);

const isTypeActive = (key: string) => isContentIndex.value && currentType.value === key;

const isNavigationActive = computed(() => adminRelativeUrl.value === '/navigation' || adminRelativeUrl.value.startsWith('/navigation/'));

const showContentGroup = computed(() => canViewContent.value || canViewNavigation.value);

onMounted(async () => {
    if (!canViewContent.value) {
        return;
    }

    loading.value = true;
    try {
        types.value = (await listContentTypes()).filter((type) => type.is_enabled && (type.settings?.show_in_admin ?? true));
    } catch {
        loadError.value = true;
    } finally {
        loading.value = false;
    }
});
</script>

<template>
    <SidebarGroup v-if="showContentGroup" class="px-2 py-0">
        <SidebarGroupLabel>Content</SidebarGroupLabel>
        <SidebarMenu>
            <template v-if="canViewContent">
                <SidebarMenuItem>
                    <SidebarMenuButton as-child :is-active="isAllActive">
                        <Link :href="adminUrl('/content')">
                            <Files />
                            <span>All Content</span>
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem v-for="type in sortedTypes" :key="type.key">
                    <SidebarMenuButton as-child :is-active="isTypeActive(type.key)">
                        <Link :href="adminUrl(`/content?type=${encodeURIComponent(type.key)}`)">
                            <component :is="iconFor(type.key)" />
                            <span>{{ type.name }}</span>
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem v-if="canManageContentTypes || canManageContentFields">
                    <SidebarMenuButton as-child :is-active="adminRelativeUrl === '/content-types' || adminRelativeUrl.startsWith('/content-types/')">
                        <Link :href="adminUrl('/content-types')">
                            <Files />
                            <span>Content types</span>
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem v-if="loading && sortedTypes.length === 0">
                    <span class="px-2 text-xs text-muted-foreground">Loading types…</span>
                </SidebarMenuItem>

                <SidebarMenuItem v-else-if="loadError && sortedTypes.length === 0">
                    <span class="px-2 text-xs text-muted-foreground">Types unavailable</span>
                </SidebarMenuItem>
            </template>

            <SidebarMenuItem v-if="canViewNavigation">
                <SidebarMenuButton as-child :is-active="isNavigationActive">
                    <Link :href="adminUrl('/navigation')">
                        <Menu />
                        <span>Navigation</span>
                    </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    </SidebarGroup>
</template>
