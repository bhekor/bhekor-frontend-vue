<script setup lang="ts">
import type { ThemeFileContents } from '@/lib/theme-files-api';
import { Check, Download, FileText, History, Pencil, RotateCcw, Search, ShieldCheck, X } from 'lucide-vue-next';

defineProps<{
    file: ThemeFileContents | null;
    dirty: boolean;
    saving: boolean;
    canUpdate: boolean;
    canExport: boolean;
}>();

const emit = defineEmits<{
    save: [];
    discard: [];
    restore: [];
    download: [];
    history: [];
    validate: [];
    search: [];
    exportZip: [];
}>();

function formatSize(size: number) {
    if (size < 1024) return `${size} B`;
    const kb = size / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB (${size.toLocaleString()} bytes)`;
    return `${(kb / 1024).toFixed(1)} MB (${size.toLocaleString()} bytes)`;
}

function formatDate(value: string | undefined) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
</script>

<template>
    <aside class="flex h-full w-[272px] shrink-0 flex-col overflow-hidden border-l border-[#eceaf2] bg-white">
        <div class="theme-files-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <div class="mb-5">
                <div class="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1b1730]">
                    <FileText class="size-4 text-violet-600" />
                    File Information
                </div>
                <dl v-if="file" class="space-y-2.5 text-[12px]">
                    <div class="flex justify-between gap-3"><dt class="text-[#8a84a0]">Name</dt><dd class="truncate font-medium text-[#241f38]">{{ file.name }}</dd></div>
                    <div class="flex justify-between gap-3"><dt class="text-[#8a84a0]">Path</dt><dd class="truncate font-medium text-[#241f38]" :title="file.path">{{ file.path }}</dd></div>
                    <div class="flex justify-between gap-3"><dt class="text-[#8a84a0]">Type</dt><dd class="font-medium text-[#241f38]">{{ file.type_label }}</dd></div>
                    <div class="flex justify-between gap-3"><dt class="text-[#8a84a0]">Size</dt><dd class="font-medium text-[#241f38]">{{ formatSize(file.size) }}</dd></div>
                    <div class="flex justify-between gap-3"><dt class="text-[#8a84a0]">Modified</dt><dd class="text-right font-medium text-[#241f38]">{{ formatDate(file.modified_at) }}</dd></div>
                    <div class="flex justify-between gap-3"><dt class="text-[#8a84a0]">Theme</dt><dd class="truncate font-medium text-[#241f38]">{{ file.theme.name }} v{{ file.theme.version }}</dd></div>
                    <div>
                        <span
                            class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold"
                            :class="file.editable ? 'bg-[#e8f8ee] text-green-800' : 'bg-[#f4f2f8] text-[#6d687c]'"
                        >
                            <Pencil class="size-3" />
                            {{ file.editable ? 'Editable' : 'Read-only' }}
                        </span>
                        <p v-if="file.customized" class="mt-2 text-[11px] text-violet-700">Customized copy. The original package file is unchanged.</p>
                        <p v-else-if="file.readonly_reason" class="mt-2 text-[11px] leading-4 text-[#8a84a0]">{{ file.readonly_reason }}</p>
                    </div>
                </dl>
                <p v-else class="text-[12px] text-[#8a84a0]">Select a file to inspect its details.</p>
            </div>

            <div class="mb-5">
                <div class="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1b1730]">
                    <FileText class="size-4 text-violet-600" />
                    File Actions
                </div>
                <button
                    class="mb-2 flex h-10 w-full items-center gap-2 rounded-lg bg-gradient-to-r from-[#7f25f2] to-[#5910d8] px-3 text-[13px] font-semibold text-white disabled:opacity-60"
                    :disabled="!file || !file.editable || saving || !canUpdate"
                    @click="emit('save')"
                >
                    <FileText class="size-4" />
                    <span>{{ saving ? 'Saving…' : 'Save Changes' }}</span>
                    <span class="ml-auto text-[11px] font-medium text-white/80">Ctrl + S</span>
                </button>
                <button class="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40" :disabled="!file || !dirty" @click="emit('discard')">
                    <X class="size-4 text-[#6d687c]" />Discard Changes
                </button>
                <button class="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40" :disabled="!file || !canUpdate" @click="emit('restore')">
                    <RotateCcw class="size-4 text-[#6d687c]" />Restore from Backup
                </button>
                <button class="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40" :disabled="!file" @click="emit('download')">
                    <Download class="size-4 text-[#6d687c]" />Download File
                </button>
                <button class="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40" :disabled="!file" @click="emit('history')">
                    <History class="size-4 text-[#6d687c]" />View File History
                </button>
            </div>

            <div>
                <div class="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1b1730]">
                    <span class="text-violet-600">▣</span>
                    Theme Tools
                </div>
                <button class="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb]" @click="emit('validate')">
                    <ShieldCheck class="size-4 text-[#6d687c]" />Validate Theme
                </button>
                <button class="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb]" @click="emit('search')">
                    <Search class="size-4 text-[#6d687c]" />Search in Theme
                </button>
                <button class="flex h-9 w-full items-center gap-2 rounded-md px-1 text-[13px] text-[#2d2840] hover:bg-[#f7f5fb] disabled:opacity-40" :disabled="!canExport" @click="emit('exportZip')">
                    <Download class="size-4 text-[#6d687c]" />Download Theme ZIP
                </button>
            </div>
        </div>
        <p v-if="file && !canUpdate" class="border-t border-[#f0edf5] px-4 py-2 text-[11px] text-[#8a84a0]">
            <Check class="mr-1 inline size-3" />You can view files. Saving requires theme update permission.
        </p>
    </aside>
</template>
