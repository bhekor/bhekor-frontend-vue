import { apiData } from '@/lib/api';
import { clearWebsiteCache, getSettingsGroup, resetSetting, updateSettingsGroup } from '@/lib/settings-api';
import Discussion from '@/pages/website-settings/Discussion.vue';
import Email from '@/pages/website-settings/Email.vue';
import Integrations from '@/pages/website-settings/Integrations.vue';
import Media from '@/pages/website-settings/Media.vue';
import Permalinks from '@/pages/website-settings/Permalinks.vue';
import Reading from '@/pages/website-settings/Reading.vue';
import Runtime from '@/pages/website-settings/Runtime.vue';
import Security from '@/pages/website-settings/Security.vue';
import Seo from '@/pages/website-settings/Seo.vue';
import Writing from '@/pages/website-settings/Writing.vue';
import type { SettingsGroup } from '@/types/settings';
import { flushPromises, mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import { ref } from 'vue';

vi.mock('@/layouts/AppLayout.vue', () => ({ default: { template: '<div><slot/></div>' } }));
vi.mock('@/components/media/MediaPicker.vue', () => ({ default: { template: '<div/>' } }));
vi.mock('@/lib/media-api', () => ({ mediaFileUrl: vi.fn() }));
vi.mock('@/lib/content-api', () => ({ listContents: vi.fn() }));
vi.mock('@/lib/admin-url', () => ({ adminUrl: (path: string) => path, getAdminPath: () => 'console', setAdminPath: vi.fn() }));
vi.mock('@/lib/taxonomy-api', () => ({ listTerms: async () => ({ items: [] }) }));
vi.mock('@/lib/settings-api', () => ({ getSettingsGroup: vi.fn(), resetSetting: vi.fn(), updateSettingsGroup: vi.fn(), clearWebsiteCache: vi.fn() }));
vi.mock('@/lib/api', () => ({
    ApiClientError: Error,
    apiFieldErrorsToMap: () => ({}),
    apiData: vi.fn(async () => ({ data: { checks: {}, information: [], environment: [], pattern: '/posts/%postname%' } })),
}));
vi.mock('@/shared/notifications', () => ({ toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() }, notifyApiError: vi.fn() }));
vi.mock('@/composables/useCmsPermissions', () => ({
    useCmsPermissions: () => ({ canViewSettings: ref(true), canUpdateSettings: ref(true), canViewContent: ref(false), canManageSettings: ref(true) }),
}));
vi.mock('@/composables/useUnsavedChanges', () => ({ useUnsavedChanges: vi.fn() }));
vi.mock('@inertiajs/vue3', () => ({
    Head: { template: '<span/>' },
    Link: { template: '<a><slot/></a>' },
    usePage: () => ({ props: { cms: {} } }),
    router: { visit: vi.fn() },
}));

const sections = [
    [
        'writing',
        Writing,
        'autosave revisions word_count format editor category schedule authors review status expiration patterns embeds markdown suggest focus title content length',
    ],
    ['reading', Reading, 'homepage_display home blog posts_per_page layout excerpt image author items feed feed_image pages custom results'],
    [
        'seo',
        Seo,
        'meta_title meta_description indexable social_image_media_id keywords home intro google bing yandex graph cards fallback schema type strip canonical',
    ],
    ['email', Email, 'name from reply method host port encryption username password auth registration password_reset published comments updates'],
    ['discussion', Discussion, 'posts pages approval identity cookies queue trash per_page order threaded depth avatars avatar size'],
    ['media', Media, 'directory organization subsizes metadata replace jpeg webp generate modern resize dimension sizes driver limit types'],
    ['runtime', Runtime, 'maintenance message'],
    ['integrations', Integrations, 'rest webhooks enabled measurement container matomo_site'],
    ['permalinks', Permalinks, 'choice custom'],
] as const;
for (const [group, component, fields] of sections) {
    it(group + ' loads and submits changed controls and can discard edits', async () => {
        const data = {
            key: group,
            settings: fields.split(' ').map((field) => ({ key: group + '.' + field, value: field === 'enabled' ? [] : null, default: null })),
        } as unknown as SettingsGroup;
        vi.mocked(getSettingsGroup).mockResolvedValue(data);
        vi.mocked(updateSettingsGroup).mockResolvedValue({ group: data, meta: {} });
        vi.spyOn(window, 'confirm').mockReturnValue(true);
        const w = mount(component as import('vue').Component);
        await flushPromises();
        expect(getSettingsGroup).toHaveBeenCalledWith(group);
        expect(w.find('[role=alert]').exists()).toBe(false);
        const controls = w
            .findAll(group === 'permalinks' ? 'input[type=radio]' : 'input[role=switch]')
            .filter((c) => !c.attributes().disabled && !(c.element as HTMLInputElement).disabled);
        expect(controls.length).toBeGreaterThan(0);
        for (const control of controls) {
            const input = control.element as HTMLInputElement;
            if (input.type === 'radio' && input.checked) continue;
            await control.setValue(!input.checked);
            await w.get('form').trigger('submit');
            await flushPromises();
            expect(updateSettingsGroup).toHaveBeenCalledWith(group, expect.any(Object));
            vi.mocked(updateSettingsGroup).mockClear();
        }
        if (group === 'permalinks') {
            const actions = w.findAll('button');
            await actions.find((b) => b.text().includes('Regenerate Rewrite Rules'))!.trigger('click');
            await flushPromises();
            expect(apiData).toHaveBeenCalledWith('/api/v1/settings/rebuild-permalinks', { method: 'POST' });
            await actions.find((b) => b.text().includes('Clear Permalink Cache'))!.trigger('click');
            await flushPromises();
            expect(clearWebsiteCache).toHaveBeenCalledOnce();
        }
        const discard = w.findAll('button').find((b) => b.text().includes('Discard Changes'));
        expect(discard).toBeDefined();
        await discard!.trigger('click');
        expect(updateSettingsGroup).not.toHaveBeenCalled();
        w.unmount();
    });
}

it('previews, discards and confirms security path changes and reset', async () => {
    const group = {
        key: 'security',
        settings: [{ key: 'security.admin_path', type: 'string', value: 'console', is_set: true, read_only: false }],
    } as SettingsGroup;
    vi.mocked(getSettingsGroup).mockResolvedValue(group);
    vi.mocked(updateSettingsGroup).mockResolvedValue({ group, meta: {} });
    vi.mocked(resetSetting).mockResolvedValue({ setting: group.settings[0], meta: {} });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const wrapper = mount(Security);
    await flushPromises();
    expect(wrapper.get('nav [aria-current=page]').text()).toBe('Security');
    const field = wrapper.get<HTMLInputElement>('#admin-path');
    expect(field.element.value).toBe('console');
    await field.setValue('new-path');
    await flushPromises();
    expect(wrapper.get('dl').text()).toContain('/new-path/login');
    expect(wrapper.get('dl').text()).toContain('/new-path/dashboard');
    await wrapper.get('form').trigger('submit');
    expect(updateSettingsGroup).not.toHaveBeenCalled();
    const [reset, discard] = wrapper.findAll('footer button');
    await discard.trigger('click');
    await flushPromises();
    expect(field.element.value).toBe('console');
    await field.setValue('new-path');
    await flushPromises();
    confirm.mockReturnValue(true);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(updateSettingsGroup).toHaveBeenCalledWith('security', { 'security.admin_path': 'new-path' });
    await reset.trigger('click');
    await flushPromises();
    expect(resetSetting).toHaveBeenCalledWith('security.admin_path');
    wrapper.unmount();
});
