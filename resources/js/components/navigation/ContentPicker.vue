<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listContents } from '@/lib/content-api';
import type { ContentItem } from '@/types/content';
import { onMounted, ref, watch } from 'vue';

const props = defineProps<{
    modelValue: string | null;
    disabled?: boolean;
}>();

const emit = defineEmits<{
    'update:modelValue': [value: string | null];
    select: [content: ContentItem];
}>();

const q = ref('');
const results = ref<ContentItem[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const selectedLabel = ref<string | null>(null);

async function search() {
    loading.value = true;
    error.value = null;
    try {
        const result = await listContents({ q: q.value || undefined, per_page: 10, sort: '-updated_at' });
        results.value = result.items;
    } catch {
        error.value = 'Unable to search content.';
        results.value = [];
    } finally {
        loading.value = false;
    }
}

function choose(item: ContentItem) {
    selectedLabel.value = item.title;
    emit('update:modelValue', item.id);
    emit('select', item);
}

watch(
    () => props.modelValue,
    (value) => {
        if (!value) {
            selectedLabel.value = null;
        }
    },
);

onMounted(search);
</script>

<template>
    <div class="space-y-3">
        <div class="flex flex-col gap-2 sm:flex-row">
            <Input v-model="q" class="flex-1" placeholder="Search content…" :disabled="disabled" @keyup.enter="search" />
            <Button type="button" variant="secondary" :disabled="disabled || loading" @click="search">
                {{ loading ? 'Searching…' : 'Search' }}
            </Button>
        </div>
        <p v-if="selectedLabel" class="text-sm text-muted-foreground">
            Selected: <span class="font-medium text-foreground">{{ selectedLabel }}</span>
        </p>
        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
        <ul class="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-sidebar-border/70 p-2 dark:border-sidebar-border">
            <li v-for="item in results" :key="item.id">
                <button
                    type="button"
                    class="flex w-full flex-col rounded-md px-2 py-1.5 text-left hover:bg-muted/50"
                    :class="modelValue === item.id ? 'bg-muted' : ''"
                    :disabled="disabled"
                    @click="choose(item)"
                >
                    <span class="text-sm font-medium">{{ item.title }}</span>
                    <span class="text-xs text-muted-foreground">
                        <code>{{ item.slug }}</code> · {{ item.status }}
                    </span>
                </button>
            </li>
            <li v-if="!loading && results.length === 0" class="px-2 py-3 text-sm text-muted-foreground">No content found.</li>
        </ul>
    </div>
</template>
