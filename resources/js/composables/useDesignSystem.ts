import { getDesignSystem } from '@/lib/design-system-api';
import type { DesignSystemPayload, DesignSystemTokens, DesignToken } from '@/types/design-system';
import { TOKEN_PREFIX } from '@/types/design-system';
import { onMounted, ref, shallowRef } from 'vue';

const cached = shallowRef<DesignSystemPayload | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
let loadPromise: Promise<DesignSystemPayload | null> | null = null;

export function useDesignSystem() {
    async function refresh(force = false): Promise<DesignSystemPayload | null> {
        if (!force && cached.value) {
            return cached.value;
        }
        if (loadPromise && !force) {
            return loadPromise;
        }

        loading.value = true;
        error.value = null;
        loadPromise = (async () => {
            try {
                const payload = await getDesignSystem();
                cached.value = payload;
                return payload;
            } catch (err) {
                error.value = err instanceof Error ? err.message : 'Unable to load design system.';
                return cached.value;
            } finally {
                loading.value = false;
                loadPromise = null;
            }
        })();

        return loadPromise;
    }

    function invalidate(): void {
        cached.value = null;
    }

    function setCache(payload: DesignSystemPayload): void {
        cached.value = payload;
    }

    function tokensFor(category: keyof DesignSystemTokens): Record<string, DesignToken> {
        return cached.value?.tokens?.[category] ?? {};
    }

    function colorOptions(): { path: string; label: string; value: string }[] {
        return Object.entries(tokensFor('colors')).map(([key, token]) => ({
            path: `colors.${key}`,
            label: token.label || key,
            value: typeof token.value === 'string' ? token.value : '',
        }));
    }

    function spacingOptions(): { path: string; label: string; value: string }[] {
        return Object.entries(tokensFor('spacing')).map(([key, token]) => ({
            path: `spacing.${key}`,
            label: token.label || key,
            value: typeof token.value === 'string' ? token.value : '',
        }));
    }

    function typographyOptions(): { path: string; label: string }[] {
        return Object.entries(tokensFor('typography')).map(([key, token]) => ({
            path: `typography.${key}`,
            label: token.label || key,
        }));
    }

    function radiiOptions(): { path: string; label: string; value: string }[] {
        return Object.entries(tokensFor('radii')).map(([key, token]) => ({
            path: `radii.${key}`,
            label: token.label || key,
            value: typeof token.value === 'string' ? token.value : '',
        }));
    }

    function isTokenRef(value: unknown): boolean {
        return typeof value === 'string' && value.startsWith(TOKEN_PREFIX);
    }

    onMounted(() => {
        void refresh();
    });

    return {
        designSystem: cached,
        loading,
        error,
        refresh,
        invalidate,
        setCache,
        tokensFor,
        colorOptions,
        spacingOptions,
        typographyOptions,
        radiiOptions,
        isTokenRef,
        TOKEN_PREFIX,
    };
}
