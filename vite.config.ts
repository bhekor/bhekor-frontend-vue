import vue from '@vitejs/plugin-vue';
import autoprefixer from 'autoprefixer';
import laravel from 'laravel-vite-plugin';
import path from 'path';
import { existsSync } from 'node:fs';
import tailwindcss from 'tailwindcss';
import { defineConfig } from 'vite';

// Only the master checkout has the selector and its validator. Release builds stay local.
const master = existsSync('../backend-php/bootstrap/MasterFrontend.php') && existsSync('../../scripts/check-master-vite.mjs');

export default defineConfig({
    envDir: master ? '../backend-php' : '.',
    build: { emptyOutDir: true },
    server: {
        fs: {
            allow: [__dirname, path.resolve(__dirname, './packages/admin-core/src')].filter(existsSync),
        },
    },
    plugins: [
        laravel({
            input: ['resources/js/app.ts', 'resources/css/dashboard-shortcut.css'],
            publicDirectory: master ? '../backend-php/public' : 'public',
            buildDirectory: master ? 'build-vue' : 'build',
            hotFile: master ? '../backend-php/public/vue.hot' : 'public/hot',
            refresh: [master ? '../backend-php/resources/views/app.blade.php' : 'resources/views/app.blade.php'],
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
