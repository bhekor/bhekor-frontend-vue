<script setup lang="ts">
import AppContent from '@/components/AppContent.vue';
import AppShell from '@/components/AppShell.vue';
import AppSidebar from '@/components/AppSidebar.vue';
import DashboardTopbar from '@/components/DashboardTopbar.vue';
import DashboardBreadcrumbs from '@/components/DashboardBreadcrumbs.vue';
import type { BreadcrumbItemType, SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/vue3';
import { computed } from 'vue';

interface Props {
    breadcrumbs?: BreadcrumbItemType[];
}

withDefaults(defineProps<Props>(), {
    breadcrumbs: () => [],
});

const page = usePage<SharedData>();
const faviconUrl = computed(() => page.props.cms?.favicon_url || '');
</script>

<template>
    <Head>
        <link v-if="faviconUrl" head-key="site-favicon" rel="icon" :href="faviconUrl" />
    </Head>
    <AppShell variant="sidebar">
        <AppSidebar />
        <AppContent variant="sidebar" class="admin-dashboard-canvas min-w-0">
            <DashboardTopbar />
            <DashboardBreadcrumbs v-if="breadcrumbs.length" :breadcrumbs="breadcrumbs" />
            <slot />
        </AppContent>
    </AppShell>
</template>
