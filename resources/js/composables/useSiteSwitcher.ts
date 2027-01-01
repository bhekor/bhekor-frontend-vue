import type { SharedData } from '@/types';
import { usePage } from '@inertiajs/vue3';
import { computed, ref } from 'vue';

export interface ManagedSite {
    id: string;
    name: string;
    url: string;
    host: string;
    environment: 'Production' | 'Staging' | 'Development';
    status: 'Online' | 'Maintenance';
}

const STORAGE_SITES_KEY = 'bhekor.sites.v1';
const STORAGE_ACTIVE_KEY = 'bhekor.active_site_id.v1';

function extractHost(rawUrl: string): string {
    try {
        return new URL(rawUrl).host || rawUrl;
    } catch {
        return rawUrl.replace(/^https?:\/\//, '').split('/')[0] || 'branble-site.test';
    }
}

const customSites = ref<ManagedSite[]>([]);
const activeSiteId = ref<string>('primary');
let initialized = false;

function ensureInitialized() {
    if (initialized || typeof window === 'undefined') {
        return;
    }
    initialized = true;

    try {
        const storedSites = localStorage.getItem(STORAGE_SITES_KEY);
        if (storedSites) {
            const parsed = JSON.parse(storedSites);
            if (Array.isArray(parsed)) {
                customSites.value = parsed;
            }
        }
        const storedActive = localStorage.getItem(STORAGE_ACTIVE_KEY);
        if (storedActive) {
            activeSiteId.value = storedActive;
        }
    } catch {
        // Ignore storage errors in restricted environments.
    }
}

function persistSites() {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(STORAGE_SITES_KEY, JSON.stringify(customSites.value));
    } catch {
        // Ignore storage errors.
    }
}

/**
 * Shared multi-site switcher state backed by the primary CMS website settings
 * plus optional additional workspace sites persisted in browser storage.
 */
export function useSiteSwitcher() {
    ensureInitialized();
    const page = usePage<SharedData>();

    const primarySite = computed<ManagedSite>(() => {
        const cms = page.props.cms;
        const fallbackUrl = typeof window !== 'undefined' ? window.location.origin : 'https://branble-site.test';
        const url = cms?.site_url && cms.site_url.trim() !== '' ? cms.site_url : fallbackUrl;
        return {
            id: 'primary',
            name: cms?.site_name?.trim() || 'Branble',
            url,
            host: extractHost(url),
            environment: 'Production',
            status: 'Online',
        };
    });

    const sites = computed<ManagedSite[]>(() => [primarySite.value, ...customSites.value]);

    const activeSite = computed<ManagedSite>(() => sites.value.find((site) => site.id === activeSiteId.value) ?? primarySite.value);

    function selectSite(id: string) {
        activeSiteId.value = id;
        if (typeof window !== 'undefined') {
            try {
                localStorage.setItem(STORAGE_ACTIVE_KEY, id);
            } catch {
                // Ignore storage errors.
            }
        }
    }

    function addSite(name: string, rawUrl: string, environment: ManagedSite['environment'] = 'Staging') {
        const trimmedName = name.trim();
        const trimmedUrl = rawUrl.trim();
        if (!trimmedName || !trimmedUrl) return;

        const normalizedUrl = /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`;
        const newSite: ManagedSite = {
            id: `site-${Date.now()}`,
            name: trimmedName,
            url: normalizedUrl,
            host: extractHost(normalizedUrl),
            environment,
            status: 'Online',
        };
        customSites.value = [...customSites.value, newSite];
        persistSites();
        selectSite(newSite.id);
    }

    function removeSite(id: string) {
        if (id === 'primary') return;
        customSites.value = customSites.value.filter((site) => site.id !== id);
        persistSites();
        if (activeSiteId.value === id) {
            selectSite('primary');
        }
    }

    return {
        sites,
        activeSite,
        selectSite,
        addSite,
        removeSite,
    };
}
