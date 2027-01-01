import { ApiClientError } from '@/lib/api';
import { getBuilderDocument, listBuilderWidgets, publishBuilderDocument, renderBuilderDocument, updateBuilderDocument } from '@/lib/builder-api';
import { createBuilderComponent, materializeBuilderComponent } from '@/lib/builder-components-api';
import {
    canAcceptChild,
    cloneDocument,
    createWidgetElement,
    ensureUniversalDocument,
    findElement,
    findParent,
    insertChild,
    isAncestor,
    rekeyElementTree,
    removeElement,
    wouldExceedLimits,
} from '@/lib/builder-document';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BuilderDocument, BuilderWidget } from '@/types/builder';
import type { BuilderElement, BuilderStyleMap, BuilderViewport, UniversalBuilderDocument } from '@/types/builder-document';
import { BUILDER_HISTORY_LIMIT, VIEWPORT_WIDTHS } from '@/types/builder-document';
import { computed, onScopeDispose, ref, shallowRef } from 'vue';

export type EditorCenterMode = 'canvas' | 'preview';
export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export type DragPayload = { kind: 'new'; type: string } | { kind: 'move'; id: string };

function snapshot(doc: UniversalBuilderDocument): string {
    return JSON.stringify(doc);
}

export function useBuilderEditor(documentId: string) {
    const record = ref<BuilderDocument | null>(null);
    const document = shallowRef<UniversalBuilderDocument | null>(null);
    const widgets = ref<BuilderWidget[]>([]);
    const selectedId = ref<string | null>(null);
    const viewport = ref<BuilderViewport>('desktop');
    const centerMode = ref<EditorCenterMode>('canvas');
    const leftTab = ref<'widgets' | 'navigator' | 'components'>('widgets');
    const loading = ref(true);
    const forbidden = ref(false);
    const error = ref<string | null>(null);
    const componentMessage = ref<string | null>(null);
    const saveStatus = ref<SaveStatus>('idle');
    const saveError = ref<string | null>(null);
    const fieldErrors = ref<Record<string, string>>({});
    const title = ref('');

    const historyPast = ref<string[]>([]);
    const historyFuture = ref<string[]>([]);
    const applyingHistory = ref(false);

    const previewHtml = ref('');
    const previewCss = ref('');
    const previewLoading = ref(false);
    const previewError = ref<string | null>(null);
    const previewWarnings = ref<string[]>([]);
    let previewSeq = 0;
    let previewTimer: ReturnType<typeof setTimeout> | null = null;

    const isDirty = computed(() => saveStatus.value === 'saving' || saveStatus.value === 'dirty' || saveStatus.value === 'error');
    const selectedElement = computed(() => {
        if (!document.value || !selectedId.value) {
            return null;
        }
        return findElement(document.value.root, selectedId.value);
    });
    const canvasWidth = computed(() => VIEWPORT_WIDTHS[viewport.value]);
    const canUndo = computed(() => historyPast.value.length > 0);
    const canRedo = computed(() => historyFuture.value.length > 0);

    function pushHistory() {
        if (applyingHistory.value || !document.value) {
            return;
        }
        historyPast.value.push(snapshot(document.value));
        if (historyPast.value.length > BUILDER_HISTORY_LIMIT) {
            historyPast.value.shift();
        }
        historyFuture.value = [];
    }

    let generation = 0;
    let timer: ReturnType<typeof setTimeout>;
    const publishing = ref(false);
    function scheduleSave() {
        clearTimeout(timer);
        if (record.value?.status === 'draft')
            timer = setTimeout(() => {
                if (saveStatus.value === 'dirty' && !publishing.value) void save(true);
            }, 1800);
    }
    function markDirty() {
        generation++;
        scheduleSave();
        if (saveStatus.value !== 'saving') {
            saveStatus.value = 'dirty';
        }
        schedulePreview();
    }

    function mutate(mutator: (doc: UniversalBuilderDocument) => void): boolean {
        if (!document.value) {
            return false;
        }
        pushHistory();
        const next = cloneDocument(document.value);
        mutator(next);
        document.value = next;
        markDirty();
        return true;
    }

    function select(id: string | null) {
        selectedId.value = id;
    }

    function undo() {
        if (!document.value || historyPast.value.length === 0) {
            return;
        }
        applyingHistory.value = true;
        historyFuture.value.push(snapshot(document.value));
        const previous = historyPast.value.pop();
        if (previous) {
            document.value = JSON.parse(previous) as UniversalBuilderDocument;
            if (selectedId.value && !findElement(document.value.root, selectedId.value)) {
                selectedId.value = null;
            }
            markDirty();
        }
        applyingHistory.value = false;
    }

    function redo() {
        if (!document.value || historyFuture.value.length === 0) {
            return;
        }
        applyingHistory.value = true;
        historyPast.value.push(snapshot(document.value));
        const next = historyFuture.value.pop();
        if (next) {
            document.value = JSON.parse(next) as UniversalBuilderDocument;
            if (selectedId.value && !findElement(document.value.root, selectedId.value)) {
                selectedId.value = null;
            }
            markDirty();
        }
        applyingHistory.value = false;
    }

    function clearHistory() {
        historyPast.value = [];
        historyFuture.value = [];
    }

    function insertionParent() {
        const root = document.value!.root;
        const selected = selectedElement.value;
        if (!selected) return root.id;
        return canAcceptChild(selected.type, widgets.value) ? selected.id : (findParent(root, selected.id)?.id ?? root.id);
    }
    function addWidget(type: string, parentId?: string, index?: number): boolean {
        if (!document.value) {
            return false;
        }
        const targetId = parentId ?? insertionParent();
        const parent = findElement(document.value.root, targetId);
        if (!parent || !canAcceptChild(parent.type, widgets.value)) {
            error.value = 'Cannot add widget to the selected parent.';
            return false;
        }

        const base = type === 'section' ? 'core.container' : type === 'columns' ? 'core.grid' : type;
        if (!widgets.value.some((w) => w.type === base)) return false;
        const element = createWidgetElement(base, widgets.value);
        if (type === 'section') {
            element.settings = { tag: 'section' };
            element.styles = { ...element.styles, sizing: { width: '100%' } };
        }
        if (type === 'columns') {
            element.settings = { columns: 2, mobile_columns: 1 };
            element.children = [createWidgetElement('core.container', widgets.value), createWidgetElement('core.container', widgets.value)];
        }
        const limits = wouldExceedLimits(document.value.root, targetId, element);
        if (!limits.ok) {
            error.value = limits.reason;
            return false;
        }
        const ok = mutate((doc) => {
            const target = findElement(doc.root, targetId);
            if (!target) {
                return;
            }
            insertChild(target, element, index);
        });
        if (ok) {
            selectedId.value = element.id;
            error.value = null;
        }
        return ok;
    }

    async function insertComponent(componentId: string, parentId?: string, index?: number): Promise<boolean> {
        if (!document.value) {
            return false;
        }
        const targetId = parentId ?? insertionParent();
        const parent = findElement(document.value.root, targetId);
        if (!parent || !canAcceptChild(parent.type, widgets.value)) {
            error.value = 'Select a container that accepts children before inserting a component.';
            return false;
        }

        try {
            const materialized = await materializeBuilderComponent(componentId);
            if (materialized.errors?.length) {
                error.value = materialized.errors.map((item) => item.message).join(' ');
                return false;
            }
            return insertSnapshot(materialized.root, targetId, index, materialized.warnings);
        } catch (err) {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to insert component.';
            return false;
        }
    }
    function insertSnapshot(root: BuilderElement, targetId = insertionParent(), index?: number, warnings?: string[]) {
        if (!document.value || publishing.value) return false;
        const parent = findElement(document.value.root, targetId);
        if (!parent || !canAcceptChild(parent.type, widgets.value)) return false;
        const element = rekeyElementTree(root);
        const limits = wouldExceedLimits(document.value.root, targetId, element);
        if (!limits.ok) {
            error.value = limits.reason;
            return false;
        }
        const ok = mutate((doc) => {
            const target = findElement(doc.root, targetId);
            if (!target) {
                return;
            }
            insertChild(target, element, index);
        });
        if (ok) {
            selectedId.value = element.id;
            error.value = null;
            componentMessage.value = warnings?.length
                ? `Inserted component with warnings: ${warnings.join(' ')}`
                : 'Inserted as a document snapshot.';
        }
        return ok;
    }

    async function saveSelectionAsComponent(input: { name: string; category: string; description?: string }): Promise<boolean> {
        if (!document.value || !selectedId.value) {
            error.value = 'Select an element to save as a reusable component.';
            return false;
        }
        const source = findElement(document.value.root, selectedId.value);
        if (!source) {
            error.value = 'Selected element was not found.';
            return false;
        }

        try {
            await createBuilderComponent({
                name: input.name,
                category: input.category,
                description: input.description ?? null,
                root: JSON.parse(JSON.stringify(source)) as BuilderElement,
            });
            componentMessage.value = 'Selection saved as a reusable component. The current page was not modified.';
            error.value = null;
            toast.success(componentMessage.value);
            return true;
        } catch (err) {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to save component.';
            notifyApiError(err, { fallback: 'Unable to save component.', dedupeKey: 'builder-component-save' });
            return false;
        }
    }

    function deleteSelected(): boolean {
        if (!document.value || !selectedId.value) {
            return false;
        }
        if (selectedId.value === document.value.root.id) {
            error.value = 'The root container cannot be deleted.';
            return false;
        }
        const id = selectedId.value;
        const ok = mutate((doc) => {
            removeElement(doc.root, id);
        });
        if (ok) {
            selectedId.value = null;
            error.value = null;
        }
        return ok;
    }

    function duplicateSelected(): boolean {
        if (!document.value || !selectedId.value) {
            return false;
        }
        if (selectedId.value === document.value.root.id) {
            error.value = 'The root container cannot be duplicated.';
            return false;
        }
        const source = findElement(document.value.root, selectedId.value);
        const parent = findParent(document.value.root, selectedId.value);
        if (!source || !parent) {
            return false;
        }
        const copy = rekeyElementTree(source);
        const index = (parent.children ?? []).findIndex((child) => child.id === source.id) + 1;
        const limits = wouldExceedLimits(document.value.root, parent.id, copy);
        if (!limits.ok) {
            error.value = limits.reason;
            return false;
        }
        const ok = mutate((doc) => {
            const targetParent = findElement(doc.root, parent.id);
            if (!targetParent) {
                return;
            }
            insertChild(targetParent, copy, index);
        });
        if (ok) {
            selectedId.value = copy.id;
            error.value = null;
        }
        return ok;
    }

    function setTitle(value: string) {
        if (title.value === value) {
            return;
        }
        title.value = value;
        if (document.value) {
            pushHistory();
            const next = cloneDocument(document.value);
            next.title = value;
            document.value = next;
            markDirty();
        }
    }

    function safeMoveElement(sourceId: string, targetParentId: string, index: number): boolean {
        if (!document.value) {
            return false;
        }
        if (sourceId === document.value.root.id) {
            error.value = 'The root container cannot be moved.';
            return false;
        }
        if (sourceId === targetParentId || isAncestor(document.value.root, sourceId, targetParentId)) {
            error.value = 'Cannot move an element into its own descendant.';
            return false;
        }
        const targetParent = findElement(document.value.root, targetParentId);
        const source = findElement(document.value.root, sourceId);
        if (!targetParent || !source || !canAcceptChild(targetParent.type, widgets.value)) {
            error.value = 'Invalid move target.';
            return false;
        }
        // Temporary root without source for limit check approximation
        const probe = cloneDocument(document.value);
        removeElement(probe.root, sourceId);
        const limits = wouldExceedLimits(probe.root, targetParentId, source);
        if (!limits.ok) {
            error.value = limits.reason;
            return false;
        }

        const ok = mutate((doc) => {
            const moving = removeElement(doc.root, sourceId);
            const parent = findElement(doc.root, targetParentId);
            if (!moving || !parent) {
                return;
            }
            // Adjust index when moving within same parent after removal
            let at = index;
            const originalParent = findParent(document.value!.root, sourceId);
            if (originalParent?.id === targetParentId) {
                const originalIndex = (originalParent.children ?? []).findIndex((c) => c.id === sourceId);
                if (originalIndex >= 0 && originalIndex < index) {
                    at = Math.max(0, index - 1);
                }
            }
            insertChild(parent, moving, at);
        });
        if (ok) {
            selectedId.value = sourceId;
            error.value = null;
        }
        return ok;
    }

    function dropPayload(payload: DragPayload, targetParentId: string, index: number): boolean {
        if (payload.kind === 'new') {
            return addWidget(payload.type, targetParentId, index);
        }
        return safeMoveElement(payload.id, targetParentId, index);
    }

    function updateSelectedSettings(patch: Record<string, unknown>) {
        if (!selectedId.value) {
            return;
        }
        const id = selectedId.value;
        mutate((doc) => {
            const el = findElement(doc.root, id);
            if (!el) {
                return;
            }
            if (
                el.type === 'core.container' &&
                patch.tag === 'section' &&
                el.settings?.tag !== 'section' &&
                el.styles?.sizing?.maxWidth === '$token:layout.contentWidth'
            ) {
                delete el.styles.sizing.maxWidth;
            }
            // Older editors copied preset references into the element. Let the renderer
            // resolve the current preset, preserving literal style overrides.
            if ('typography_preset' in patch) {
                const typography = el.styles?.typography;
                for (const [key, value] of Object.entries(typography ?? {})) {
                    if (typography && value === `$token:typography.${el.settings?.typography_preset}.${key}`) delete typography[key];
                }
            }
            el.settings = { ...(el.settings ?? {}), ...patch };
        });
    }

    function updateSelectedStyles(group: keyof BuilderStyleMap, patch: Record<string, unknown>, breakpoint: BuilderViewport = viewport.value) {
        if (!selectedId.value) {
            return;
        }
        const id = selectedId.value;
        mutate((doc) => {
            const el = findElement(doc.root, id);
            if (!el) {
                return;
            }
            if (breakpoint === 'desktop') {
                el.styles = { ...el.styles };
                el.styles[group] = { ...(el.styles[group] ?? {}), ...patch };
                return;
            }
            el.responsive = { ...el.responsive };
            const bp = el.responsive[breakpoint] ?? {};
            bp.styles = { ...bp.styles };
            bp.styles[group] = { ...(bp.styles[group] ?? {}), ...patch };
            el.responsive[breakpoint] = bp;
        });
    }

    function clearSelectedStyleKey(group: keyof BuilderStyleMap, key: string, breakpoint: BuilderViewport = viewport.value) {
        if (!selectedId.value) {
            return;
        }
        const id = selectedId.value;
        mutate((doc) => {
            const el = findElement(doc.root, id);
            if (!el) {
                return;
            }
            if (breakpoint === 'desktop') {
                const bucket = el.styles?.[group];
                if (bucket && key in bucket) {
                    delete bucket[key];
                }
                return;
            }
            const bucket = el.responsive?.[breakpoint]?.styles?.[group];
            if (bucket && key in bucket) {
                delete bucket[key];
            }
        });
    }

    function resolvedStyleValue(
        element: BuilderElement,
        group: keyof BuilderStyleMap,
        key: string,
        breakpoint: BuilderViewport,
    ): { value: unknown; inherited: boolean } {
        if (breakpoint === 'mobile') {
            const mobile = element.responsive?.mobile?.styles?.[group]?.[key];
            if (mobile !== undefined) {
                return { value: mobile, inherited: false };
            }
            const tablet = element.responsive?.tablet?.styles?.[group]?.[key];
            if (tablet !== undefined) {
                return { value: tablet, inherited: true };
            }
        }
        if (breakpoint === 'tablet') {
            const tablet = element.responsive?.tablet?.styles?.[group]?.[key];
            if (tablet !== undefined) {
                return { value: tablet, inherited: false };
            }
        }
        const base = element.styles?.[group]?.[key];
        return { value: base, inherited: breakpoint !== 'desktop' && base !== undefined };
    }

    function schedulePreview() {
        previewSeq++;
        if (previewTimer) {
            clearTimeout(previewTimer);
        }
        previewTimer = setTimeout(() => {
            void refreshPreview();
        }, 160);
    }

    async function refreshPreview() {
        if (!document.value) {
            return;
        }
        const seq = ++previewSeq;
        previewLoading.value = true;
        previewError.value = null;
        try {
            const payload = {
                ...document.value,
                title: title.value || document.value.title,
            };
            const result = await renderBuilderDocument({
                document: payload as unknown as Record<string, unknown>,
                mode: 'preview',
                status: record.value?.status ?? 'draft',
            });
            if (seq !== previewSeq) {
                return;
            }
            previewHtml.value = result.html;
            previewCss.value = result.css;
            previewWarnings.value = result.warnings ?? [];
        } catch (err) {
            if (seq !== previewSeq) {
                return;
            }
            previewError.value = err instanceof ApiClientError ? err.message : 'Preview failed.';
        } finally {
            if (seq === previewSeq) {
                previewLoading.value = false;
            }
        }
    }

    async function load() {
        loading.value = true;
        error.value = null;
        forbidden.value = false;
        try {
            const [item, registry] = await Promise.all([getBuilderDocument(documentId), listBuilderWidgets('visual')]);
            record.value = item;
            title.value = item.title;
            widgets.value = registry;
            document.value = ensureUniversalDocument(item.document as Record<string, unknown>, {
                id: item.id,
                type: item.type,
                title: item.title,
                description: item.description,
            });
            selectedId.value = document.value.root.id;
            clearHistory();
            saveStatus.value = 'idle';
            schedulePreview();
        } catch (err) {
            if (err instanceof ApiClientError && err.status === 403) {
                forbidden.value = true;
            } else if (err instanceof ApiClientError && err.status === 404) {
                error.value = 'Document not found.';
            } else {
                error.value = err instanceof ApiClientError ? err.message : 'Unable to load document.';
            }
        } finally {
            loading.value = false;
        }
    }

    async function save(automatic = false): Promise<boolean> {
        if (saveStatus.value === 'saving') return false;
        clearTimeout(timer);
        const version = generation;
        if (!document.value || !record.value) {
            return false;
        }
        saveStatus.value = 'saving';
        saveError.value = null;
        fieldErrors.value = {};
        try {
            const payloadDoc = {
                ...document.value,
                title: title.value || document.value.title,
            };
            const updated = await updateBuilderDocument(record.value.id, {
                expected_revision: record.value.revision_number,
                title: title.value,
                document: payloadDoc as unknown as Record<string, unknown>,
            });
            record.value = updated;
            if (version !== generation) {
                saveStatus.value = 'dirty';
                scheduleSave();
                return false;
            }
            saveStatus.value = 'saved';
            if (!automatic) toast.success('Document saved.', { dedupeKey: 'builder-save' });
            schedulePreview();
            return true;
        } catch (err) {
            saveStatus.value = 'error';
            if (err instanceof ApiClientError) {
                saveError.value = err.message;
                const map: Record<string, string> = {};
                for (const field of err.fields) {
                    if (!map[field.field]) {
                        map[field.field] = field.message;
                    }
                }
                fieldErrors.value = map;
            } else {
                saveError.value = 'Save failed.';
            }
            notifyApiError(err, { fallback: 'Save failed.', dedupeKey: 'builder-save-error' });
            return false;
        }
    }

    async function publish() {
        if (publishing.value || saveStatus.value === 'saving') return;
        publishing.value = true;
        try {
            if (isDirty.value && !(await save())) return;
            record.value = await publishBuilderDocument(documentId);
            toast.success('Document published.');
        } catch (err) {
            notifyApiError(err, { fallback: 'Publish failed.' });
        } finally {
            publishing.value = false;
        }
    }
    function setBinding(key: string, binding?: NonNullable<BuilderElement['bindings']>[string]) {
        const id = selectedId.value;
        if (!id) return;
        mutate((doc) => {
            const el = findElement(doc.root, id)!;
            el.bindings = { ...el.bindings };
            if (binding) el.bindings[key] = binding;
            else delete el.bindings[key];
        });
    }
    onScopeDispose(() => {
        clearTimeout(timer);
        if (previewTimer) clearTimeout(previewTimer);
    });
    return {
        setBinding,
        publish,
        publishing,
        record,
        document,
        widgets,
        selectedId,
        selectedElement,
        viewport,
        centerMode,
        leftTab,
        loading,
        forbidden,
        error,
        componentMessage,
        saveStatus,
        saveError,
        fieldErrors,
        title,
        isDirty,
        canvasWidth,
        canUndo,
        canRedo,
        previewHtml,
        previewCss,
        previewLoading,
        previewError,
        previewWarnings,
        load,
        save,
        select,
        setTitle,
        undo,
        redo,
        addWidget,
        insertSnapshot,
        insertComponent,
        saveSelectionAsComponent,
        deleteSelected,
        duplicateSelected,
        dropPayload,
        updateSelectedSettings,
        updateSelectedStyles,
        clearSelectedStyleKey,
        resolvedStyleValue,
        refreshPreview,
        schedulePreview,
    };
}
