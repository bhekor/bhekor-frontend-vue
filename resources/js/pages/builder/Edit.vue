<script setup lang="ts">
import { unavailableWidgets } from "@/lib/builder-document";
import BrandIcon from '@/components/BrandIcon.vue';
import { useDeveloperMode } from '@/composables/useDeveloperMode';

import AppContent from '@/components/AppContent.vue';
import AppShell from '@/components/AppShell.vue';
import ThemeAgentPanel from '@/components/themes/ThemeAgentPanel.vue';
import ComponentPanel from '@/components/builder/editor/ComponentPanel.vue';
import EditorCanvas from '@/components/builder/editor/EditorCanvas.vue';
import NavigatorPanel from '@/components/builder/editor/NavigatorPanel.vue';
import SettingsPanel from '@/components/builder/editor/SettingsPanel.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useBuilderEditor } from '@/composables/useBuilderEditor';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import { adminUrl } from '@/lib/admin-url';
import { linkBuilderPage, createBuilderPagePreview, getBuilderDocument, listBuilderDocuments, listBuilderRevisions, restoreBuilderRevision } from '@/lib/builder-api';
import { findParent } from '@/lib/builder-document';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BuilderDocument, BuilderDocumentRevision } from '@/types/builder';
import type { BuilderElement } from '@/types/builder-document';
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowRight,
    Box,
    ChevronDown,
    Eye,
    FileImage,
    Globe,
    Grid2X2,
    Home as HouseIcon,
    Layers3,
    Library,
    Monitor,
    MoreHorizontal as MoreHorizontalIcon,
    MousePointer2,
    Puzzle,
    Redo2,
    Save,
    Search,
    Settings,
    Smartphone,
    Sparkles,
    Tablet,
    Type,
    Undo2,
    WandSparkles,
    X,
} from 'lucide-vue-next';
import { computed, onMounted, reactive, ref, watch } from 'vue';

const developerMode = useDeveloperMode();
const props = defineProps<{
    documentId: string;
}>();

const { canPublishContent, canCreateContent, canViewContent, canPublishBuilder, canRestoreBuilderRevisions, canViewBuilder, canUpdateBuilder, canCreateComponents } = useCmsPermissions();

const editor = useBuilderEditor(props.documentId);
const missingWidgets = computed(() => unavailableWidgets(editor.document.value?.root, editor.widgets.value));
useUnsavedChanges(editor.isDirty);
const pageId = ref<string | null>();
watch(editor.record, (record) => {
    if (record?.page_id !== undefined) pageId.value = record.page_id;
});
async function linkPage() {
    const live = editor.record.value?.status === 'published';
    const message = live ? 'Create and publish a new CMS page for this published layout?' : 'Create a draft CMS page linked to this layout?';
    if (editor.isDirty.value || !confirm(message)) return;
    try {
        const linked = await linkBuilderPage(props.documentId, live);
        window.location.assign(adminUrl('/content/' + linked.meta.content_id + '/edit'));
    } catch (err) {
        notifyApiError(err, { fallback: 'Unable to link this layout.' });
    }
}

const readOnly = computed(
    () => !canUpdateBuilder.value || editor.publishing.value || (editor.record.value?.status === 'published' && !canPublishBuilder.value),
);
const showSaveComponent = ref(false);
const savingComponent = ref(false);
const inspectorTab = ref<'content' | 'style' | 'advanced'>('style');
const workspaceTab = ref<'widgets' | 'globals'>('widgets');
const activeRail = ref('elements');
const widgetSearch = ref('');
const saveForm = reactive({
    name: '',
    category: 'section',
    description: '',
});

onMounted(() => {
    if (!canViewBuilder.value) {
        editor.forbidden.value = true;
        editor.loading.value = false;
        return;
    }
    void editor.load();
});

function openSaveComponent() {
    saveForm.name = editor.selectedElement.value?.type?.split('.').pop() || 'Component';
    saveForm.category = 'section';
    saveForm.description = '';
    showSaveComponent.value = true;
}

