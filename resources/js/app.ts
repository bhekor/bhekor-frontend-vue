import '../css/app.css';

import { createInertiaApp, router } from '@inertiajs/vue3';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import type { DefineComponent } from 'vue';
import { createApp, Fragment, h } from 'vue';
import { ZiggyVue } from 'ziggy-js';
import { initializeTheme } from './composables/useAppearance';
import { setAdminPath } from './lib/admin-url';
import { notifyLaravelFlashFromPageProps } from './shared/notifications/integrations/laravel';
import ToastContainer from './shared/notifications/vue/ToastContainer.vue';

const appName = import.meta.env.VITE_APP_NAME || 'Branble CMS';
let siteName = appName;

type InitialCmsProps = {
    cms?: {
        admin_path?: string;
        site_name?: string;
    };
};

function syncAdminPathFromPageProps(pageProps: Record<string, unknown>): void {
    const cms = pageProps.cms as InitialCmsProps['cms'] | undefined;
    if (typeof cms?.admin_path === 'string' && cms.admin_path !== '') {
        setAdminPath(cms.admin_path);
    }
}

function syncSiteNameFromPageProps(pageProps: Record<string, unknown>): void {
    const cms = pageProps.cms as InitialCmsProps['cms'] | undefined;
    const next = typeof cms?.site_name === 'string' ? cms.site_name.trim() : '';
    if (next !== '') {
        siteName = next;
    }
}

function syncSharedCmsProps(pageProps: Record<string, unknown>): void {
    syncAdminPathFromPageProps(pageProps);
    syncSiteNameFromPageProps(pageProps);
}

function applyAdminDocumentTitle(): void {
    if (typeof document === 'undefined') {
        return;
    }
    const current = document.title.trim();
    const separator = ' - ';
    const idx = current.lastIndexOf(separator);
    if (idx === -1) {
        document.title = siteName;
        return;
    }
    document.title = `${current.slice(0, idx)}${separator}${siteName}`;
}

function readInitialPageProps(): Record<string, unknown> {
    try {
        const script = document.querySelector('script[data-page][type="application/json"]');
        const raw = script?.textContent || document.getElementById('app')?.getAttribute('data-page') || '';
        if (!raw) {
            return {};
        }
        const page = JSON.parse(raw) as { props?: Record<string, unknown> };
        return page.props ?? {};
    } catch {
        return {};
    }
}

syncSharedCmsProps(readInitialPageProps());

createInertiaApp({
    title: (title) => (title ? `${title} - ${siteName}` : siteName),
    resolve: (name) => resolvePageComponent(`./pages/${name}.vue`, import.meta.glob<DefineComponent>(['./pages/**/*.vue', '!./pages/onboarding/**'])),
    setup({ el, App, props, plugin }) {
        const initialProps = props.initialPage.props as Record<string, unknown>;
        syncSharedCmsProps(initialProps);
        notifyLaravelFlashFromPageProps(initialProps);

        // Mount the shared toast container once next to the Inertia root component.
        createApp({ render: () => h(Fragment, [h(App, props), h(ToastContainer)]) })
            .use(plugin)
            .use(ZiggyVue)
            .mount(el);
    },
    progress: {
        color: '#4B5563',
    },
});

router.on('navigate', (event) => {
    const pageProps = event.detail.page.props as Record<string, unknown>;
    syncSharedCmsProps(pageProps);
    notifyLaravelFlashFromPageProps(pageProps);
    applyAdminDocumentTitle();
});

router.on('success', (event) => {
    const pageProps = event.detail.page.props as Record<string, unknown>;
    syncSharedCmsProps(pageProps);
});

router.on('finish', () => {
    applyAdminDocumentTitle();
});

// This will set light / dark mode on page load...
initializeTheme();
