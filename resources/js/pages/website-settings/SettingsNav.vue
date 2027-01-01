<script setup lang="ts">
import SettingsSkeleton from '@/components/website-settings/SettingsSkeleton.vue';
import { adminUrl } from '@/lib/admin-url';
import { Link } from '@inertiajs/vue3';
import { computed, ref } from 'vue';
import { categories } from './categories';
defineOptions({ inheritAttrs: false });
const props = defineProps<{ active: string; loading?: boolean }>();
const pending = ref<string>();
const layout = computed(() => {
    switch (pending.value ?? props.active) {
        case 'General':
            return 'general';
        case 'Reading':
            return 'reading';
        case 'SEO':
            return 'seo';
        default:
            return undefined;
    }
});
</script>
<template>
    <nav v-bind="$attrs" class="settings-surface grid content-start gap-1.5 rounded-[14px] bg-white p-2.5">
        <template v-for="category in categories" :key="category.name">
            <Link
                :aria-current="category.name === active ? 'page' : undefined"
                :href="adminUrl(category.href)"
                @start="pending = category.name"
                @finish="pending === category.name && (pending = undefined)"
                class="flex h-[43px] items-center gap-3 rounded-[9px] px-3 text-[14px] font-semibold transition-colors"
                :class="
                    category.name === active
                        ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] !text-white hover:from-[#8b35f2] hover:to-[#641ddb]'
                        : 'text-[#18172c] hover:bg-[#f6f1ff]'
                "
                ><component :is="category.icon" class="size-[21px] shrink-0" />{{ category.name }}</Link
            >
        </template>
    </nav>
    <SettingsSkeleton v-if="loading || pending" :layout="layout" class="tab-placeholder" />
</template>

<style>
/* Keep the existing fields mounted so a cancelled visit preserves edits. */
.settings-editor .settings-loading.tab-placeholder ~ * {
    display: none;
}
.settings-editor:has(.tab-placeholder) > footer {
    visibility: hidden;
}
@media (min-width: 1280px) {
    .settings-editor .tab-placeholder {
        grid-column: 2 / -1;
    }
}
</style>
