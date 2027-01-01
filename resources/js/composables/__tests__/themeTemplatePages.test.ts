import { Select } from '@/components/ui/select';
import { createThemeTemplate, replaceTemplateAssignments, resolveThemeTemplates, updateThemeTemplate } from '@/lib/theme-builder-api';
import Create from '@/pages/builder/templates/Create.vue';
import Index from '@/pages/builder/templates/Index.vue';
import Show from '@/pages/builder/templates/Show.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

const listTemplates = vi.hoisted(() => vi.fn());
const allowed = ref(true);
vi.mock('@/composables/useCmsPermissions', () => ({
    useCmsPermissions: () => ({
        canCreateTemplates: allowed,
        canDeleteTemplates: allowed,
        canViewTemplates: ref(true),
        canUpdateTemplates: allowed,
        canManageTemplateAssignments: allowed,
    }),
}));
vi.mock('@/layouts/AppLayout.vue', () => ({ default: { template: '<div><slot /></div>' } }));
vi.mock('@inertiajs/vue3', () => ({ Head: { template: '<span />' }, Link: { template: '<a><slot /></a>' }, router: { visit: vi.fn() } }));
vi.mock('@/lib/admin-url', () => ({ adminUrl: (path: string) => path }));
vi.mock('@/lib/content-api', () => ({ listContentTypes: async () => [] }));
vi.mock('@/lib/taxonomy-api', () => ({ listTaxonomies: async () => ({ items: [] }) }));
vi.mock('@/shared/notifications', () => ({ toast: { success: vi.fn() }, notifyApiError: vi.fn() }));
vi.mock('@/lib/theme-builder-api', () => {
    const item = { id: 'example', title: 'Blog post', template_kind: 'single', status: 'draft', revision_number: 2, assignments: [] };
    return {
        listThemeTemplates: listTemplates,
        getThemeTemplate: async () => ({ ...item }),
        createThemeTemplate: vi.fn(async () => item),
        updateThemeTemplate: vi.fn(async () => item),
        replaceTemplateAssignments: vi.fn(async (_id, assignments) => assignments),
        resolveThemeTemplates: vi.fn(async () => ({ main: { title: 'Published home' } })),
    };
});

describe('Theme template dashboard', () => {
    beforeEach(() => {
        allowed.value = true;
        listTemplates.mockReset().mockResolvedValue({ items: [], meta: { total_pages: 1 } });
    });
    it('shows an empty library without invented templates', async () => {
        const page = mount(Index);
        await flushPromises();
        expect(page.text()).toContain('No templates yet.');
        expect(page.findAll('article')).toHaveLength(0);
        expect(page.text().replace(/\s+/g, ' ')).toContain('0–0 of 0 templates');
    });
    it('paginates loaded summaries once and searches across API pages', async () => {
        const items = Array.from({ length: 9 }, (_, index) => ({
            id: String(index),
            title: 'Article ' + index,
            status: 'draft',
            template_kind: 'single',
        }));
        listTemplates
            .mockResolvedValueOnce({ items: items.slice(0, 8), meta: { total_pages: 2 } })
            .mockResolvedValueOnce({ items: items.slice(8), meta: { total_pages: 2 } });
        const page = mount(Index);
        await flushPromises();
        expect(listTemplates).toHaveBeenNthCalledWith(2, expect.objectContaining({ page: 2 }));
        expect(page.findAll('article')).toHaveLength(8);
        await page.get('[aria-label="Next page"]').trigger('click');
        expect(page.findAll('article')).toHaveLength(1);
        expect(page.text()).toContain('Article 8');
        await page.get('input[placeholder="Search templates..."]').setValue('Article 0');
        expect(page.text()).toContain('Article 0');
        expect(page.text()).not.toContain('Article 8');
    });
    it('updates the type badge and guidance before submitting the creation payload', async () => {
        const page = mount(Create);
        expect(page.findAll('input[type=radio]')).toHaveLength(9);
        await page.get('input[value=footer]').setValue();
        await page.get('#tpl-title').setValue('Site links');
        expect(page.find('aside').exists()).toBe(false);
        expect(page.get('#kind-hint').text()).toContain('bottom of the site');
        expect(page.get('form').element.lastElementChild?.textContent).toContain('Footer');
        await page.get('form').trigger('submit');
        expect(createThemeTemplate).toHaveBeenCalledWith({ title: 'Site links', description: null, template_kind: 'footer' });
        page.unmount();
    });
    it('saves details, manages conditions and checks matches separately', async () => {
        const page = mount(Show, { props: { templateId: 'example' } });
        await flushPromises();
        const click = (text: string) =>
            page
                .findAll('button')
                .find((b) => b.text() === text)!
                .trigger('click');
        expect(page.get('h1').text()).toBe('Blog post');
        await page.get('#tpl-title').setValue('Article');
        await page.get('form').trigger('submit');
        await flushPromises();
        expect(updateThemeTemplate).toHaveBeenCalledWith('example', { title: 'Article', description: null });
        expect(page.find('select').exists()).toBe(false);
        const choose = async (id: string, value: string) => {
            const select = page.findAllComponents(Select).find((item) => item.props('id') === id)!;
            expect(select.props('options')?.some((option) => option.value === value)).toBe(true);
            select.vm.$emit('update:modelValue', value);
            await flushPromises();
        };
        await choose('cond-type', 'content.item');
        expect(page.get('#assignment-content').attributes('disabled')).toBeDefined();
        await choose('cond-type', 'content.posts');
        expect(page.get('#cond-type').text()).toContain('All posts');
        await page.get('#new-enabled').trigger('click');
        await click('Add assignment');
        expect(page.get('#assignment-enabled-0').attributes('aria-checked')).toBe('false');
        await page.get('#assignment-enabled-0').trigger('click');
        expect(replaceTemplateAssignments).not.toHaveBeenCalled();
        await click('Save assignments');
        await flushPromises();
        expect(replaceTemplateAssignments).toHaveBeenCalledWith('example', [
            { condition_type: 'content.posts', condition_data: {}, is_enabled: true },
        ]);
        await click('Check matches');
        await flushPromises();
        expect(resolveThemeTemplates).toHaveBeenCalledWith({ context_type: 'homepage' });
        expect(page.get('aside').text()).toContain('Published home');
        await choose('resolve-context', 'search');
        expect(page.get('aside').text()).not.toContain('Published home');
        page.unmount();
    });
    it('preserves permission restrictions', async () => {
        allowed.value = false;
        const create = mount(Create);
        expect(create.find('form').exists()).toBe(false);
        const show = mount(Show, { props: { templateId: 'example' } });
        await flushPromises();
        expect(show.get('#tpl-title').attributes('disabled')).toBeDefined();
        expect(show.find('#cond-type').exists()).toBe(false);
        create.unmount();
        show.unmount();
    });
});
