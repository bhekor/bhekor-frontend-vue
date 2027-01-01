import { ApiClientError } from '@/lib/api';
import { listBuilderWidgets } from '@/lib/builder-api';
import {
    cloneDocument,
    createWidgetElement,
    ensureUniversalDocument,
    findElement,
    findParent,
    insertChild,
    removeElement,
} from '@/lib/builder-document';
import { listBuilderComponents } from '@/lib/builder-components-api';
import type { BuilderWidget } from '@/types/builder';
import type { BuilderElement, UniversalBuilderDocument } from '@/types/builder-document';
import { BUILDER_HISTORY_LIMIT } from '@/types/builder-document';
import type { ContentItem } from '@/types/content';
import { computed, ref, shallowRef } from 'vue';

const MOST_USED_KEY = 'bhekor.block-editor.most-used';

function snapshot(doc: UniversalBuilderDocument): string {
    return JSON.stringify(doc);
}

export function useBlockEditor() {
    const document = shallowRef<UniversalBuilderDocument | null>(null);
    const widgets = ref<BuilderWidget[]>([]);
    const selectedId = ref<string | null>(null);
    const listView = ref(false);
    const slashQuery = ref('');
    const slashOpen = ref(false);
    const historyPast = ref<string[]>([]);
    const historyFuture = ref<string[]>([]);
    const applyingHistory = ref(false);
    const error = ref<string | null>(null);
    const mostUsed = ref<Record<string, number>>(loadMostUsed());
    const patternNames = ref<string[]>([]);

    const selectedElement = computed(() => {
        if (!document.value || !selectedId.value) {
            return null;
        }
        return findElement(document.value.root, selectedId.value);
    });

    const canUndo = computed(() => historyPast.value.length > 0);
    const canRedo = computed(() => historyFuture.value.length > 0);

    const inserterWidgets = computed(() => widgets.value.filter((widget) => widget.editing_profiles?.includes('block')));

    const categorized = computed(() => {
        const map = new Map<string, BuilderWidget[]>();
        for (const widget of inserterWidgets.value) {
            const list = map.get(widget.category) ?? [];
            list.push(widget);
            map.set(widget.category, list);
        }
        return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
    });

    const frequent = computed(() => {
        return [...inserterWidgets.value]
            .sort((a, b) => (mostUsed.value[b.type] ?? 0) - (mostUsed.value[a.type] ?? 0))
            .filter((widget) => (mostUsed.value[widget.type] ?? 0) > 0)
            .slice(0, 6);
    });

    function loadFromContent(item: ContentItem) {
        if (!item.document) {
            document.value = null;
            return;
        }
        document.value = ensureUniversalDocument(item.document, { id: item.builder_document_id ?? '', title: item.title });
        selectedId.value = document.value.root.id;
        historyPast.value = [];
        historyFuture.value = [];
    }

    async function loadWidgets() {
        try {
            widgets.value = await listBuilderWidgets('block');
            const components = await listBuilderComponents({ perPage: 20 }).catch(() => ({ items: [] as Array<{ name: string }> }));
            patternNames.value = components.items.map((item) => item.name);
        } catch (err) {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load blocks.';
        }
    }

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

    function mutate(mutator: (doc: UniversalBuilderDocument) => void) {
        if (!document.value) {
            return;
        }
        pushHistory();
        const next = cloneDocument(document.value);
        mutator(next);
        document.value = next;
    }

    function insertBlock(type: string, parentId?: string) {
        if (!document.value) {
            return;
        }
        const widget = inserterWidgets.value.find((item) => item.type === type);
        if (!widget) {
            return;
        }
        const element = createWidgetElement(type, inserterWidgets.value);
        mutate((doc) => {
            const parent = findElement(doc.root, parentId ?? selectedId.value ?? doc.root.id) ?? doc.root;
            const target = parent.children ? parent : doc.root;
            if (!target.children) {
                target.children = [];
            }
            insertChild(target, element);
        });
        selectedId.value = element.id;
        recordUsage(type);
        slashOpen.value = false;
        slashQuery.value = '';
    }

    function removeSelected() {
        if (!document.value || !selectedId.value || selectedId.value === document.value.root.id) {
            return;
        }
        const id = selectedId.value;
        mutate((doc) => {
            removeElement(doc.root, id);
        });
        selectedId.value = document.value.root.id;
    }

    function moveSelected(direction: -1 | 1) {
        if (!document.value || !selectedId.value) {
            return;
        }
        const id = selectedId.value;
        mutate((doc) => {
            const parent = findParent(doc.root, id);
            if (!parent?.children) {
                return;
            }
            const index = parent.children.findIndex((child) => child.id === id);
            const next = index + direction;
            if (index < 0 || next < 0 || next >= parent.children.length) {
                return;
            }
            const [item] = parent.children.splice(index, 1);
            parent.children.splice(next, 0, item);
        });
    }

    function updateSelectedSettings(patch: Record<string, unknown>) {
        if (!document.value || !selectedId.value) {
            return;
        }
        mutate((doc) => {
            const element = findElement(doc.root, selectedId.value ?? '');
            if (!element) {
                return;
            }
            element.settings = { ...(element.settings ?? {}), ...patch };
        });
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
        }
        applyingHistory.value = false;
    }

    function flatten(element: BuilderElement, depth = 0): Array<{ element: BuilderElement; depth: number }> {
        const rows = [{ element, depth }];
        for (const child of element.children ?? []) {
            rows.push(...flatten(child, depth + 1));
        }
        return rows;
    }

    function recordUsage(type: string) {
        mostUsed.value = { ...mostUsed.value, [type]: (mostUsed.value[type] ?? 0) + 1 };
        localStorage.setItem(MOST_USED_KEY, JSON.stringify(mostUsed.value));
    }

    return {
        document,
        widgets: inserterWidgets,
        allWidgets: widgets,
        selectedId,
        selectedElement,
        listView,
        slashQuery,
        slashOpen,
        canUndo,
        canRedo,
        categorized,
        frequent,
        patternNames,
        error,
        loadFromContent,
        loadWidgets,
        insertBlock,
        removeSelected,
        moveSelected,
        updateSelectedSettings,
        undo,
        redo,
        flatten,
    };
}

function loadMostUsed(): Record<string, number> {
    try {
        const raw = localStorage.getItem(MOST_USED_KEY);
        return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
        return {};
    }
}
