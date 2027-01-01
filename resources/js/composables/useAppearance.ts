import { onMounted, ref } from 'vue';

export type Appearance = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'appearance';
const DEFAULT_APPEARANCE: Appearance = 'light';
const VALID_APPEARANCES = new Set<Appearance>(['light', 'dark', 'system']);

const appearance = ref<Appearance>(DEFAULT_APPEARANCE);
let mediaQuery: MediaQueryList | null = null;
let initialized = false;

function getSavedAppearance(): Appearance | null {
    if (typeof window === 'undefined') {
        return null;
    }

    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved && VALID_APPEARANCES.has(saved as Appearance) ? (saved as Appearance) : null;
}

export function updateTheme(value: Appearance) {
    if (typeof document === 'undefined') {
        return;
    }

    if (value === 'system') {
        const systemTheme = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        document.documentElement.classList.toggle('dark', systemTheme === 'dark');
    } else {
        document.documentElement.classList.toggle('dark', value === 'dark');
    }
}

const handleSystemThemeChange = () => {
    const currentAppearance = getSavedAppearance() ?? DEFAULT_APPEARANCE;
    if (currentAppearance === 'system') {
        updateTheme('system');
    }
};

export function initializeTheme() {
    if (typeof window === 'undefined') {
        return;
    }

    // Initialize theme from saved preference or default to light mode...
    const resolvedAppearance = getSavedAppearance() ?? DEFAULT_APPEARANCE;
    appearance.value = resolvedAppearance;
    updateTheme(resolvedAppearance);

    // Set up system theme change listener once...
    if (!initialized) {
        mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        mediaQuery.addEventListener('change', handleSystemThemeChange);
        initialized = true;
    }
}

export function useAppearance() {
    onMounted(() => {
        initializeTheme();
    });

    function updateAppearance(value: Appearance) {
        appearance.value = value;
        if (typeof window !== 'undefined') {
            window.localStorage.setItem(STORAGE_KEY, value);
        }
        updateTheme(value);
    }

    return {
        appearance,
        updateAppearance,
    };
}
