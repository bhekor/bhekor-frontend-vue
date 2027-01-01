import NotificationBell from '@/components/inbox/NotificationBell.vue';
import { apiData } from '@/lib/api';
import Notifications from '@/pages/Notifications.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/api', () => ({ apiData: vi.fn() }));
vi.mock('@/layouts/AppLayout.vue', () => ({ default: { template: '<slot/>' } }));
vi.mock('@inertiajs/vue3', () => ({ Head: { template: '<span/>' }, Link: { template: '<a><slot/></a>' } }));
const request = vi.mocked(apiData);
const item = { id: 'one', title: 'New post', message: 'Live now', created_at: new Date().toISOString(), read_at: null, category: 'content' };
function list(data: unknown[]) {
    return { data, meta: { unread_count: data.length, last_page: 1, categories: ['content'] } };
}
function render() {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    return mount(NotificationBell, { attachTo: document.body, global: { stubs: { PopoverPortal: { template: '<slot/>' } } } });
}
afterEach(() => {
    vi.unstubAllGlobals();
    request.mockReset();
    document.body.innerHTML = '';
});
describe('notification center', () => {
    it('filters history, marks unread and updates delivery preferences', async () => {
        request
            .mockResolvedValueOnce(list([{ ...item, read_at: item.created_at }]))
            .mockResolvedValueOnce({ data: { content: { in_app: true, email: false, mandatory: false } }, meta: {} })
            .mockResolvedValueOnce(list([{ ...item, read_at: item.created_at }]))
            .mockResolvedValueOnce({ data: { unread_count: 1 }, meta: {} })
            .mockResolvedValueOnce(list([]))
            .mockResolvedValueOnce({ data: { content: { in_app: true, email: true, mandatory: false } }, meta: {} });
        const wrapper = mount(Notifications);
        await flushPromises();
        await wrapper.get('[aria-label="Read status"] button:last-child').trigger('click');
        await flushPromises();
        expect(request).toHaveBeenCalledWith(expect.stringContaining('status=read'));
        await wrapper.get('li div button').trigger('click');
        await flushPromises();
        expect(request).toHaveBeenCalledWith('/api/v1/notifications/one/unread', { method: 'PATCH' });
        expect(wrapper.text()).toContain('No notifications');
        expect(wrapper.text()).toContain('Reset filters');
        await wrapper.get('[aria-label="content email"]').trigger('click');
        await flushPromises();
        expect(request).toHaveBeenCalledWith('/api/v1/notifications/preferences', expect.objectContaining({ method: 'PUT' }));
        expect((wrapper.get('[aria-label="content email"]').element as HTMLInputElement).checked).toBe(true);
        wrapper.unmount();
    });
});
describe('personal notification bell', () => {
    it('opens an internal destination after marking the item read', async () => {
        const destination = '/console/content';
        const assign = vi.fn();
        request
            .mockResolvedValueOnce({ data: { unread_count: 1 }, meta: {} })
            .mockResolvedValueOnce(list([{ ...item, action_url: destination }]))
            .mockResolvedValueOnce({ data: { unread_count: 0 }, meta: {} })
            .mockResolvedValue(list([]));
        const wrapper = render();
        await flushPromises();
        await wrapper.get('button').trigger('click');
        await flushPromises();
        vi.stubGlobal(
            'window',
            new Proxy(window, {
                get(target, key) {
                    return key === 'location' ? { assign } : Reflect.get(target, key);
                },
            }),
        );
        await wrapper.get('li button').trigger('click');
        await flushPromises();
        expect(assign).toHaveBeenCalledWith(destination);
        wrapper.unmount();
    });
    it('loads on open, marks an item and closes', async () => {
        request
            .mockResolvedValueOnce({ data: { unread_count: 1 }, meta: {} })
            .mockResolvedValueOnce(list([item]))
            .mockResolvedValueOnce({ data: { unread_count: 0 }, meta: {} })
            .mockResolvedValue(list([]));
        const wrapper = render();
        await flushPromises();
        const trigger = wrapper.get('button');
        expect(trigger.text()).toBe('1');
        await trigger.trigger('click');
        await flushPromises();
        expect(wrapper.text()).toContain('New post');
        expect(wrapper.get('[role=dialog]').classes()).toContain('w-[min(24rem,calc(100vw-24px))]');
        await wrapper.get('li button').trigger('click');
        await flushPromises();
        expect(request).toHaveBeenCalledWith('/api/v1/notifications/one/read', { method: 'PATCH' });
        expect(trigger.text()).toBe('');
        expect(wrapper.text()).toContain('No notifications');
        await trigger.trigger('click');
        await flushPromises();
        expect(wrapper.find('li').exists()).toBe(false);
        expect(trigger.attributes('aria-expanded')).toBe('false');
        wrapper.unmount();
    });
    it('retries after a failure and marks all read', async () => {
        request
            .mockResolvedValueOnce({ data: { unread_count: 1 }, meta: {} })
            .mockRejectedValueOnce(new Error())
            .mockResolvedValueOnce(list([item]))
            .mockResolvedValueOnce({ data: { unread_count: 0 }, meta: {} })
            .mockResolvedValue(list([]));
        const wrapper = render();
        await flushPromises();
        await wrapper.get('button').trigger('click');
        await flushPromises();
        await wrapper.get('[role=alert] button').trigger('click');
        await flushPromises();
        await wrapper.get('[role=dialog] button').trigger('click');
        await flushPromises();
        expect(request).toHaveBeenCalledWith('/api/v1/notifications/read-all', { method: 'PATCH' });
        expect(wrapper.text()).toContain('0 unread');
        wrapper.unmount();
    });
});
