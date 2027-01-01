<script setup lang="ts">
import ThemeFileEditor, { type OpenThemeFile } from '@/components/themes/files/ThemeFileEditor.vue';
import ThemeFileExplorer from '@/components/themes/files/ThemeFileExplorer.vue';
import ThemeFileInfoPanel from '@/components/themes/files/ThemeFileInfoPanel.vue';
import { ApiClientError } from '@/lib/api';
import {
    compareThemeFile,
    downloadThemeFile,
    downloadThemeZip,
    getThemeFile,
    getThemeFileHistory,
    getThemeFileWorkspace,
    restoreThemeFile,
    saveThemeFile,
    searchThemeFiles,
    validateThemeFile,
    validateThemeFiles,
    type ThemeFileContents,
    type ThemeFileRevision,
    type ThemeFileSearchMatch,
    type ThemeFileWorkspace,
} from '@/lib/theme-files-api';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

const props = defineProps<{
    themeId: string;
    canUpdate: boolean;
    canExport: boolean;
}>();

const emit = defineEmits<{
    collapse: [];
    close: [];
    drafts: [files: Record<string, string>];
    dirty: [value: boolean];
}>();

const workspace = ref<ThemeFileWorkspace | null>(null);
const loading = ref(true);
const error = ref('');
const notice = ref('');
const openFiles = ref<OpenThemeFile[]>([]);
const activePath = ref('');
const meta = ref<Record<string, ThemeFileContents>>({});
const saving = ref(false);
const wordWrap = ref(true);
const fullscreen = ref(false);
const cursor = ref({ line: 1, column: 1 });
const validationLabel = ref('No issues');
const validationOk = ref(true);
const editorRef = ref<InstanceType<typeof ThemeFileEditor> | null>(null);
const explorerRef = ref<{ reveal: (path: string) => void } | null>(null);

const searchOpen = ref(false);
const searchQuery = ref('');
const searchResults = ref<ThemeFileSearchMatch[]>([]);
const historyOpen = ref(false);
const historyRows = ref<ThemeFileRevision[]>([]);
const validateOpen = ref(false);
const validateReport = ref<{ compatible: boolean; errors: Array<{ message: string }>; warnings: Array<{ message: string }> } | null>(null);
const compareOpen = ref(false);
const compareData = ref<{ original: string | null; customized: string | null } | null>(null);

let validateTimer: ReturnType<typeof setTimeout> | null = null;

const activeFile = computed(() => openFiles.value.find((file) => file.path === activePath.value) ?? null);
const activeMeta = computed(() => (activePath.value ? meta.value[activePath.value] ?? null : null));
const dirty = computed(() => openFiles.value.some((file) => file.dirty));
const drafts = computed(() => {
    const files: Record<string, string> = {};
    for (const file of openFiles.value) {
        if (file.dirty && file.text) files[file.path] = file.content;
    }
    return files;
});

watch(drafts, (files) => emit('drafts', files), { deep: true, immediate: true });
watch(dirty, (value) => emit('dirty', value), { immediate: true });

function errorMessage(err: unknown, fallback: string) {
    if (err instanceof ApiClientError) return err.fields[0]?.message || err.message;
    return err instanceof Error ? err.message : fallback;
}

async function loadWorkspace() {
    loading.value = true;
    error.value = '';
    try {
        workspace.value = await getThemeFileWorkspace(props.themeId);
        if (!activePath.value) {
            const first = findFirstFile(workspace.value.tree);
            if (first) await openFile(first);
        }
    } catch (err) {
        error.value = errorMessage(err, 'Theme files could not be loaded.');
    } finally {
        loading.value = false;
    }
}

function findFirstFile(nodes: ThemeFileWorkspace['tree']): string | null {
    for (const node of nodes) {
        if (node.type === 'file') return node.path;
        const nested = findFirstFile(node.children ?? []);
        if (nested) return nested;
    }
    return null;
}

function revealPath(path: string) {
    explorerRef.value?.reveal(path);
}

