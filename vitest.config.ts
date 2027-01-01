import vue from '@vitejs/plugin-vue';
import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [vue()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './resources/js'),
        },
    },
    test: {
        environment: 'jsdom',
        include: ['resources/js/composables/__tests__/*.test.ts', 'resources/js/shared/notifications/**/__tests__/**/*.{test,spec}.ts'],
        restoreMocks: true,
        clearMocks: true,
        css: false,
    },
});
