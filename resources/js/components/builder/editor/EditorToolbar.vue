<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { EditorCenterMode, SaveStatus } from '@/composables/useBuilderEditor';
import { adminUrl } from '@/lib/admin-url';
import type { BuilderViewport } from '@/types/builder-document';
import { Link } from '@inertiajs/vue3';
import { ArrowLeft, Eye, LayoutTemplate, Monitor, Redo2, Save, Smartphone, Tablet, Undo2 } from 'lucide-vue-next';

defineProps<{
    title: string;
    saveStatus: SaveStatus;
    canSave: boolean;
    canUndo: boolean;
    canRedo: boolean;
    viewport: BuilderViewport;
    centerMode: EditorCenterMode;
}>();

const emit = defineEmits<{
    'update:title': [value: string];
    'update:viewport': [value: BuilderViewport];
    'update:centerMode': [value: EditorCenterMode];
    save: [];
    undo: [];
    redo: [];
}>();

function statusLabel(status: SaveStatus): string {
    switch (status) {
        case 'dirty':
            return 'Unsaved changes';
        case 'saving':
            return 'Saving…';
        case 'saved':
            return 'Saved';
        case 'error':
            return 'Save failed';
        default:
            return 'Up to date';
    }
}
</script>

<template>
    <header class="flex h-14 shrink-0 items-center gap-3 border-b border-sidebar-border/70 bg-background px-3">
        <Button variant="ghost" size="sm" as-child>
            <Link :href="adminUrl('/builder')">
                <ArrowLeft class="size-4" />
                Documents
            </Link>
        </Button>

        <div class="flex min-w-0 flex-1 items-center gap-2">
            <LayoutTemplate class="size-4 shrink-0 text-muted-foreground" />
            <Input class="h-8 max-w-xs" :model-value="title" @update:model-value="emit('update:title', String($event))" />
            <span class="hidden text-xs text-muted-foreground sm:inline">{{ statusLabel(saveStatus) }}</span>
        </div>

        <div class="flex items-center gap-1 rounded-md border border-sidebar-border/70 p-0.5">
            <Button
                variant="ghost"
                size="sm"
                class="h-8 px-2"
                :class="viewport === 'desktop' ? 'bg-muted' : ''"
                title="Desktop"
                @click="emit('update:viewport', 'desktop')"
            >
                <Monitor class="size-4" />
            </Button>
            <Button
                variant="ghost"
                size="sm"
                class="h-8 px-2"
                :class="viewport === 'tablet' ? 'bg-muted' : ''"
                title="Tablet (≤1024px)"
                @click="emit('update:viewport', 'tablet')"
            >
                <Tablet class="size-4" />
            </Button>
            <Button
                variant="ghost"
                size="sm"
                class="h-8 px-2"
                :class="viewport === 'mobile' ? 'bg-muted' : ''"
                title="Mobile (≤767px)"
                @click="emit('update:viewport', 'mobile')"
            >
                <Smartphone class="size-4" />
            </Button>
        </div>

        <div class="flex items-center gap-1">
            <Button variant="ghost" size="sm" :disabled="!canUndo" title="Undo" @click="emit('undo')">
                <Undo2 class="size-4" />
            </Button>
            <Button variant="ghost" size="sm" :disabled="!canRedo" title="Redo" @click="emit('redo')">
                <Redo2 class="size-4" />
            </Button>
            <Button
                variant="ghost"
                size="sm"
                :class="centerMode === 'preview' ? 'bg-muted' : ''"
                title="Preview"
                @click="emit('update:centerMode', centerMode === 'preview' ? 'canvas' : 'preview')"
            >
                <Eye class="size-4" />
                Preview
            </Button>
            <Button size="sm" :disabled="!canSave || saveStatus === 'saving'" @click="emit('save')">
                <Save class="size-4" />
                Save
            </Button>
        </div>
    </header>
</template>
