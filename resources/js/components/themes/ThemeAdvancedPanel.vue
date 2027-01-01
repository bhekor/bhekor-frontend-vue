<script setup lang="ts">
import CustomizerSection from '@/components/themes/CustomizerSection.vue';
import CustomizerSidebar from '@/components/themes/CustomizerSidebar.vue';
import { loadMonaco, type MonacoEditor, type MonacoModel } from '@/lib/monaco';
import { runIsolatedScript } from '@/lib/theme-script-preview';
import type { AdvancedTheme } from '@/lib/themes-api';
import { CodeXml, Hash, Info, Maximize2, Minimize2, RotateCcw, SlidersHorizontal, Wrench } from 'lucide-vue-next';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import CustomizePanelSkeleton from './CustomizePanelSkeleton.vue';

const props = defineProps<{
    theme: { name: string; version: string; is_active: boolean } | null;
    advanced: AdvancedTheme | null;
    css: string;
    baseline: { settings: Record<string, unknown>; script: string | null; enabled: boolean } | null;
    canEdit: boolean;
    busy: boolean;
    loading: boolean;
}>();
const emit = defineEmits<{ edit: [change: Partial<AdvancedTheme>]; save: []; refresh: []; collapse: []; close: [] }>();
const sections = [
    { name: 'Custom Code', icon: CodeXml },
    { name: 'Features', icon: SlidersHorizontal },
    { name: 'Developer Tools', icon: Wrench },
    { name: 'Reset', icon: RotateCcw },
];
const opened = ref('Custom Code');
const script = ref(false);
const full = ref(false);
const help = ref(false);
const host = ref<HTMLElement>();
function bindHost(el: unknown) {
    host.value = el instanceof HTMLElement ? el : undefined;
}
const bytes = (text: string) => new TextEncoder().encode(text).length;
const output = ref('');
const failure = ref('');
const cssChanged = computed(() => props.css !== (props.baseline?.settings['custom_code.css'] ?? ''));
const scriptChanged = computed(() => props.advanced?.script !== props.baseline?.script);
const dirty = computed(() => cssChanged.value || scriptChanged.value || props.advanced?.enabled !== props.baseline?.enabled);
const locked = computed(() => props.busy || (script.value ? props.advanced?.script == null : !props.canEdit));
let editor: MonacoEditor | undefined;
let models: MonacoModel[] = [];
let cancel: (() => void) | undefined;
let syncing = false;

