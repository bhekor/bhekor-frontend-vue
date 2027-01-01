<script setup lang="ts">
import type { ThemeFileNode } from '@/lib/theme-files-api';
import { ChevronDown, ChevronRight, FileCode2, FileJson, FileText, Folder, Image } from 'lucide-vue-next';

const props = defineProps<{
    node: ThemeFileNode;
    depth: number;
    selectedPath: string;
    expanded: Record<string, boolean>;
    forceOpen: boolean;
}>();

const emit = defineEmits<{
    toggle: [path: string];
    open: [path: string];
}>();

function isOpen(path: string) {
    return props.forceOpen || props.expanded[path] === true || path === '';
}

function fileIcon(node: ThemeFileNode) {
    const ext = node.extension ?? '';
    if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) return Image;
    if (ext === 'json' || ext === 'map') return FileJson;
    if (['js', 'mjs', 'css', 'html', 'twig'].includes(ext)) return FileCode2;
    return FileText;
}

function fileTint(node: ThemeFileNode) {
    const ext = node.extension ?? '';
    if (ext === 'json') return 'text-violet-600';
    if (ext === 'css') return 'text-sky-600';
    if (ext === 'js' || ext === 'mjs') return 'text-amber-600';
    if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) return 'text-emerald-600';
    return 'text-[#6d687c]';
}
</script>

<template>
    <li>
        <button
            v-if="node.type === 'folder'"
            class="flex h-8 w-full items-center gap-1.5 rounded-md pr-1.5 text-left text-[12px] text-[#2f2a43] hover:bg-[#f6f4fb]"
            :class="depth === 0 ? 'font-semibold' : ''"
            :style="{ paddingLeft: `${6 + depth * 14}px` }"
            @click="emit('toggle', node.path)"
        >
            <component :is="isOpen(node.path) ? ChevronDown : ChevronRight" class="size-3.5 shrink-0 text-[#8a84a0]" />
            <Folder class="size-3.5 shrink-0 fill-[#f5c451] text-[#e0a825]" />
            <span class="truncate">{{ node.name }}</span>
            <ChevronDown v-if="depth === 0" class="ml-auto size-3.5 text-[#b0abbd]" :class="isOpen(node.path) ? '' : '-rotate-90'" />
        </button>
        <button
            v-else
            class="flex h-8 w-full items-center gap-1.5 rounded-md pr-1.5 text-left text-[12px]"
            :class="selectedPath === node.path ? 'bg-[#efe6ff] font-semibold text-[#5b21b6]' : 'text-[#2f2a43] hover:bg-[#f6f4fb]'"
            :style="{ paddingLeft: `${20 + depth * 14}px` }"
            @click="emit('open', node.path)"
        >
            <component :is="fileIcon(node)" class="size-3.5 shrink-0" :class="fileTint(node)" />
            <span class="truncate">{{ node.name }}</span>
            <span v-if="node.customized" class="ml-auto size-1.5 shrink-0 rounded-full bg-violet-500" title="Customized" />
        </button>
        <ul v-if="node.type === 'folder' && isOpen(node.path)" class="space-y-0.5">
            <ThemeFileTreeNode
                v-for="child in node.children ?? []"
                :key="child.path || child.name"
                :node="child"
                :depth="depth + 1"
                :selected-path="selectedPath"
                :expanded="expanded"
                :force-open="forceOpen"
                @toggle="emit('toggle', $event)"
                @open="emit('open', $event)"
            />
        </ul>
    </li>
</template>
