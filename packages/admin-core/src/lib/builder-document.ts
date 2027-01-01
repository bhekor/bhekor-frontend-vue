import type { BuilderWidget } from '../types/builder';
import type { BuilderElement, UniversalBuilderDocument } from '../types/builder-document';
import { BUILDER_MAX_DEPTH, BUILDER_MAX_ELEMENTS } from '../types/builder-document';

let idCounter = 0;

export function createElementId(prefix = 'el'): string {
    idCounter += 1;
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}-${Date.now().toString(36)}${rand}${idCounter}`;
}

export function cloneDocument(doc: UniversalBuilderDocument): UniversalBuilderDocument {
    return JSON.parse(JSON.stringify(doc)) as UniversalBuilderDocument;
}

export function cloneElement(element: BuilderElement): BuilderElement {
    return JSON.parse(JSON.stringify(element)) as BuilderElement;
}

export function countElements(element: BuilderElement): number {
    let count = 1;
    for (const child of element.children ?? []) {
        count += countElements(child);
    }
    return count;
}

export function maxDepth(element: BuilderElement, depth = 1): number {
    let deepest = depth;
    for (const child of element.children ?? []) {
        deepest = Math.max(deepest, maxDepth(child, depth + 1));
    }
    return deepest;
}

export function findElement(root: BuilderElement, id: string): BuilderElement | null {
    if (root.id === id) {
        return root;
    }
    for (const child of root.children ?? []) {
        const found = findElement(child, id);
        if (found) {
            return found;
        }
    }
    return null;
}

export function findParent(root: BuilderElement, id: string): BuilderElement | null {
    for (const child of root.children ?? []) {
        if (child.id === id) {
            return root;
        }
        const found = findParent(child, id);
        if (found) {
            return found;
        }
    }
    return null;
}

export function collectIds(element: BuilderElement, into: Set<string> = new Set()): Set<string> {
    into.add(element.id);
    for (const child of element.children ?? []) {
        collectIds(child, into);
    }
    return into;
}

export function removeElement(root: BuilderElement, id: string): BuilderElement | null {
    if (root.id === id) {
        return null;
    }
    const children = root.children ?? [];
    const index = children.findIndex((child) => child.id === id);
    if (index >= 0) {
        const [removed] = children.splice(index, 1);
        root.children = children;
        return removed ?? null;
    }
    for (const child of children) {
        const removed = removeElement(child, id);
        if (removed) {
            return removed;
        }
    }
    return null;
}

export function insertChild(parent: BuilderElement, child: BuilderElement, index?: number): void {
    if (!parent.children) {
        parent.children = [];
    }
    const at = index === undefined ? parent.children.length : Math.max(0, Math.min(index, parent.children.length));
    parent.children.splice(at, 0, child);
}

export function widgetByType(widgets: BuilderWidget[], type: string): BuilderWidget | undefined {
    return widgets.find((widget) => widget.type === type);
}

export function canAcceptChild(parentType: string, widgets: BuilderWidget[]): boolean {
    return widgetByType(widgets, parentType)?.allows_children === true;
}

export function depthOf(root: BuilderElement, id: string, depth = 1): number | null {
    if (root.id === id) {
        return depth;
    }
    for (const child of root.children ?? []) {
        const found = depthOf(child, id, depth + 1);
        if (found !== null) {
            return found;
        }
    }
    return null;
}

export function wouldExceedLimits(root: BuilderElement, parentId: string, incoming: BuilderElement): { ok: true } | { ok: false; reason: string } {
    const parentDepth = depthOf(root, parentId);
    if (parentDepth === null) {
        return { ok: false, reason: 'Parent element not found.' };
    }
    const incomingDepth = maxDepth(incoming);
    if (parentDepth + incomingDepth > BUILDER_MAX_DEPTH) {
        return { ok: false, reason: `Nesting exceeds maximum depth of ${BUILDER_MAX_DEPTH}.` };
    }
    const total = countElements(root) + countElements(incoming);
    if (total > BUILDER_MAX_ELEMENTS) {
        return { ok: false, reason: `Document exceeds maximum of ${BUILDER_MAX_ELEMENTS} elements.` };
    }
    return { ok: true };
}

export function rekeyElementTree(element: BuilderElement): BuilderElement {
    const next = cloneElement(element);
    const walk = (node: BuilderElement) => {
        node.id = createElementId(node.type.split('.').pop() || 'el');
        for (const child of node.children ?? []) {
            walk(child);
        }
    };
    walk(next);
    return next;
}

export function createWidgetElement(type: string, widgets: BuilderWidget[]): BuilderElement {
    const definition = widgetByType(widgets, type);
    const defaults = (definition?.default_settings ?? {}) as Record<string, unknown>;
    const element: BuilderElement = {
        id: createElementId(type.split('.').pop() || 'el'),
        type,
        settings: { ...defaults },
        styles: defaultStylesFor(type),
    };
    if (definition?.allows_children) {
        element.children = [];
    }
    return element;
}

function defaultStylesFor(type: string): BuilderElement['styles'] {
    switch (type) {
        case 'core.container':
            return {
                layout: { display: 'flex', flexDirection: 'column', gap: '$token:spacing.md' },
                sizing: { width: '100%', maxWidth: '$token:layout.contentWidth' },
                spacing: { padding: '$token:layout.containerPadding' },
            };
        case 'core.grid':
            return {
                layout: {
                    display: 'grid',
                    gap: '$token:spacing.md',
                },
                sizing: { width: '100%' },
            };
        case 'core.divider':
            return {
                border: { style: 'solid', width: '1px', color: '$token:colors.border' },
                spacing: { margin: '16px 0' },
                sizing: { width: '100%' },
            };
        case 'core.button':
            return {
                effects: { boxShadow: '$token:shadows.none' },
            };
        case 'core.gallery':
            return {
                layout: { display: 'grid', gap: '$token:spacing.sm' },
                sizing: { width: '100%' },
            };
        default:
            return {};
    }
}

export function ensureUniversalDocument(raw: Record<string, unknown>, fallback: Partial<UniversalBuilderDocument> = {}): UniversalBuilderDocument {
    const root = (raw.root as BuilderElement | undefined) ?? {
        id: 'root',
        type: 'core.container',
        settings: { tag: 'div' },
        children: [],
    };

    return {
        ...raw,
        format: typeof raw.format === 'string' ? raw.format : 'bhekor-builder-document',
        format_version: typeof raw.format_version === 'string' ? raw.format_version : '1.0.0',
        id: typeof raw.id === 'string' ? raw.id : (fallback.id ?? ''),
        type: typeof raw.type === 'string' ? raw.type : (fallback.type ?? 'page'),
        title: typeof raw.title === 'string' ? raw.title : (fallback.title ?? 'Untitled'),
        description: (raw.description as string | null | undefined) ?? fallback.description ?? null,
        meta: (raw.meta as Record<string, unknown> | undefined) ?? {},
        styles: (raw.styles as Record<string, unknown> | undefined) ?? {},
        root,
    };
}

export function isAncestor(root: BuilderElement, ancestorId: string, descendantId: string): boolean {
    const ancestor = findElement(root, ancestorId);
    if (!ancestor) {
        return false;
    }
    return findElement(ancestor, descendantId) !== null && ancestorId !== descendantId;
}

/** Report unavailable definitions without rewriting documents from other installations. */
export function unavailableWidgets(root: BuilderElement | undefined, widgets: readonly Pick<BuilderWidget, 'type'>[]): string[] {
    const known = new Set(widgets.map(widget => widget.type));
    const missing = new Set<string>();
    function visit(node: BuilderElement) {
        if (!known.has(node.type)) missing.add(node.type);
        node.children?.forEach(visit);
    }
    if (root) visit(root);
    return [...missing];
}
