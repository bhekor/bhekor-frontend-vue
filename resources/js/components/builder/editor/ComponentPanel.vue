<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiClientError } from '@/lib/api';
import { listBuilderComponents } from '@/lib/builder-components-api';
import type { BuilderComponent } from '@/types/builder-components';
import { onMounted, ref, watch } from 'vue';

defineProps<{
    disabled?: boolean;
}>();

const emit = defineEmits<{
    insert: [componentId: string];
}>();

const items = ref<BuilderComponent[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const search = ref('');
const category = ref('');

const categories = [
    { value: '', label: 'All categories' },
    { value: 'section', label: 'Section' },
    { value: 'container', label: 'Container' },
    { value: 'content_block', label: 'Content block' },
    { value: 'reusable_layout', label: 'Reusable layout' },
    { value: 'custom', label: 'Custom' },
];

async function load() {
    loading.value = true;
    error.value = null;
    try {
        const result = await listBuilderComponents({
            q: search.value || undefined,
            category: category.value || undefined,
            publishedOnly: true,
            perPage: 50,
        });
        items.value = result.items;
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to load components.';
    } finally {
        loading.value = false;
    }
}

watch(category, () => {
    void load();
});

onMounted(() => {
    void load();
});
</script>

<template>
    <div class="space-y-3 p-3">
        <p class="text-xs text-muted-foreground">
            Insert published reusable components as snapshots. Updating a library component does not change pages already using it.
        </p>
        <Input v-model="search" placeholder="Search components" class="h-8" @keyup.enter="load" />
        <select v-model="category" class="h-8 w-full rounded-md border bg-background px-2 text-sm">
            <option v-for="option in categories" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
        <Button size="sm" variant="secondary" class="w-full" @click="load">Search</Button>

        <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
        <p v-else-if="loading" class="text-xs text-muted-foreground">Loading…</p>
        <p v-else-if="items.length === 0" class="text-xs text-muted-foreground">No published components found.</p>

        <ul v-else class="space-y-2">
            <li v-for="item in items" :key="item.id" class="rounded-lg border border-sidebar-border/70 bg-background p-2.5">
                <div class="flex items-start justify-between gap-2">
                    <div>
                        <p class="text-sm font-medium">{{ item.name }}</p>
                        <p class="mt-0.5 text-xs text-muted-foreground">{{ item.category }} · v{{ item.current_version }}</p>
                    </div>
                    <Button size="sm" variant="outline" :disabled="disabled" @click="emit('insert', item.id)">Insert</Button>
                </div>
                <p v-if="item.description" class="mt-2 line-clamp-2 text-xs text-muted-foreground">{{ item.description }}</p>
            </li>
        </ul>
    </div>
</template>