async function openFile(path: string, line?: number) {
    const existing = openFiles.value.find((file) => file.path === path);
    if (existing) {
        activePath.value = path;
        revealPath(path);
        if (line) editorRef.value?.revealLine(line);
        return;
    }
    try {
        const file = await getThemeFile(props.themeId, path);
        meta.value = { ...meta.value, [path]: file };
        openFiles.value.push({
            path: file.path,
            name: file.name,
            language: file.language,
            typeLabel: file.type_label,
            content: file.content ?? '',
            original: file.content ?? '',
            editable: file.editable,
            text: file.text,
            dirty: false,
        });
        activePath.value = path;
        revealPath(path);
        scheduleValidate();
        if (line) setTimeout(() => editorRef.value?.revealLine(line), 50);
    } catch (err) {
        notice.value = errorMessage(err, 'The file could not be opened.');
    }
}

function updateContent(path: string, content: string) {
    const file = openFiles.value.find((row) => row.path === path);
    if (!file) return;
    file.content = content;
    file.dirty = content !== file.original;
    if (path === activePath.value) scheduleValidate();
}

function scheduleValidate() {
    if (validateTimer) clearTimeout(validateTimer);
    validateTimer = setTimeout(() => void runValidate(), 400);
}

async function runValidate() {
    const file = activeFile.value;
    if (!file || !file.text) {
        validationOk.value = true;
        validationLabel.value = 'No issues';
        return;
    }
    try {
        const result = await validateThemeFile(props.themeId, file.path, file.content);
        validationOk.value = result.valid;
        validationLabel.value = result.valid
            ? result.warnings.length
                ? `${result.warnings.length} warning${result.warnings.length === 1 ? '' : 's'}`
                : 'No issues'
            : `${result.errors.length} issue${result.errors.length === 1 ? '' : 's'}`;
    } catch {
        validationOk.value = false;
        validationLabel.value = 'Validation unavailable';
    }
}

async function saveActive() {
    const file = activeFile.value;
    if (!file || !file.editable || !file.dirty || !props.canUpdate) return;
    saving.value = true;
    notice.value = '';
    try {
        const saved = await saveThemeFile(props.themeId, file.path, file.content);
        meta.value = { ...meta.value, [file.path]: saved };
        file.original = saved.content ?? file.content;
        file.content = saved.content ?? file.content;
        file.dirty = false;
        notice.value = `${file.name} saved.`;
        await loadWorkspace();
        scheduleValidate();
    } catch (err) {
        notice.value = errorMessage(err, 'The file could not be saved.');
        validationOk.value = false;
    } finally {
        saving.value = false;
    }
}

function discardActive() {
    const file = activeFile.value;
    if (!file || !file.dirty) return;
    if (!window.confirm(`Discard unsaved changes to ${file.name}?`)) return;
    file.content = file.original;
    file.dirty = false;
    scheduleValidate();
}

function closeFile(path: string) {
    const file = openFiles.value.find((row) => row.path === path);
    if (file?.dirty && !window.confirm(`${file.name} has unsaved changes. Close it anyway?`)) return;
    openFiles.value = openFiles.value.filter((row) => row.path !== path);
    if (activePath.value === path) activePath.value = openFiles.value.at(-1)?.path ?? '';
}

async function restoreActive(revision?: string) {
    const file = activeFile.value;
    if (!file || !props.canUpdate) return;
    const label = revision ? 'Restore this backup revision?' : `Restore ${file.name} from the original package file? Customized contents will be replaced.`;
    if (!window.confirm(label)) return;
    try {
        const restored = await restoreThemeFile(props.themeId, file.path, revision);
        meta.value = { ...meta.value, [file.path]: restored };
        file.content = restored.content ?? '';
        file.original = restored.content ?? '';
        file.dirty = false;
        file.editable = restored.editable;
        notice.value = `${file.name} restored.`;
        historyOpen.value = false;
        await loadWorkspace();
    } catch (err) {
        notice.value = errorMessage(err, 'The file could not be restored.');
    }
}

async function showHistory() {
    if (!activePath.value) return;
    historyRows.value = await getThemeFileHistory(props.themeId, activePath.value);
    historyOpen.value = true;
}

async function runThemeSearch() {
    searchResults.value = await searchThemeFiles(props.themeId, searchQuery.value);
}

async function runThemeValidate() {
    validateReport.value = await validateThemeFiles(props.themeId);
    validateOpen.value = true;
}