function sync() {
    if (!editor) return;
    syncing = true;
    const model = models[script.value ? 1 : 0];
    if (model) {
        const value = script.value ? (props.advanced?.script ?? '') : props.css;
        if (model.getValue() !== value) model.setValue(value);
    }
    editor.setModel(model ?? null);
    editor.updateOptions({ readOnly: locked.value });
    syncing = false;
}
function dispose() {
    cancel?.();
    editor?.dispose();
    editor = undefined;
    models.forEach((model) => model.dispose());
    models = [];
}
onBeforeUnmount(dispose);
watch([script, () => props.advanced?.script, () => props.css, locked], sync);
watch([script, () => props.advanced?.script], () => {
    cancel?.();
    output.value = '';
});
watch(host, async (el) => {
    dispose();
    failure.value = '';
    if (!el) return;
    try {
        const m = await loadMonaco();
        if (host.value !== el) return;
        m.editor.defineTheme('branble-advanced', {
            base: 'vs-dark',
            inherit: true,
            rules: [
                { token: 'comment', foreground: '73C63F' },
                { token: 'tag', foreground: 'FFD160' },
                { token: 'attribute.name', foreground: '79FFFF' },
                { token: 'attribute.value', foreground: 'FFA8C5' },
                { token: 'number', foreground: 'FF92AE' },
                { token: 'string', foreground: 'FFA8C5' },
            ],
            colors: { 'editor.background': '#191C32', 'editorLineNumber.foreground': '#C3C5D6', 'editorLineNumber.activeForeground': '#FFFFFF' },
        });
        models = [m.editor.createModel(props.css, 'css')];
        if (props.advanced?.script != null) models.push(m.editor.createModel(props.advanced.script, 'typescript', m.Uri.parse('inmemory://advanced/theme.ts')));
        models.forEach((model) => model.updateOptions({ tabSize: 2, insertSpaces: true }));
        editor = m.editor.create(el, {
            model: null,
            theme: 'branble-advanced',
            automaticLayout: true,
            minimap: { enabled: false },
            fontSize: 13,
            colorDecorators: false,
            lineDecorationsWidth: 16,
            lineHeight: 20,
            fontFamily: 'Consolas, monospace',
            lineNumbersMinChars: 4,
            folding: false,
            wordWrap: 'on',
            scrollBeyondLastLine: false,
            renderLineHighlight: 'none',
            padding: { top: 10 },
            stickyScroll: { enabled: false },
            fixedOverflowWidgets: true,
        });
        sync();
        editor.onDidChangeModelContent(() => {
            if (!editor || syncing || locked.value) return;
            emit('edit', script.value ? { script: editor.getValue() } : { css: editor.getValue() });
        });
        editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyS, () => emit('save'));
        editor.addCommand(m.KeyMod.Alt | m.KeyCode.F11, () => (full.value = !full.value));
    } catch {
        failure.value = 'Unable to load the code editor.';
    }
});
async function preview() {
    const model = models[1];
    if (!model) return;
    cancel?.();
    output.value = 'Compiling…';
    const version = model.getVersionId();
    try {
        const m = await loadMonaco();
        const worker = await (await m.typescript.getTypeScriptWorker())(model.uri);
        const path = model.uri.toString();
        const errors = await worker.getSyntacticDiagnostics(path);
        const result = await worker.getEmitOutput(path);
        if (!script.value || model.isDisposed() || version !== model.getVersionId()) return;
        const js = result.outputFiles.find((file) => file.name.endsWith('.js'));
        if (errors.length || !js) {
            output.value = String(errors[0]?.messageText ?? 'Could not compile script.');
            return;
        }
        output.value = 'Running…';
        cancel = runIsolatedScript(js.text, (text) => (output.value = text));
    } catch (error) {
        output.value = 'Script preview unavailable. ' + String(error);
    }
}
function restore(reset: boolean) {
    if (!props.baseline) return;
    const change: Partial<AdvancedTheme> = {};
    if (props.canEdit) {
        change.css = reset ? '' : String(props.baseline.settings['custom_code.css'] ?? '');
        change.enabled = reset || props.baseline.enabled;
    }
    if (props.advanced?.script != null) change.script = reset ? '' : props.baseline.script;
    emit('edit', change);
}
</script>