async function submitSaveComponent() {
    if (!canCreateComponents.value) {
        return;
    }
    savingComponent.value = true;
    const ok = await editor.saveSelectionAsComponent({
        name: saveForm.name,
        category: saveForm.category,
        description: saveForm.description || undefined,
    });
    savingComponent.value = false;
    if (ok) {
        showSaveComponent.value = false;
    }
}

const collapsed = ref(false);
const panelWidth = computed(() => {
    if (collapsed.value) return '0px';
    return activeRail.value === 'agent' ? 'clamp(260px, 28vw, 336px)' : '260px';
});
const previewing = ref(false);
const revisions = ref<BuilderDocumentRevision[]>([]);
const historyOpen = ref(false);

async function openPagePreview() {
    if (!editor.document.value || previewing.value) {
        return;
    }
    const win = window.open('about:blank', '_blank');
    previewing.value = true;
    try {
        const payload = {
            ...editor.document.value,
            title: editor.title.value || editor.document.value.title,
        };
        const session = await createBuilderPagePreview(props.documentId, {
            document: payload as unknown as Record<string, unknown>,
            title: editor.title.value || editor.document.value.title,
        });
        const opened = win && !win.closed ? win : window.open(session.preview_path, '_blank');
        if (opened) {
            if (opened === win) {
                opened.location.replace(session.preview_path);
            }
        } else {
            toast.error('Allow pop-ups to preview the full page in a new tab.');
        }
    } catch (err) {
        win?.close();
        notifyApiError(err, { fallback: 'Unable to open page preview.' });
    } finally {
        previewing.value = false;
    }
}
async function history() {
    historyOpen.value = !historyOpen.value;
    if (!historyOpen.value) return;
    try {
        revisions.value = (await listBuilderRevisions(props.documentId, { per_page: 100 })).items;
    } catch (err) {
        notifyApiError(err, { fallback: 'Cannot load revisions.' });
    }
}
async function restore(id: string) {
    if (editor.isDirty.value || !confirm(pageId.value ? 'Restore the page content and layout while keeping its current publication status?' : 'Restore this revision, including its publication status?')) return;
    editor.loading.value = true;
    try {
        await restoreBuilderRevision(props.documentId, id, editor.record.value?.revision_number);
        historyOpen.value = false;
        await editor.load();
    } catch (err) {
        notifyApiError(err, { fallback: 'Restore failed.' });
    } finally {
        editor.loading.value = false;
    }
}
const trail = computed(() => {
    const root = editor.document.value?.root;
    const nodes = [];
    let node = editor.selectedElement.value;
    while (node && root) {
        nodes.unshift(node);
        node = findParent(root, node.id);
    }
    return nodes;
});
const templates = ref<BuilderDocument[]>([]);
watch(activeRail, async (tab) => {
    if (tab !== 'templates') return;
    try {
        templates.value = (await listBuilderDocuments({ type: 'template', per_page: 100 })).items.filter((t) => t.id !== props.documentId);
    } catch (err) {
        notifyApiError(err, { fallback: 'Unable to load templates.' });
    }
});
async function insertTemplate(id: string) {
    try {
        const template = await getBuilderDocument(id);
        if (template.document.root && !readOnly.value) editor.insertSnapshot(template.document.root as BuilderElement);
    } catch (err) {
        notifyApiError(err, { fallback: 'Unable to insert template.' });
    }
}
const groups = computed(() => {
    const all = editor.widgets.value;
    const layout = [
        ...all.filter((w) => ['core.container', 'core.grid'].includes(w.type)),
        { name: 'Section', type: 'section' },
        { name: 'Columns', type: 'columns' },
    ];
    return [
        { name: 'Basic', items: all.filter((w) => w.category === 'basic') },
        { name: 'Layout', items: layout },
        { name: 'Content', items: all.filter((w) => w.category !== 'basic' && !layout.some((x) => x.type === w.type)) },
    ]
        .map((g) => ({ ...g, items: g.items.filter((w) => w.name.toLowerCase().includes(widgetSearch.value.toLowerCase())) }))
        .filter((g) => g.items.length);
});
</script>

