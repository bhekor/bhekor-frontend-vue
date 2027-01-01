import { useDashboardNavigation } from '@/composables/useDashboardNavigation';
import { useDeveloperMode } from '@/composables/useDeveloperMode';
import { expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';

const auth = vi.hoisted(() => ({ user: { id: 1 } }));
vi.mock('@inertiajs/vue3', () => ({ usePage: () => ({ props: { auth } }) }));
vi.mock('@/composables/useCmsPermissions', () => ({
    useCmsPermissions: () => new Proxy({}, { get: (_, key) => ref(key !== 'canViewTemplates') }),
}));

it('keeps developer navigation opt-in per account and respects permissions', async () => {
    vi.stubGlobal('localStorage', (globalThis as unknown as { jsdom: { window: Window } }).jsdom.window.localStorage);
    const scope = effectScope();
    try {
        const navigation = scope.run(useDashboardNavigation)!;
        const mode = scope.run(useDeveloperMode)!;
        const paths = () => navigation.value.flatMap(section => section.entries.map(entry => entry.path));
        expect(paths()).not.toContain('/builder');
        expect(paths()).toContain('/content?type=page');
        mode.value = true;
        await nextTick();
        expect(paths()).toContain('/builder');
        expect(paths()).toContain('/builder/design-system');
        expect(paths()).not.toContain('/builder/templates');
        auth.user.id = 2;
        expect(scope.run(useDeveloperMode)!.value).toBe(false);
        auth.user.id = 1;
        expect(scope.run(useDeveloperMode)!.value).toBe(true);
        mode.value = false;
        await nextTick();
        expect(paths()).not.toContain('/builder');
    } finally {
        scope.stop();
        vi.unstubAllGlobals();
    }
});