<template>
    <CustomizerSidebar title="Advanced" :theme="theme" :thumbnail="advanced?.thumbnail" @collapse="emit('collapse')" @close="emit('close')">
        <template #tools>
            <button aria-label="Editor shortcuts" :aria-expanded="help" @click="help = !help"><Info :size="16" /></button>
        </template>
        <div class="space-y-2">
            <p v-if="help" class="note">Ctrl/Cmd+F to find, Ctrl/Cmd+S to save, Alt+F11 for fullscreen. Use the toolbar to change preview size.</p>
            <CustomizePanelSkeleton v-if="loading" />
            <p v-else-if="!advanced || !theme" class="note">Advanced settings could not be loaded. Reload the Customizer to retry.</p>
            <template v-else>
                <CustomizerSection
                    v-for="item in sections"
                    :key="item.name"
                    :title="item.name"
                    :icon="item.icon"
                    :expanded="opened === item.name"
                    :keep-mounted="item.name === 'Custom Code'"
                    @toggle="opened = opened === item.name ? '' : item.name"
                >
                    <div class="text-xs">
                        <template v-if="item.name === 'Custom Code'">
                            <div class="mx-1 grid grid-cols-[1fr_2fr] gap-2 text-xs font-semibold">
                                <button class="code-tab" :aria-pressed="!script" @click="script = false">
                                    <Hash :size="19" />CSS{{ cssChanged ? ' •' : '' }}
                                </button>
                                <button class="code-tab" :aria-pressed="script" @click="script = true">
                                    JavaScript / TypeScript{{ scriptChanged ? ' •' : '' }}
                                </button>
                            </div>
                            <div
                                :class="full ? 'fixed inset-0 z-[100]' : 'relative mx-1 mt-3 h-[300px] rounded-[10px]'"
                                class="overflow-hidden bg-[#191c32] text-white"
                                @keydown.esc="full = false"
                            >
                                <div :ref="bindHost" class="h-full" />
                                <p v-if="failure || (script && advanced.script === null)" class="absolute inset-0 bg-[#191c32] p-5">
                                    {{ failure || 'Theme development and update permissions are required.' }}
                                </p>
                                <button
                                    class="absolute right-3 top-2 rounded bg-[#191c32] p-1"
                                    :aria-label="full ? 'Exit fullscreen' : 'Fullscreen editor'"
                                    @click="full = !full"
                                >
                                    <component :is="full ? Minimize2 : Maximize2" :size="19" />
                                </button>
                            </div>
                            <div class="note flex gap-2">
                                <Info class="mt-0.5 shrink-0" :size="17" />
                                <div>
                                    <p v-if="script">
                                        Saved scripts remain drafts pending approval and deployment. Isolated preview supports console output without
                                        DOM or network access.
                                    </p>
                                    <p v-else>
                                        {{
                                            advanced.enabled
                                                ? 'Add custom CSS to override or extend your theme styles. Changes are previewed live until you save.'
                                                : 'Custom CSS is disabled. Enable it under Features to preview styles.'
                                        }}
                                    </p>
                                    <strong>{{ dirty ? 'Unsaved changes' : 'Saved' }}{{ !script && !canEdit ? ' · Read only' : '' }}</strong>
                                </div>
                            </div>
                            <div v-if="script && advanced.script !== null" class="p-3">
                                <button class="action" :disabled="!advanced.script || busy" @click="preview">Run isolated preview</button>
                                <pre v-if="output" class="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-all">{{ output }}</pre>
                            </div>
                        </template>
                        <div v-else-if="item.name === 'Features'" class="px-2">
                            <label class="flex items-center gap-2"
                                ><input
                                    type="checkbox"
                                    class="accent-violet-700"
                                    :checked="advanced.enabled"
                                    :disabled="busy || !canEdit"
                                    @change="emit('edit', { enabled: !advanced.enabled })"
                                />Apply this theme’s custom CSS</label
                            >
                        </div>
                        <div v-else-if="item.name === 'Developer Tools'" class="space-y-2 px-2">
                            <p>CSS size · {{ bytes(css) }} / 51,200 bytes</p>
                            <p v-if="advanced.script !== null">
                                Script draft · {{ bytes(advanced.script) }} / 51,200 bytes
                            </p>
                            <button class="action" @click="emit('refresh')">Reload theme preview</button>
                        </div>
                        <div v-else class="space-y-3 px-2">
                            <p>Clear editable code and restore defaults. Save Changes to apply the reset.</p>
                            <button class="action mr-3" :disabled="busy || (!canEdit && advanced.script === null)" @click="restore(true)">
                                Reset Advanced
                            </button>
                            <button class="action" :disabled="busy || !dirty" @click="restore(false)">Discard edits</button>
                        </div>
                    </div>
                </CustomizerSection>
            </template>
        </div>
    </CustomizerSidebar>
</template>
<style scoped>
.code-tab {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
    background: #eeedf5;
    color: #443c59;
    border-radius: 9px;
}
.code-tab[aria-pressed='false']:hover {
    background: #e6dffa;
}
.code-tab:focus-visible {
    outline: 2px solid #7c3aed;
    outline-offset: 2px;
}
.code-tab[aria-pressed='true'] {
    background: linear-gradient(#8539ff, #5700ed);
    color: white;
}
.note {
    margin-top: 9px;
    padding: 9px;
    background: #f8f8ff;
    color: #27285a;
    font-size: 12px;
    line-height: 18px;
    border-radius: 10px;
}
.action {
    color: #5b21b6;
    font-weight: 600;
}
.action:disabled {
    opacity: 0.45;
}
</style>
