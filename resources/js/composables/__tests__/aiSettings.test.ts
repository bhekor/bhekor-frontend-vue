import { Select } from '@/components/ui/select';
import { apiRequest } from '@/lib/api';
import Ai from '@/pages/website-settings/Ai.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
vi.mock('@/lib/api', () => ({ apiRequest: vi.fn() }));
vi.mock('@/lib/admin-url', () => ({ adminUrl: (s: string) => s }));
vi.mock('@/layouts/AppLayout.vue', () => ({ default: { template: '<slot/>' } }));
vi.mock('@inertiajs/vue3', () => ({ Head: { template: '<div/>' }, Link: { template: '<a><slot/></a>' } }));
it('prefills editable endpoints, clears secrets on switching and never refills a saved key', async () => {
    const preferences = { mode: 'platform', prefer: 'personal', fallback: false, primary: 'openai', profiles: {} };
    const catalog = {
        openai: { name: 'OpenAI', endpoint: 'https://api.openai.com/v1/chat/completions', suggestion: 'sample' },
        gemini: { name: 'Gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta/models', suggestion: 'gemini' },
    };
    const page = mount(Ai, {
        props: {
            preferences,
            editable: true,
            catalog,
            platform: [{ id: 'platform:gemini', provider: 'gemini', source: 'platform', name: 'Google Gemini', model: 'gemini-flash-lite-latest' }],
        },
        global: { stubs: { SettingsNav: true, SettingsHeading: true } },
    });
    expect(page.get('li').text()).toContain('Google Gemini');
    expect(page.get('li').text()).toContain('gemini-flash-lite-latest');
    expect(page.get('li').text()).toContain('Default');
    await page.get('input[value="personal"]').setValue();
    expect(page.get<HTMLInputElement>('input[type=url]').element.value).toBe(catalog.openai.endpoint);
    await page.get('input[type=password]').setValue('test-key');
    expect(page.get('#ai-provider').text()).toContain('OpenAI');
    page.getComponent(Select).vm.$emit('update:modelValue', 'gemini');
    await flushPromises();
    expect(page.get('#ai-provider').text()).toContain('Gemini');
    expect(page.get<HTMLInputElement>('input[type=password]').element.value).toBe('');
    expect(page.get<HTMLInputElement>('input[type=url]').element.value).toBe(catalog.gemini.endpoint);
    const endpoint = 'https://approved.example/models';
    await page.get('input[type=url]').setValue(endpoint);
    await page.get('input[type=password]').setValue('new-key');
    vi.mocked(apiRequest).mockResolvedValue({ data: { ...preferences, profiles: { gemini: { endpoint, enabled: true, model: 'gemini' } } } });
    await page.get('form').trigger('submit');
    await flushPromises();
    expect(JSON.parse(String(vi.mocked(apiRequest).mock.calls[0][1]?.body))).toMatchObject({
        provider: 'gemini',
        endpoint,
        key: 'new-key',
        mode: 'personal',
    });
    expect(page.get<HTMLInputElement>('input[type=password]').element.value).toBe('');
    expect(page.text()).toContain('Configuration saved.');
});
