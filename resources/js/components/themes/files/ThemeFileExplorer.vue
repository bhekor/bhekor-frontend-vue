<script setup lang="ts">
import CustomizerSidebar from '@/components/themes/CustomizerSidebar.vue';
import ThemeFileTreeNode from '@/components/themes/files/ThemeFileTreeNode.vue';
import type { ThemeFileNode, ThemeFileWorkspace } from '@/lib/theme-files-api';
import { Search } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

const props = defineProps<{
    workspace: ThemeFileWorkspace | null;
    selectedPath: string;
    loading: boolean;
    error: string;
}>();

const emit = defineEmits<{
    collapse: [];
    close: [];
    open: [path: string];
}>();

defineExpose({
    reveal(path: string) {
        const parts = path.split('/');
        const next: Record<string, boolean> = { ...expanded.value, '': true };
        let built = '';
        for (const part of parts.slice(0, -1)) {
            built = built ? `${built}/${part}` : part;
            next[built] = true;
        }
        expanded.value = next;
    },
});

const query = ref('');
const expanded = ref<Record<string, boolean>>({ '': true });

watch(
    () => props.workspace?.tree?.[0]?.path,
    () => {
        expanded.value = { ...expanded.value, '': true };
    },
);

function matches(node: ThemeFileNode, needle: string): boolean {
    if (!needle) return true;
    if (node.name.toLowerCase().includes(needle) || node.path.toLowerCase().includes(needle)) return true;
    return (node.children ?? []).some((child) => matches(child, needle));
}

const visibleTree = computed(() => {
    const needle = query.value.trim().toLowerCase();
    const filter = (nodes: ThemeFileNode[]): ThemeFileNode[] =>
        nodes
            .filter((node) => matches(node, needle))
            .map((node) => ({
                ...node,
                children: node.children ? filter(node.children) : undefined,
            }));
    return filter(props.workspace?.tree ?? []);
});

function toggle(path: string) {
    expanded.value = { ...expanded.value, [path]: !isOpen(path) };
}

function isOpen(path: string) {
    return query.value.trim() !== '' || expanded.value[path] === true || path === '';
}
</script>

<template>
    <CustomizerSidebar title="Theme Files" :theme="workspace?.theme" :thumbnail="workspace?.theme.thumbnail_url" @collapse="emit('collapse')" @close="emit('close')">
        <label class="sticky top-0 z-10 mb-2 block bg-white">
            <Search class="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-[#9a94aa]" />
            <input
                v-model="query"
                class="h-9 w-full rounded-lg border border-[#e6e2ee] bg-white pl-8 pr-3 text-[12px] outline-none focus:border-violet-300"
                placeholder="Search files..."
            />
        </label>

        <div class="pb-3">
            <p v-if="loading" class="px-2 py-3 text-[12px] text-[#6d687c]">Loading theme files…</p>
            <p v-else-if="error" class="mx-1 rounded-lg bg-red-50 px-2 py-2 text-[12px] text-red-700">{{ error }}</p>
            <p v-else-if="!visibleTree.length" class="px-2 py-3 text-[12px] text-[#6d687c]">No files match this search.</p>
            <ul v-else class="space-y-0.5">
                <ThemeFileTreeNode
                    v-for="node in visibleTree"
                    :key="node.path || node.name"
                    :node="node"
                    :depth="0"
                    :selected-path="selectedPath"
                    :expanded="expanded"
                    :force-open="query.trim() !== ''"
                    @toggle="toggle"
                    @open="emit('open', $event)"
                />
            </ul>
        </div>
    </CustomizerSidebar>
</template>
