import { getSettingsGroup, updateSettingsGroup } from '@/lib/settings-api';
import { usePreferences } from '@/pages/website-settings/usePreferences';
import type { SettingsGroup } from '@/types/settings';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';

const permission = ref(true);
vi.mock('@/composables/useCmsPermissions', () => ({ useCmsPermissions: () => ({ canUpdateSettings: permission }) }));
vi.mock('@/composables/useUnsavedChanges', () => ({ useUnsavedChanges: vi.fn() }));
vi.mock('@/lib/settings-api', () => ({ getSettingsGroup: vi.fn(), updateSettingsGroup: vi.fn() }));
vi.mock('@/lib/api', () => ({ apiFieldErrorsToMap: () => ({ 'reading.posts_per_page': 'Out of range' }) }));
vi.mock('@/shared/notifications', () => ({ toast: { success: vi.fn(), info: vi.fn() }, notifyApiError: vi.fn() }));

const data = (posts = 25) =>
    ({
        key: 'reading',
        settings: [
            { key: 'reading.posts_per_page', value: posts, default: 10 },
            { key: 'reading.homepage_display', value: 'latest_posts', default: 'latest_posts' },
        ],
    }) as SettingsGroup;
const Editor = defineComponent({
    setup() {
        return usePreferences(
            'reading',
            { posts: 10, staticPage: false },
            { posts: 'reading.posts_per_page', staticPage: 'reading.homepage_display' },
        );
    },
    template:
        '<form @submit.prevent="save"><input type="number" v-model.number="form.posts" :disabled="disabled"><button type="submit">Save</button></form>',
});
beforeEach(() => {
    permission.value = true;
    vi.mocked(getSettingsGroup).mockResolvedValue(data());
});
it('hydrates, submits only changed keys, and adopts the server response', async () => {
    const w = mount(Editor);
    expect(w.vm.disabled).toBe(true);
    await flushPromises();
    expect(w.vm.form.posts).toBe(25);
    await w.get('input').setValue('33');
    vi.mocked(updateSettingsGroup).mockResolvedValue({ group: data(32), meta: {} });
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(updateSettingsGroup).toHaveBeenCalledWith('reading', { 'reading.posts_per_page': 33 });
    expect(w.vm.form.posts).toBe(32);
    expect(w.vm.dirty).toBe(false);
    w.unmount();
});
it('keeps failed values and supports discard and confirmed default staging', async () => {
    const w = mount(Editor);
    await flushPromises();
    w.vm.form.posts = 200;
    vi.mocked(updateSettingsGroup).mockRejectedValueOnce(new Error());
    await w.vm.save();
    expect(w.vm.error).toContain('Out of range');
    expect(w.vm.form.posts).toBe(200);
    expect(w.vm.dirty).toBe(true);
    w.vm.discard();
    expect(w.vm.form.posts).toBe(25);
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    w.vm.reset();
    expect(w.vm.form.posts).toBe(25);
    w.vm.reset();
    expect(w.vm.form.posts).toBe(10);
    expect(updateSettingsGroup).toHaveBeenCalledTimes(1);
    w.unmount();
});
it('blocks updates while read-only and recovers from load failure', async () => {
    permission.value = false;
    vi.mocked(getSettingsGroup).mockRejectedValueOnce(new Error());
    const w = mount(Editor);
    await flushPromises();
    expect(w.vm.ready).toBe(false);
    await w.vm.load();
    expect(w.vm.disabled).toBe(true);
    w.vm.form.staticPage = true;
    await w.vm.save();
    expect(updateSettingsGroup).not.toHaveBeenCalled();
    w.unmount();
});