<template>
    <Head :title="`Page Builder — ${editor.title.value || 'Homepage'}`" />
    <AppShell variant="header">
        <AppContent class="!m-0 !max-w-none !gap-0 !rounded-none">
            <div class="builder-workspace relative flex h-[100dvh] min-h-[680px] flex-col overflow-hidden bg-[#f7f6fa] text-[#17152b]">
                <div v-if="editor.forbidden.value" class="m-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                    You do not have permission to view this Builder document.
                </div>
                <div v-else-if="editor.loading.value" class="flex-1 animate-pulse bg-[#f1eff6]" />
                <div v-else-if="!editor.document.value">{{ editor.error.value }}</div>
                <template v-else-if="editor.document.value">
                    <p v-if="missingWidgets.length" role="alert" class="bg-amber-50 px-4 py-2 text-sm text-amber-950">
                        Some widgets are unavailable. Their data is retained, but saving may require their packages. {{ missingWidgets.join(', ') }}
                    </p>
                    <header class="editor-topbar flex h-[56px] shrink-0 items-center gap-2 bg-[#17132b] px-3 lg:gap-4 lg:px-5 text-white shadow-md">
                        <Link
                            :href="adminUrl('/dashboard')"
                            aria-label="Dashboard"
                        >
                            <BrandIcon class="size-8 rounded-[8px]" />
                        </Link>
                        <b class="hidden text-[16px] sm:block">Branble CMS</b><span class="h-6 border-l border-white/20" /><strong class="text-[14px]"
                            >Page Builder</strong
                        >
                        <Link
                            v-if="canViewContent && pageId"
                            :href="adminUrl('/content/' + pageId + '/edit')"
                            class="text-xs font-medium hover:underline"
                        >Edit with Content Editor</Link>
                        <button
                            v-else-if="pageId === null && canCreateContent && canUpdateBuilder && editor.record.value?.type === 'page' && (editor.record.value.status === 'draft' || (canPublishBuilder && canPublishContent)) && !editor.record.value.meta?.content_id"
                            class="text-xs font-medium hover:underline disabled:opacity-50"
                            :disabled="editor.isDirty.value"
                            @click="linkPage"
                        >Link to a new page</button>
                        <button
                            @click="history"
                            class="mx-auto flex h-10 min-w-[200px] items-center gap-2 rounded-[9px] border border-white/20 bg-white/10 px-3 text-[13px] font-semibold"
                        >
                            <HouseIcon class="size-4" />{{ editor.title.value }}<ChevronDown class="ml-auto size-4" />
                        </button>
                        <div class="hidden items-center gap-1 rounded-[9px] bg-white/10 p-1 md:flex">
                            <button
                                v-for="v in ['desktop', 'tablet', 'mobile']"
                                :key="v"
                                class="grid size-8 place-items-center rounded-[7px]"
                                :class="editor.viewport.value === v ? 'bg-violet-600 text-white' : 'text-white/70'"
                                :aria-label="v"
                                @click="editor.viewport.value = v as typeof editor.viewport.value"
                            >
                                <Monitor v-if="v === 'desktop'" class="size-4" /><Tablet v-else-if="v === 'tablet'" class="size-4" /><Smartphone
                                    v-else
                                    class="size-4"
                                />
                            </button>
                        </div>
                        <div class="flex items-center rounded-[8px] border border-white/20">
                            <button
                                class="grid size-9 place-items-center"
                                :disabled="readOnly || !editor.canUndo.value"
                                aria-label="Undo"
                                @click="editor.undo"
                            >
                                <Undo2 class="size-4" /></button
                            ><button
                                class="grid size-9 place-items-center border-l border-white/20"
                                :disabled="readOnly || !editor.canRedo.value"
                                aria-label="Redo"
                                @click="editor.redo"
                            >
                                <Redo2 class="size-4" />
                            </button>
                        </div>
                        <Button
                            variant="outline"
                            class="h-9 border-white/30 bg-transparent text-white hover:bg-white/10"
                            :disabled="previewing"
                            @click="openPagePreview"
                            ><Eye class="mr-2 size-4" />{{ previewing ? 'Opening…' : 'Preview' }}</Button
                        >
                        <Button
                            variant="outline"
                            class="h-9 border-white/30 bg-transparent text-white hover:bg-white/10"
                            :disabled="readOnly || !editor.isDirty.value || editor.saveStatus.value === 'saving'"
                            @click="editor.save()"
                            ><Save class="mr-2 size-4" /> {{ editor.record.value?.status === 'published' ? 'Update live' : 'Save Draft' }}</Button
                        >
                        <Button
                            class="h-9 bg-gradient-to-r from-[#8b35f2] to-[#641ddb]"
                            :disabled="readOnly || !canPublishBuilder || editor.saveStatus.value === 'saving'"
                            @click="editor.publish"
                            >Publish</Button
                        ><button aria-label="Revisions" @click="history" class="grid size-8 place-items-center">
                            <MoreHorizontalIcon class="size-5" />
                        </button>
                    </header>
                    <div v-if="historyOpen" class="absolute right-3 top-14 z-30 max-h-96 overflow-auto rounded-lg bg-white p-4 shadow-xl">
                        <button class="float-right" @click="historyOpen = false">×</button><strong>Revisions</strong>
                        <p v-if="editor.isDirty.value" class="text-xs">Save changes before restoring.</p>
                        <div v-for="r in revisions" :key="r.id" class="flex gap-3 py-2 text-xs">
                            #{{ r.revision_number }} {{ new Date(r.created_at ?? '').toLocaleString() }}
                            <button
                                v-if="canRestoreBuilderRevisions"
                                class="text-violet-700"
                                :disabled="readOnly || editor.isDirty.value || !canPublishBuilder"
                                @click="restore(r.id)"
                            >
                                Restore
                            </button>
                        </div>
                    </div>
                    <div class="pointer-events-none absolute left-1/2 top-[68px] z-20 grid w-max max-w-[min(90%,28rem)] -translate-x-1/2 gap-2">
                        <template v-for="key in ['saveError', 'error', 'componentMessage'] as const" :key="key">
                            <div
                                v-if="editor[key].value"
                                :role="key === 'componentMessage' ? 'status' : 'alert'"
                                class="pointer-events-auto flex items-center gap-3 rounded-lg border py-2 pl-4 pr-2 text-xs font-medium shadow-md"
                                :class="key === 'componentMessage' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'"
                            >
                                <span class="min-w-0 flex-1 break-words">{{ editor[key].value }}</span>
                                <button
                                    type="button"
                                    aria-label="Dismiss notification"
                                    class="grid size-7 shrink-0 place-items-center rounded-md hover:bg-black/5"
                                    @click="editor[key].value = null"
                                >
                                    <X class="size-4" />
                                </button>
                            </div>
                        </template>
                    </div>
                    <div v-if="readOnly && !editor.publishing.value" class="bg-amber-50 px-4 py-1.5 text-xs text-amber-800">
                        View only. Editing a live page requires update and publish permissions.
                    </div>
                    <div
                        class="grid min-h-0 flex-1"
                        :style="{ gridTemplateColumns: '72px ' + panelWidth + ' minmax(0,1fr) 316px' }"
                    >
                        <nav class="flex min-h-0 flex-col items-center gap-1 overflow-y-auto [scrollbar-width:none] bg-[#201a3a] py-3 text-white">
                            <button
                                v-for="item in [
                                    { id: 'elements', label: 'Elements', icon: Grid2X2 },
                                    { id: 'templates', label: 'Templates', icon: FileImage },
                                    { id: 'sections', label: 'Sections', icon: Layers3 },
                                    { id: 'widgets', label: 'Widgets', icon: Puzzle },
                                    ...(developerMode ? [{ id: 'global', label: 'Global', icon: Globe }] : []),
                                    { id: 'library', label: 'Library', icon: Library },
                                    { id: 'agent', label: 'AI Agent', icon: Sparkles },
                                ]"
                                :key="item.id"
                                :aria-expanded="!collapsed && activeRail === item.id"
                                class="flex h-[62px] w-[62px] shrink-0 flex-col items-center justify-center gap-1 rounded-[10px] text-[10px]"
                                :class="
                                    !collapsed && activeRail === item.id
                                        ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] shadow-lg'
                                        : 'text-white/70 hover:bg-white/10'
                                "
                                @click="
                                    collapsed = false;
                                    activeRail = item.id;
                                    workspaceTab = item.id === 'global' ? 'globals' : 'widgets';
                                    editor.leftTab.value = item.id === 'library' ? 'components' : 'widgets';
                                "
                            >
                                <component :is="item.icon" class="size-5" />{{ item.label }}
                            </button>
                        </nav>
                        <div v-show="activeRail === 'agent'" class="min-h-0 min-w-0 overflow-hidden" :inert="collapsed">
                            <ThemeAgentPanel
                                class="h-full"
                                :page-title="editor.title.value || editor.document.value.title || 'Untitled page'"
                                @collapse="collapsed = true"
                            />
                        </div>
                        <aside v-show="activeRail !== 'agent'" :inert="collapsed" class="min-h-0 overflow-hidden border-r border-[#e5e1ed] bg-white">
                            <div class="flex h-[52px] items-center border-b border-[#e8e4ef] px-2">
                                <button
                                    class="h-9 flex-1 rounded-[8px] text-[12px] font-bold"
                                    :class="workspaceTab === 'widgets' ? 'bg-[#f0e7ff] text-violet-800' : 'text-[#333047]'"
                                    @click="
                                        workspaceTab = 'widgets';
                                        activeRail = 'elements';
                                    "
                                >
                                    Widgets</button
                                ><button
                                    class="h-9 flex-1 rounded-[8px] text-[12px] font-bold"
                                    v-if="developerMode"
                                    :class="workspaceTab === 'globals' ? 'bg-[#f0e7ff] text-violet-800' : 'text-[#333047]'"
                                    @click="
                                        workspaceTab = 'globals';
                                        activeRail = 'global';
                                    "
                                >
                                    Globals</button
                                ><button
                                    class="ml-1 grid size-8 place-items-center text-slate-500"
                                    aria-label="Close panel"
                                    @click="collapsed = true"
                                >
                                    <X class="size-4" />
                                </button>
                            </div>
                            <div class="flex h-[56px] items-center border-b px-3">
                                <label class="flex h-9 w-full items-center gap-2 rounded-[8px] border border-[#dfdbea] px-2.5 text-slate-500"
                                    ><Search class="size-4" /><input
                                        v-model="widgetSearch"
                                        placeholder="Search widgets..."
                                        class="min-w-0 flex-1 border-0 bg-transparent p-0 text-[12px] outline-none focus:ring-0" /><X
                                        @click="widgetSearch = ''"
                                        class="size-3.5 cursor-pointer"
                                /></label>
                            </div>
                            <div class="h-[calc(100%-108px)] overflow-auto p-3">
                                <div v-if="activeRail === 'templates'" class="space-y-3">
                                    <button
                                        v-for="item in templates.filter((t) => t.title.toLowerCase().includes(widgetSearch.toLowerCase()))"
                                        :key="item.id"
                                        class="w-full rounded-md border p-3 text-left text-xs hover:bg-violet-50"
                                        :disabled="readOnly"
                                        @click="insertTemplate(item.id)"
                                    >
                                        ＋ {{ item.title }}</button
                                    ><a v-if="developerMode" :href="adminUrl('/builder/template-library')" target="_blank" class="text-sm text-violet-700"
                                        >Open template library ↗</a
                                    >
                                </div>
                                <template v-else-if="['elements', 'widgets'].includes(activeRail)"
                                    ><section v-for="g in groups" :key="g.name">
                                        <h3 class="mb-2 text-[12px] font-extrabold">{{ g.name }}</h3>
                                        <div class="mb-4 grid grid-cols-2 gap-2">
                                            <button
                                                v-for="w in g.items"
                                                :key="w.type"
                                                :disabled="readOnly"
                                                :draggable="!readOnly"
                                                @dragstart="
                                                    $event.dataTransfer?.setData(
                                                        'application/x-bhekor',
                                                        JSON.stringify({ kind: 'new', type: w.type }),
                                                    )
                                                "
                                                class="flex h-[74px] flex-col items-center justify-center gap-1 rounded-[9px] border border-[#e5e1eb] bg-white text-center text-[11px] font-medium shadow-[0_1px_3px_rgba(30,20,60,.04)] hover:border-violet-400 hover:bg-violet-50"
                                                @click="!readOnly && editor.addWidget(w.type)"
                                            >
                                                <component
                                                    :is="
                                                        w.type.includes('heading')
                                                            ? Type
                                                            : w.type.includes('image')
                                                              ? FileImage
                                                              : w.type.includes('button')
                                                                ? MousePointer2
                                                                : Box
                                                    "
                                                    class="size-5 text-[#28233e]"
                                                />{{ w.name }}
                                            </button>
                                        </div>
                                    </section></template
                                >
                                <ComponentPanel v-else-if="activeRail === 'library'" :disabled="readOnly" @insert="editor.insertComponent" />
                                <NavigatorPanel
                                    v-else-if="activeRail === 'sections'"
                                    :root="editor.document.value.root"
                                    :selected-id="editor.selectedId.value"
                                    @select="editor.select"
                                />
                                <div v-else-if="developerMode" class="space-y-3">
                                    <h3 class="text-[13px] font-bold">Global styles</h3>
                                    <p class="text-xs leading-5 text-slate-500">
                                        Manage shared colors, typography, and design tokens for this website.
                                    </p>
                                    <a
                                        target="_blank"
                                        :href="adminUrl('/builder/design-system')"
                                        class="flex w-full items-center gap-2 rounded-lg border p-3 text-left text-xs"
                                        ><Settings class="size-4 text-violet-700" />Open Global Design System<ArrowRight class="ml-auto size-4"
                                    /></a>
                                </div>
                            </div>
                        </aside>
                        <main class="relative min-w-0 overflow-auto bg-[#eeedf2]">
                            <EditorCanvas
                                @image-settings="inspectorTab = 'content'"
                                @duplicate="editor.duplicateSelected"
                                @remove="editor.deleteSelected"
                                :preview="editor.centerMode.value === 'preview'"
                                :html="editor.previewHtml.value"
                                :css="editor.previewCss.value"
                                :loading="editor.previewLoading.value"
                                :error="editor.previewError.value"
                                :warnings="editor.previewWarnings.value"
                                :root="editor.document.value.root"
                                :selected-id="editor.selectedId.value"
                                :widgets="editor.widgets.value"
                                :width="editor.canvasWidth.value"
                                :disabled="readOnly"
                                @select="editor.select"
                                @drop="editor.dropPayload"
                            />
                        </main>
                        <aside class="flex min-h-0 min-w-0 flex-col border-l border-[#e5e1eb] bg-white">
                            <div class="flex h-[60px] shrink-0 border-b border-[#e9e7ef] bg-white">
                                <button
                                    v-for="t in [
                                        { id: 'content', label: 'Content', icon: MousePointer2 },
                                        { id: 'style', label: 'Style', icon: WandSparkles },
                                        { id: 'advanced', label: 'Advanced', icon: Settings },
                                    ]"
                                    :key="t.id"
                                    class="flex flex-1 flex-col items-center justify-center gap-1.5 border-b-2 text-xs font-semibold transition-colors hover:bg-violet-50"
                                    :class="
                                        inspectorTab === t.id
                                            ? 'border-violet-600 bg-violet-50/60 text-violet-700'
                                            : 'border-transparent text-slate-600'
                                    "
                                    @click="inspectorTab = t.id as typeof inspectorTab"
                                >
                                    <component :is="t.icon" class="size-4" />{{ t.label }}
                                </button>
                            </div>
                            <SettingsPanel
                                :is-root="editor.selectedId.value === editor.document.value.root.id"
                                :can-save="canCreateComponents"
                                @save-component="openSaveComponent"
                                :key="editor.selectedId.value ?? undefined"
                                :tab="inspectorTab"
                                @binding="editor.setBinding"
                                :element="editor.selectedElement.value"
                                :viewport="editor.viewport.value"
                                :disabled="readOnly"
                                :widgets="editor.widgets.value"
                                :resolve-style="editor.resolvedStyleValue"
                                @update-settings="editor.updateSelectedSettings"
                                @update-style="(group, patch) => editor.updateSelectedStyles(group, patch)"
                                @clear-style="(group, key) => editor.clearSelectedStyleKey(group, key)"
                                @duplicate="editor.duplicateSelected"
                                @remove="editor.deleteSelected"
                            />
                        </aside>
                    </div>
                    <footer class="flex h-[42px] shrink-0 items-center gap-4 border-t border-[#e5e1eb] bg-white px-4 text-[11px]">
                        <Layers3 class="size-4 text-violet-800" /><button
                            v-for="node in trail"
                            :key="node.id"
                            @click="editor.select(node.id)"
                            class="text-violet-700"
                        >
                            {{ node.type.replace('core.', '') }} ›</button
                        ><span class="ml-auto text-slate-500"
                            >{{ editor.saveStatus.value }} · Revision {{ editor.record.value?.revision_number }}</span
                        ><span class="flex items-center gap-1 rounded-full bg-[#e4f7eb] px-3 py-1 font-bold text-[#138141]"
                            ><span class="size-2 rounded-full bg-emerald-500" />{{
                                readOnly ? 'View only' : editor.record.value?.status === 'draft' ? 'Autosave on' : 'Manual live updates'
                            }}</span
                        >
                    </footer>
                    <div
                        v-if="showSaveComponent"
                        class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
                        @click.self="showSaveComponent = false"
                    >
                        <div class="w-full max-w-md space-y-4 rounded-xl border bg-white p-5 shadow-xl">
                            <h2 class="text-lg font-bold">Save as reusable component</h2>
                            <p class="text-sm text-slate-500">Element IDs are preserved in the library component; new IDs are generated on insert.</p>
                            <label class="block space-y-1 text-sm"><span>Name</span><Input v-model="saveForm.name" /></label
                            ><label class="block space-y-1 text-sm"
                                ><span>Category</span
                                ><select v-model="saveForm.category" class="h-9 w-full rounded-md border bg-white px-3 text-sm">
                                    <option value="section">section</option>
                                    <option value="container">container</option>
                                    <option value="content_block">content_block</option>
                                    <option value="reusable_layout">reusable_layout</option>
                                    <option value="custom">custom</option>
                                </select></label
                            ><label class="block space-y-1 text-sm"
                                ><span>Description</span
                                ><textarea v-model="saveForm.description" class="min-h-20 w-full rounded-md border p-3 text-sm" />
                            </label>
                            <div class="flex justify-end gap-2">
                                <Button variant="outline" @click="showSaveComponent = false">Cancel</Button
                                ><Button :disabled="savingComponent || !saveForm.name" @click="submitSaveComponent">{{
                                    savingComponent ? 'Saving…' : 'Save component'
                                }}</Button>
                            </div>
                        </div>
                    </div>
                </template>
            </div>
        </AppContent>
    </AppShell>
</template>
