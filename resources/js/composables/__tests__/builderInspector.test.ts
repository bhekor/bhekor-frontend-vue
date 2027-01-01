import SettingsPanel from '@/components/builder/editor/SettingsPanel.vue';
import type { BuilderWidget } from '@/types/builder';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
vi.mock('@/components/media/MediaPicker.vue', () => ({ default: { template: '<div />' } }));
vi.mock('@/lib/media-api', () => ({ mediaFileUrl: (id: string) => '/media/' + id }));
vi.mock('@/lib/navigation-api', () => ({ listMenus: async () => ({ items: [] }), listMenuLocations: async () => [] }));
vi.mock('@/lib/design-system-api', () => ({ getDesignSystem: async () => ({ tokens: {} }) }));
vi.mock('@/lib/api', () => ({}));
vi.mock('@/shared/notifications', () => ({}));
vi.mock('@/composables/useCmsPermissions', () => ({ useCmsPermissions: () => ({ canDevelopThemes: true }) }));

function panel(name: string, tab: 'content' | 'style' | 'advanced' = 'content') {
    const type = 'core.' + name;
    const key = name === 'template_part' ? 'key' : 'placeholder';
    const widget = { type, name, settings_schema: { properties: { [key]: { type: 'string' } } } } as unknown as BuilderWidget;
    return mount(SettingsPanel, {
        props: {
            element: { id: 'test-id', type, settings: { text: '🍀 Hello' } },
            tab,
            widgets: [widget],
            viewport: 'desktop',
            isRoot: false,
            canSave: true,
            resolveStyle: () => ({ value: undefined, inherited: false }),
        },
    });
}
describe('Widget inspector', () => {
    it('edits gradients and overlays independently', async () => {
        const wrapper = panel('container', 'style');
        await wrapper.get('[aria-label="Background gradient"]').trigger('click');
        await wrapper.get('[aria-label="Background overlay"]').trigger('click');
        expect(wrapper.emitted('updateStyle')?.[0]).toMatchObject(['background', { gradient: { type: 'linear', angle: 135 } }]);
        expect(wrapper.emitted('updateStyle')?.[1]).toMatchObject(['background', { overlay: { opacity: 40 } }]);
        await wrapper.setProps({
            viewport: 'mobile',
            resolveStyle: (_, group, key) => ({
                value: group === 'background' && key === 'overlay' ? { color: '#123456', opacity: 40 } : undefined,
                inherited: true,
            }),
        });
        await wrapper.get('[aria-label="overlay opacity"]').setValue('65');
        expect(wrapper.emitted('updateStyle')?.at(-1)).toEqual(['background', { overlay: { color: '#123456', opacity: 65 } }]);
        await wrapper.get('[aria-label="Background overlay"]').trigger('click');
        expect(wrapper.emitted('updateStyle')?.at(-1)).toEqual(['background', { overlay: 'none' }]);
        wrapper.unmount();
    });
    it('accepts image IDs and URLs for container backgrounds', async () => {
        const wrapper = panel('container', 'style');
        await wrapper.get('fieldset button').trigger('click');
        const picker = wrapper.findComponent((await import('@/components/media/MediaPicker.vue')).default);
        expect(picker.attributes('open')).toBeDefined();
        picker.vm.$emit('confirm', [{ id: 'photo', mime_type: 'image/jpeg' }]);
        expect(wrapper.emitted('updateStyle')?.[0]).toEqual(['background', { image: { media_id: 'photo' } }]);
        const url = wrapper.get('[aria-label="Background image URL"]');
        await url.setValue('javascript:alert(1)');
        await url.trigger('keydown.enter');
        expect(wrapper.emitted('updateStyle')).toHaveLength(1);
        await url.setValue('/cover.png');
        await url.trigger('keydown.enter');
        expect(wrapper.emitted('updateStyle')?.[1]).toEqual(['background', { image: '/cover.png' }]);
        wrapper.unmount();
    });
    it.each([
        'container',
        'grid',
        'spacer',
        'divider',
        'heading',
        'text',
        'image',
        'button',
        'navigation',
        'search',
        'template_part',
        'icon',
        'gallery',
        'video',
        'audio',
        'map',
        'embed',
        'alert',
        'list',
        'quote',
    ])('provides editable controls for %s', async (name) => {
        const wrapper = panel(name);
        expect(wrapper.text()).not.toContain('test-id');
        expect(wrapper.find('.content input,.content textarea,.content select').exists()).toBe(true);
        await wrapper.setProps({ tab: 'style' });
        expect(wrapper.text()).toContain('Spacing');
        await wrapper.get('[aria-label="Padding Top"]').setValue('16');
        expect(wrapper.emitted('updateStyle')?.at(-1)).toEqual(['spacing', { padding: '16px' }]);
        expect(wrapper.text().includes('Typography')).toBe(
            !['image', 'video', 'audio', 'map', 'gallery', 'embed', 'divider', 'spacer', 'icon'].includes(name),
        );
        await wrapper.setProps({ tab: 'advanced', disabled: true });
        expect(wrapper.text()).toContain('Responsive visibility');
        expect(wrapper.findAll('select,input,textarea').every((field) => field.attributes('disabled') !== undefined)).toBe(true);
        wrapper.unmount();
    });
    it('sizes videos with percentage widths, pixel heights and aspect ratios', async () => {
        const wrapper = panel('video', 'style');
        await wrapper.get('[aria-label="Width slider"]').setValue('75');
        await wrapper.get('[aria-label="Height slider"]').setValue('480');
        await wrapper.get('option[value="4 / 3"]').setValue();
        expect(wrapper.emitted('updateStyle')).toEqual([
            ['sizing', { width: '75%' }],
            ['sizing', { height: '480px' }],
            ['sizing', { aspectRatio: '4 / 3' }],
        ]);
        wrapper.unmount();
    });
    it('emits portable size and linked spacing values', async () => {
        const wrapper = panel('heading', 'style');
        await wrapper.get('[aria-label="Size slider"]').setValue('64');
        expect(wrapper.emitted('updateStyle')?.[0]).toEqual(['typography', { fontSize: '64px' }]);
        await wrapper.get('[aria-label="Padding Top"]').setValue('16');
        expect(wrapper.emitted('updateStyle')?.at(-1)).toEqual(['spacing', { padding: '16px' }]);
        await wrapper.get('[aria-label="Link Padding sides"]').trigger('click');
        await wrapper.get('[aria-label="Padding Left"]').setValue('10');
        expect(wrapper.emitted('updateStyle')?.at(-1)).toEqual(['spacing', { padding: '0 0 0 10px' }]);
        wrapper.unmount();
    });
    it('stores Unicode code point offsets when formatting text', async () => {
        const wrapper = panel('text');
        const field = wrapper.get('textarea');
        field.element.setSelectionRange(3, 8);
        await field.trigger('select');
        await wrapper.get('[aria-label="bold"]').trigger('click');
        expect(wrapper.emitted('updateSettings')?.[0]).toEqual([{ inlines: [{ start: 2, end: 7, marks: ['bold'] }] }]);
        wrapper.unmount();
    });
});
