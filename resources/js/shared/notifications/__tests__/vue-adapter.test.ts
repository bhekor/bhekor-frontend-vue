import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { NotificationManager } from '../manager';
import { createToast } from '../toast';
import { useNotifications } from '../vue';
import ToastContainer from '../vue/ToastContainer.vue';

describe('Vue ToastContainer adapter', () => {
    let manager: NotificationManager;
    let toast: ReturnType<typeof createToast>;

    beforeEach(() => {
        vi.useFakeTimers();
        manager = new NotificationManager({ animations: false });
        toast = createToast(manager);
    });

    afterEach(() => {
        manager.clear();
        vi.useRealTimers();
    });

    it('renders visible notifications with accessible roles and type metadata', async () => {
        const wrapper = mount(ToastContainer, { props: { manager } });

        toast.success('Settings saved successfully');
        toast.error('Unable to publish page', { title: 'Publish failed' });
        await wrapper.vm.$nextTick();

        const items = wrapper.findAll('.bkr-toast');
        expect(items).toHaveLength(2);
        expect(items[0].attributes('role')).toBe('status');
        expect(items[0].attributes('aria-live')).toBe('polite');
        expect(items[0].attributes('data-type')).toBe('success');
        expect(items[0].text()).toContain('Settings saved successfully');
        expect(items[1].attributes('role')).toBe('alert');
        expect(items[1].attributes('aria-live')).toBe('assertive');
        expect(items[1].text()).toContain('Publish failed');
        expect(items[1].text()).toContain('Unable to publish page');
    });

    it('renders messages as plain text and never injects HTML', async () => {
        const wrapper = mount(ToastContainer, { props: { manager } });
        const payload = '<img src=x onerror="alert(1)"><script>window.__xss = true</script>';

        toast.info(payload, { title: '<b>Unsafe title</b>' });
        await wrapper.vm.$nextTick();

        expect(wrapper.find('.bkr-toast').text()).toContain(payload);
        expect(wrapper.find('.bkr-toast').text()).toContain('<b>Unsafe title</b>');
        expect(wrapper.find('img').exists()).toBe(false);
        expect(wrapper.find('script').exists()).toBe(false);
        expect((window as never as Record<string, unknown>).__xss).toBeUndefined();
    });

    it('dismisses via the accessible close button', async () => {
        const wrapper = mount(ToastContainer, { props: { manager } });
        toast.success('Dismiss me');
        await wrapper.vm.$nextTick();

        const close = wrapper.get('button[aria-label="Dismiss notification"]');
        await close.trigger('click');

        expect(manager.getVisible()).toHaveLength(0);
        await wrapper.vm.$nextTick();
        expect(wrapper.findAll('.bkr-toast')).toHaveLength(0);
    });

    it('hides the close button when the notification is not dismissible', async () => {
        const wrapper = mount(ToastContainer, { props: { manager } });
        manager.configure({ showCloseButton: false });
        toast.info('Non-dismissible');
        await wrapper.vm.$nextTick();

        expect(wrapper.find('button[aria-label="Dismiss notification"]').exists()).toBe(false);
    });

    it('runs action callbacks and dismisses by default', async () => {
        const onClick = vi.fn();
        const wrapper = mount(ToastContainer, { props: { manager } });
        toast.success('Page deleted', { action: { label: 'Undo', onClick } });
        await wrapper.vm.$nextTick();

        const action = wrapper.get('button:not([aria-label])');
        expect(action.text()).toBe('Undo');
        await action.trigger('click');

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(manager.getVisible()).toHaveLength(0);
    });

    it('keeps the toast when dismissOnClick is false and swallows action errors', async () => {
        const onClick = vi.fn(() => {
            throw new Error('handler failure');
        });
        const wrapper = mount(ToastContainer, { props: { manager } });
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        toast.info('Retry', { action: { label: 'Retry', onClick, dismissOnClick: false } });
        await wrapper.vm.$nextTick();

        await wrapper.get('button').trigger('click');
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(manager.getVisible()).toHaveLength(1);
        expect(consoleSpy).not.toHaveBeenCalled();
    });

    it('pauses on pointer hover and resumes on leave', async () => {
        const wrapper = mount(ToastContainer, { props: { manager } });
        const id = toast.info('Hover me', { duration: 1000 });
        await wrapper.vm.$nextTick();

        const item = wrapper.get('.bkr-toast');
        await item.trigger('mouseenter');
        expect(manager.getVisible()[0].paused).toBe(true);
        expect(item.classes()).toContain('bkr-toast--paused');

        vi.advanceTimersByTime(10_000);
        expect(manager.getVisible()).toHaveLength(1);

        await item.trigger('mouseleave');
        expect(manager.getVisible()[0].paused).toBe(false);
        vi.advanceTimersByTime(1000);
        expect(manager.getVisible()).toHaveLength(0);
        void id;
    });

    it('shows progress only for timed notifications and pauses its animation class', async () => {
        const wrapper = mount(ToastContainer, { props: { manager } });
        toast.success('Timed', { duration: 4000 });
        toast.error('Persistent', { duration: 0 });
        await wrapper.vm.$nextTick();

        const items = wrapper.findAll('.bkr-toast');
        expect(items[0].find('.bkr-toast__progress').exists()).toBe(true);
        expect(items[0].find('.bkr-toast__progress-bar').attributes('style')).toContain('animation-duration: 4000ms');
        expect(items[1].find('.bkr-toast__progress').exists()).toBe(false);

        await items[0].trigger('mouseenter');
        expect(items[0].find('.bkr-toast__progress-bar').attributes('data-paused')).toBe('true');
    });

    it('applies configured desktop and mobile positions', async () => {
        const wrapper = mount(ToastContainer, { props: { manager } });
        manager.configure({ position: 'bottom-left', mobilePosition: 'bottom-center' });
        await wrapper.vm.$nextTick();

        const container = wrapper.get('section[aria-label="Notifications"]');
        expect(container.attributes('data-position')).toBe('bottom-left');
        expect(container.attributes('data-mobile-position')).toBe('bottom-center');
        expect(container.classes().join(' ')).toContain('sm:left-4');
        expect(container.classes().join(' ')).toContain('bottom-4');
    });

    it('supports Escape to dismiss', async () => {
        const wrapper = mount(ToastContainer, { props: { manager } });
        toast.info('Press escape');
        await wrapper.vm.$nextTick();

        await wrapper.get('.bkr-toast').trigger('keydown.esc');
        expect(manager.getVisible()).toHaveLength(0);
    });

    it('cleans up its manager subscription on unmount', async () => {
        const unsubscribeSpy = vi.fn();
        const originalSubscribe = manager.subscribe.bind(manager);
        const subscribeSpy = vi.spyOn(manager, 'subscribe').mockImplementation((listener) => {
            const unsubscribe = originalSubscribe(listener);
            return () => {
                unsubscribeSpy();
                unsubscribe();
            };
        });

        const wrapper = mount(ToastContainer, { props: { manager } });
        expect(subscribeSpy).toHaveBeenCalledTimes(1);
        wrapper.unmount();
        expect(unsubscribeSpy).toHaveBeenCalledTimes(1);

        // Showing after unmount must not throw or touch the unmounted component.
        expect(() => toast.info('After unmount')).not.toThrow();
    });
});

describe('Vue useNotifications composable', () => {
    it('exposes a reactive snapshot that updates on show and cleans up on unmount', async () => {
        const manager = new NotificationManager({ animations: false });
        const toast = createToast(manager);
        let update: (() => void) | null = null;

        const Host = defineComponent({
            setup() {
                const snapshot = useNotifications(manager);
                update = () => {
                    void snapshot;
                };
                return () => h('div', `${snapshot.value.visible.length}`);
            },
        });

        const wrapper = mount(Host);
        expect(wrapper.text()).toBe('0');

        toast.success('One');
        await wrapper.vm.$nextTick();
        expect(wrapper.text()).toBe('1');

        wrapper.unmount();
        expect(() => toast.info('Two')).not.toThrow();
        void update;
        manager.clear();
    });
});
