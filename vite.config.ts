import vue from '@vitejs/plugin-vue';
import autoprefixer from 'autoprefixer';
import laravel from 'laravel-vite-plugin';
import path from 'path';
import { existsSync } from 'node:fs';
import tailwindcss from 'tailwindcss';
import { defineConfig } from 'vite';

export default defineConfig({
    envDir: '../backend-php',
    build: { emptyOutDir: true },
    server: {
        fs: {
            allow: [__dirname, path.resolve(__dirname, '../../packages/admin-core/src')].filter(existsSync),
        },
    },
    plugins: [
        laravel({
            input: ['resources/js/app.ts', 'resources/css/dashboard-shortcut.css'],
            publicDirectory: '../backend-php/public',
            buildDirectory: 'build-vue',
            hotFile: '../backend-php/public/vue.hot',
            refresh: ['../backend-php/resources/views/app.blade.php'],
        }),
        vue({
            template: {
                transformAssetUrls: {
                    base: null,
                    includeAbsolute: false,
                },
            },
        }),
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './resources/js'),
        },
    },
    css: {
        postcss: {
            plugins: [tailwindcss, autoprefixer],
        },
    },
});
