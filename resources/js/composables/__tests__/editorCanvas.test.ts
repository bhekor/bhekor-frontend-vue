import EditorCanvas from '@/components/builder/editor/EditorCanvas.vue';
import type { BuilderWidget } from '@/types/builder';
import { mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

it('targets nested rendered nodes and isolates the interactive preview', async () => {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            disconnect() {}
        },
    );
    const html = '<div class="bkr-e-root"><div class="bkr-e-box"><h2 class="bkr-e-title">Hello</h2></div></div>';
    const wrapper = mount(EditorCanvas, {
        attachTo: document.body,
        props: {
            root: {
                id: 'root',
                type: 'core.container',
                children: [{ id: 'box', type: 'core.container', children: [{ id: 'title', type: 'core.heading' }] }],
            },
            selectedId: 'title',
            widgets: [{ type: 'core.container', allows_children: true }] as BuilderWidget[],
            width: null,
            disabled: false,
            html,
            css: '',
            preview: false,
            error: null,
            warnings: [],
            loading: false,
        },
    });
    try {
        const frame = wrapper.get('iframe');
        const doc = frame.element.contentDocument!;
        // jsdom does not parse srcdoc.
        doc.defaultView!.scrollTo = vi.fn();
        doc.body.innerHTML = html;
        await frame.trigger('load');
        const title = doc.querySelector('h2')!;
        expect(title.hasAttribute('data-selected')).toBe(true);
        title.click();
        expect(wrapper.emitted('select')?.[0]).toEqual(['title']);
        title.dispatchEvent(new Event('pointerover', { bubbles: true }));
        await nextTick();
        await wrapper.get('[aria-label="Duplicate Container"]').trigger('click');
        expect(wrapper.emitted('select')?.at(-1)).toEqual(['box']);
        expect(wrapper.emitted('duplicate')).toHaveLength(1);
        const payload = { kind: 'new', type: 'core.heading' };
        const drop = new Event('drop', { bubbles: true, cancelable: true });
        Object.assign(drop, { clientY: 0, dataTransfer: { getData: () => JSON.stringify(payload) } });
        title.dispatchEvent(drop);
        expect(wrapper.emitted('drop')?.[0]).toEqual([payload, 'box', 0]);
        const section = (id: string) => ({ id, type: 'core.container', settings: { tag: 'section' }, children: [] });
        const root = { id: 'root', type: 'core.container', children: [section('a'), section('b')] };
        await wrapper.setProps({ root });
        doc.body.innerHTML = '<div class="bkr-e-root"><section class="bkr-e-a"></section><section class="bkr-e-b"></section></div>';
        doc.querySelectorAll('section').forEach((node, i) => {
            node.getBoundingClientRect = () => new DOMRect(0, i * 150, 1100, 150);
        });
        await frame.trigger('load');
        const first = doc.querySelector('section')!;
        first.dispatchEvent(new Event('pointerover', { bubbles: true }));
        await nextTick();
        await wrapper.get('[aria-label="Delete Section"]').trigger('click');
        expect(wrapper.emitted('select')?.at(-1)).toEqual(['a']);
        expect(wrapper.emitted('remove')).toHaveLength(1);
        await wrapper.setProps({ disabled: true });
        first.dispatchEvent(new Event('pointerover', { bubbles: true }));
        await nextTick();
        expect(wrapper.find('[role="group"]').exists()).toBe(false);
        await wrapper.setProps({ disabled: false });
        const buttons = wrapper.findAll('.add-section');
        expect(buttons).toHaveLength(2);
        expect(buttons[0].attributes('style')).toContain('top: 150px');
        await buttons[0].trigger('click');
        expect(wrapper.emitted('drop')?.[1]).toEqual([{ kind: 'new', type: 'section' }, 'root', 1]);
        first.dispatchEvent(new Event('pointerover', { bubbles: true }));
        await nextTick();
        const transfer = { setData: vi.fn() };
        await wrapper.get('[aria-label="Drag to reorder section"]').trigger('dragstart', { dataTransfer: transfer });
        const second = doc.querySelectorAll('section')[1];
        for (const type of ['dragover', 'drop']) {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.assign(event, { clientY: 260, dataTransfer: transfer });
            second.dispatchEvent(event);
            if (type === 'dragover') expect(second.dataset.target).toBe('after');
        }
        expect(wrapper.emitted('drop')?.[2]).toEqual([{ kind: 'move', id: 'a' }, 'root', 2]);
        expect(second.dataset.target).toBeUndefined();
        await wrapper.setProps({ root: { ...root, children: [] } });
        expect(wrapper.findAll('.add-section')).toHaveLength(1);
        expect(wrapper.get('.add-section').classes()).toContain('top-1/2');
        await wrapper.get('.add-section').trigger('click');
        expect(wrapper.emitted('drop')?.[3]).toEqual([{ kind: 'new', type: 'section' }, 'root', 0]);
        const columns = ['left', 'right'].map((id) => ({ id, type: 'core.container' }));
        await wrapper.setProps({ root: { ...root, children: [{ ...section('row'), children: columns }] } });
        doc.body.innerHTML = '<div class="bkr-e-root"><section class="bkr-e-row"><div class="bkr-e-left"></div><div class="bkr-e-right"></div></section></div>';
        const [left, right] = doc.querySelectorAll<HTMLElement>('section > div');
        left.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
        right.getBoundingClientRect = () => new DOMRect(200, 0, 200, 100);
        await frame.trigger('load');
        left.dispatchEvent(new Event('pointerover', { bubbles: true }));
        await nextTick();
        await wrapper.get('[aria-label="Drag to reorder container"]').trigger('dragstart', { dataTransfer: transfer });
        for (const type of ['dragover', 'drop']) {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.assign(event, { clientX: 360, clientY: 20, dataTransfer: transfer });
            right.dispatchEvent(event);
            if (type === 'dragover') expect(right.dataset.target).toBe('right');
        }
        expect(wrapper.emitted('drop')?.[4]).toEqual([{ kind: 'move', id: 'left' }, 'row', 2]);
        await wrapper.setProps({ root: { ...root, children: [{ id: 'image', type: 'core.image', settings: { src: '' } }] } });
        doc.body.innerHTML = '<div class="bkr-e-root"><span class="bkr-e-image bkr-image-missing"></span></div>';
        await frame.trigger('load');
        const image = doc.querySelector('span')!;
        expect(image.dataset.prompt).toContain('Choose image');
        image.click();
        expect(wrapper.emitted('imageSettings')).toHaveLength(1);
        const src = 'https://www.youtube-nocookie.com/embed/abcdefghijk';
        const video = `<div class="bkr-e-video" data-bkr-type="core.video"><iframe src="${src}" title="Demo"></iframe></div>`;
        await wrapper.setProps({ html: video, root: { ...root, children: [{ id: 'video', type: 'core.video' }] } });
        expect(frame.attributes('sandbox')).toBe('allow-same-origin');
        expect(frame.attributes('srcdoc')).not.toContain('<iframe');
        const videoDocument = frame.attributes('srcdoc');
        if (!videoDocument) throw new Error('Missing canvas document');
        doc.body.innerHTML = videoDocument.split('<body>')[1];
        await frame.trigger('load');
        const dialog = wrapper.get('dialog').element;
        dialog.showModal = vi.fn();
        doc.querySelector('button')!.click();
        await nextTick();
        expect(dialog.showModal).toHaveBeenCalled();
        expect(wrapper.get('dialog iframe').attributes('src')).toBe(src + '?autoplay=1');
        await wrapper.get('dialog').trigger('close');
        expect(wrapper.find('dialog iframe').exists()).toBe(false);
        await wrapper.setProps({ preview: true, width: 390 });
        expect(wrapper.get('iframe').attributes('srcdoc')).toContain(video);
        expect(wrapper.find('.add-section').exists()).toBe(false);
        expect(wrapper.get('iframe').attributes('sandbox')).toBe('allow-scripts');
        expect(wrapper.get('iframe').attributes('srcdoc')).not.toContain('data-selected');
    } finally {
        wrapper.unmount();
        vi.unstubAllGlobals();
    }
});
