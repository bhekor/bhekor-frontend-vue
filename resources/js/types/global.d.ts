import type { SharedData } from '@/types';
import type { Page } from '@inertiajs/core';

/**
 * Vite environment and glob typings used by the Inertia bootstrap.
 * Kept in a declaration file so ambient Vite types remain valid modules.
 */
declare module '*?worker' {
    const workerConstructor: {
        new (): Worker;
    };
    export default workerConstructor;
}

declare module 'vite/client' {
    interface ImportMetaEnv {
        readonly VITE_APP_NAME: string;
        [key: string]: string | boolean | undefined;
    }

    interface ImportMeta {
        readonly env: ImportMetaEnv;
        readonly glob: <T>(pattern: string) => Record<string, () => Promise<T>>;
    }
}

/**
 * Expose Inertia page helpers on Vue component instances (for template `$page` usage).
 */
declare module 'vue' {
    interface ComponentCustomProperties {
        $page: Page<SharedData>;
        route: typeof import('ziggy-js').route;
    }
}

export {};