async function showCompare(path: string) {
    compareData.value = await compareThemeFile(props.themeId, path);
    compareOpen.value = true;
    await openFile(path);
}

function onKey(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void saveActive();
    }
}

function onBeforeUnload(event: BeforeUnloadEvent) {
    if (!dirty.value) return;
    event.preventDefault();
    event.returnValue = '';
}

onMounted(() => {
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onBeforeUnload);
    void loadWorkspace();
});

onUnmounted(() => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('beforeunload', onBeforeUnload);
    if (validateTimer) clearTimeout(validateTimer);
});

defineExpose({
    hasUnsavedChanges: () => dirty.value,
    confirmLeave() {
        if (!dirty.value) return true;
        return window.confirm('You have unsaved theme file changes. Leave Theme Files anyway?');
    },
});
</script>

<template>
    <div class="relative flex min-h-0 min-w-0 flex-1 overflow-hidden bg-[#f6f5fa]" :class="fullscreen ? 'fixed inset-0 z-50' : ''">
        <ThemeFileExplorer
            ref="explorerRef"
            :workspace="workspace"
            :selected-path="activePath"
            :loading="loading"
            :error="error"
            @collapse="emit('collapse')" @close="emit('close')"
            @open="openFile"
        />

        <div class="flex min-h-0 min-w-0 flex-1 flex-col">
            <div v-if="workspace?.conflicts.length" class="flex items-center gap-3 bg-[#fff6e8] px-4 py-2 text-[12px] text-[#8a4b08]">
                <span>{{ workspace.conflicts.length }} customized file{{ workspace.conflicts.length === 1 ? '' : 's' }} conflict with a theme update.</span>
                <button class="font-semibold underline" @click="showCompare(workspace.conflicts[0].path)">Compare</button>
            </div>
            <div v-if="notice" class="bg-white px-4 py-1.5 text-[12px] text-[#3b3354]">{{ notice }}</div>
            <ThemeFileEditor
                ref="editorRef"
                :files="openFiles"
                :active-path="activePath"
                :word-wrap="wordWrap"
                :fullscreen="fullscreen"
                @select="activePath = $event"
                @close="closeFile"
                @add="searchOpen = true"
                @change="updateContent"
                @cursor="(line, column) => (cursor = { line, column })"
                @wrap="wordWrap = $event"
                @language="(path, language) => { const file = openFiles.find((row) => row.path === path); if (file) file.language = language; }"
                @fullscreen="fullscreen = !fullscreen"
            />
            <div class="flex h-7 shrink-0 items-center gap-4 bg-[#16161f] px-3 text-[11px] text-white/70">
                <span>Ln {{ cursor.line }}, Col {{ cursor.column }}</span>
                <span>Spaces: 4</span>
                <span>{{ activeMeta?.encoding ?? 'UTF-8' }}</span>
                <span>{{ activeFile?.typeLabel ?? '—' }}</span>
                <span class="ml-auto flex items-center gap-1" :class="validationOk ? 'text-emerald-400' : 'text-amber-300'">
                    {{ validationLabel }}
                </span>
            </div>
        </div>

        <ThemeFileInfoPanel
            :file="activeMeta"
            :dirty="!!activeFile?.dirty"
            :saving="saving"
            :can-update="canUpdate"
            :can-export="canExport"
            @save="saveActive"
            @discard="discardActive"
            @restore="restoreActive()"
            @download="activeMeta && downloadThemeFile(themeId, activeMeta.path, activeMeta.name)"
            @history="showHistory"
            @validate="runThemeValidate"
            @search="searchOpen = true"
            @export-zip="workspace && downloadThemeZip(themeId, `${workspace.theme.package_id}-${workspace.theme.version}.zip`)"
        />

        <div v-if="searchOpen" class="absolute inset-0 z-40 grid place-items-center bg-black/30 p-6" @click.self="searchOpen = false">
            <div class="w-full max-w-xl rounded-2xl bg-white p-4 shadow-xl">
                <div class="mb-3 flex items-center justify-between">
                    <h3 class="text-sm font-bold">Search in Theme</h3>
                    <button class="text-[#8a84a0]" @click="searchOpen = false">Close</button>
                </div>
                <form class="mb-3 flex gap-2" @submit.prevent="runThemeSearch">
                    <input v-model="searchQuery" class="h-10 flex-1 rounded-lg border border-[#e6e2ee] px-3 text-sm outline-none" placeholder="Search file names and contents" />
                    <button class="rounded-lg bg-violet-600 px-4 text-sm font-semibold text-white">Search</button>
                </form>
                <div class="max-h-72 overflow-y-auto">
                    <button
                        v-for="(match, index) in searchResults"
                        :key="`${match.path}-${match.line}-${index}`"
                        class="block w-full rounded-lg px-2 py-2 text-left hover:bg-[#f7f5fb]"
                        @click="openFile(match.path, match.line ?? undefined); searchOpen = false"
                    >
                        <p class="text-[12px] font-semibold text-[#241f38]">{{ match.path }}<span v-if="match.line"> :{{ match.line }}</span></p>
                        <p class="truncate text-[11px] text-[#6d687c]">{{ match.preview }}</p>
                    </button>
                    <p v-if="searchQuery && !searchResults.length" class="px-2 py-3 text-[12px] text-[#8a84a0]">No matches found.</p>
                </div>
            </div>
        </div>

        <div v-if="historyOpen" class="absolute inset-0 z-40 grid place-items-center bg-black/30 p-6" @click.self="historyOpen = false">
            <div class="w-full max-w-lg rounded-2xl bg-white p-4 shadow-xl">
                <div class="mb-3 flex items-center justify-between">
                    <h3 class="text-sm font-bold">File History</h3>
                    <button class="text-[#8a84a0]" @click="historyOpen = false">Close</button>
                </div>
                <p v-if="!historyRows.length" class="text-[12px] text-[#8a84a0]">No backups have been recorded for this file yet.</p>
                <button
                    v-for="row in historyRows"
                    :key="row.id"
                    class="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left hover:bg-[#f7f5fb]"
                    @click="restoreActive(row.id)"
                >
                    <span class="text-[12px] font-semibold capitalize">{{ row.action }}</span>
                    <span class="text-[11px] text-[#6d687c]">{{ row.actor ?? 'System' }} · {{ row.created_at ?? '' }}</span>
                </button>
            </div>
        </div>

        <div v-if="validateOpen && validateReport" class="absolute inset-0 z-40 grid place-items-center bg-black/30 p-6" @click.self="validateOpen = false">
            <div class="w-full max-w-lg rounded-2xl bg-white p-4 shadow-xl">
                <div class="mb-3 flex items-center justify-between">
                    <h3 class="text-sm font-bold">Theme Validation</h3>
                    <button class="text-[#8a84a0]" @click="validateOpen = false">Close</button>
                </div>
                <p class="mb-2 text-[13px] font-semibold" :class="validateReport.compatible ? 'text-green-700' : 'text-red-700'">
                    {{ validateReport.compatible ? 'Theme is compatible.' : 'Theme validation found issues.' }}
                </p>
                <p v-for="issue in validateReport.errors" :key="issue.message" class="text-[12px] text-red-700">{{ issue.message }}</p>
                <p v-for="issue in validateReport.warnings" :key="issue.message" class="text-[12px] text-amber-700">{{ issue.message }}</p>
            </div>
        </div>

        <div v-if="compareOpen && compareData" class="absolute inset-0 z-40 grid place-items-center bg-black/30 p-6" @click.self="compareOpen = false">
            <div class="grid w-full max-w-5xl grid-cols-2 gap-3 rounded-2xl bg-white p-4 shadow-xl">
                <div>
                    <h3 class="mb-2 text-sm font-bold">Original package file</h3>
                    <pre class="max-h-80 overflow-auto rounded-lg bg-[#1b1b27] p-3 text-[11px] text-white">{{ compareData.original ?? 'File is not in the current package.' }}</pre>
                </div>
                <div>
                    <h3 class="mb-2 text-sm font-bold">Customized file</h3>
                    <pre class="max-h-80 overflow-auto rounded-lg bg-[#1b1b27] p-3 text-[11px] text-white">{{ compareData.customized ?? 'No customization is stored.' }}</pre>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.theme-files-scroll,
:deep(.theme-files-scroll) {
    scrollbar-width: thin;
    scrollbar-color: #d7d2e0 transparent;
}
</style>
