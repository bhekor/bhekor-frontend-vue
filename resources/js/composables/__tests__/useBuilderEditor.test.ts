import * as api from '@/lib/builder-api';
import type { BuilderDocument } from '@/types/builder';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';
import { useBuilderEditor } from '../useBuilderEditor';

vi.mock('@/lib/builder-api', () => ({
    getBuilderDocument: vi.fn(async () => ({
        id: 'page',
        revision_number: 7,
        status: 'draft',
        title: 'Test',
        type: 'page',
        document: { format_version: '1.0.0', root: { id: 'root', type: 'core.container', styles: [], children: [] } },
    })),
    listBuilderWidgets: vi.fn(async () =>
        ['container', 'grid', 'heading'].map((name) => ({ type: 'core.' + name, allows_children: name !== 'heading' })),
    ),
    updateBuilderDocument: vi.fn(async (id, payload) => ({ id, status: 'draft', ...payload })),
    publishBuilderDocument: vi.fn(async () => ({ status: 'published' })),
    renderBuilderDocument: vi.fn(async () => ({ html: '', css: '' })),
}));
vi.mock('@/shared/notifications', () => ({ toast: { success: vi.fn() }, notifyApiError: vi.fn() }));
vi.mock('@/lib/builder-components-api', () => ({}));
vi.mock('@/lib/api', () => ({ ApiClientError: Error }));

describe('Universal Builder editing', () => {
    let scope = effectScope();
    async function load() {
        vi.useFakeTimers();
        scope = effectScope();
        const editor = scope.run(() => useBuilderEditor('page'))!;
        await editor.load();
        return editor;
    }
    afterEach(() => {
        scope.stop();
        vi.useRealTimers();
    });
    it('stores nested presets, moves and responsive overrides as portable JSON', async () => {
        const editor = await load();
        editor.addWidget('section');
        expect(editor.selectedElement.value?.styles?.sizing).toEqual({ width: '100%' });
        editor.updateSelectedStyles('sizing', { maxWidth: '940px' });
        expect(editor.selectedElement.value?.styles?.sizing?.maxWidth).toBe('940px');
        editor.addWidget('columns');
        const grid = editor.selectedElement.value!;
        expect(grid.type).toBe('core.grid');
        const [left, right] = grid.children!;
        editor.dropPayload({ kind: 'new', type: 'core.heading' }, left.id, 0);
        const id = editor.selectedId.value!;
        editor.dropPayload({ kind: 'move', id }, right.id, 0);
        expect(editor.dropPayload({ kind: 'move', id: grid.id }, right.id, 0)).toBe(false);
        editor.viewport.value = 'mobile';
        editor.updateSelectedStyles('layout', { display: 'none' });
        editor.setBinding('text', { source: 'content.current', path: 'title' });
        await vi.advanceTimersByTimeAsync(2000);
        const saved = JSON.parse(JSON.stringify(vi.mocked(api.updateBuilderDocument).mock.calls[0][1].document));
        expect(vi.mocked(api.updateBuilderDocument).mock.calls[0][1].expected_revision).toBe(7);
        expect(saved.format_version).toBe('1.0.0');
        expect(saved.root.children[0].children[0].children[1].children[0]).toMatchObject({
            id,
            type: 'core.heading',
            responsive: { mobile: { styles: { layout: { display: 'none' } } } },
            bindings: { text: { path: 'title' } },
        });
        editor.undo();
        expect(editor.selectedElement.value?.bindings).toBeUndefined();
        editor.redo();
        expect(editor.selectedElement.value?.bindings?.text.path).toBe('title');
    });
    it('keeps changes made during a save and stops autosaving when live', async () => {
        const editor = await load();
        let finish!: (record: BuilderDocument) => void;
        vi.mocked(api.updateBuilderDocument).mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
        editor.updateSelectedStyles('spacing', { padding: '10px' });
        const pending = editor.save();
        editor.updateSelectedStyles('spacing', { padding: '20px' });
        finish(editor.record.value!);
        await pending;
        expect(editor.isDirty.value).toBe(true);
        await editor.publish();
        expect(api.publishBuilderDocument).toHaveBeenCalledWith('page');
        expect(editor.selectedElement.value?.styles?.spacing?.padding).toBe('20px');
        editor.addWidget('core.heading');
        await vi.advanceTimersByTimeAsync(3000);
        expect(api.updateBuilderDocument).toHaveBeenCalledTimes(2);
    });
});
