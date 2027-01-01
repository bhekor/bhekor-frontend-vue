/**
 * Contract check: shared ui Input/Select defaults must stay layout-safe.
 * Prevents page-specific restyles (e.g. Create Post) from breaking Posts filters.
 *
 * Run: node scripts/check-shared-ui.mjs
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

function read(rel) {
    return readFileSync(join(root, rel), 'utf8');
}

function assertIncludes(file, haystack, needle, why) {
    if (!haystack.includes(needle)) {
        failures.push(`${file}: missing \`${needle}\` — ${why}`);
    }
}

function assertNotIncludes(file, haystack, needle, why) {
    if (haystack.includes(needle)) {
        failures.push(`${file}: found \`${needle}\` — ${why}`);
    }
}

const selectPath = 'resources/js/components/ui/select/Select.vue';
const inputPath = 'resources/js/components/ui/input/Input.vue';
const selectSrc = read(selectPath);
const inputSrc = read(inputPath);

assertIncludes(
    selectPath,
    selectSrc,
    'relative inline-flex min-w-0',
    'Select root must stay inline-flex (not flex w-full) so Posts filter bars do not stretch',
);
assertNotIncludes(
    selectPath,
    selectSrc,
    'relative flex w-full min-w-0',
    'forcing full width on Select root scatters Posts/Dashboard filter layouts',
);

assertIncludes(
    inputPath,
    inputSrc,
    'focus-visible:ring-2',
    'Input default focus ring is part of the shared primitive; override per-page via class instead of removing it here',
);
assertIncludes(
    inputPath,
    inputSrc,
    'border-input',
    'Input default border token must remain the shared design-system style',
);

const layout = read('resources/js/layouts/app/AppSidebarLayout.vue');
if (layout.match(/<DashboardTopbar\b/g)?.length !== 1) {
    failures.push('AppSidebarLayout must render exactly one DashboardTopbar.');
}
for (const directory of ['resources/js/pages', 'resources/js/components']) {
    for (const file of readdirSync(join(root, directory), { recursive: true })) {
        if (!file.endsWith('.vue')) continue;
        const source = read(join(directory, file));
        if (source.includes('<AppLayout') && /<DashboardTopbar\b|Search Branble CMS/.test(source)) {
            failures.push(`${file} must inherit the global top bar from AppLayout.`);
        }
    }
}

if (failures.length) {
    console.error('Shared UI contract failed:\n');
    for (const failure of failures) {
        console.error(` - ${failure}`);
    }
    console.error('\nSee resources/js/components/ui/AGENTS.md and .cursor/rules/shared-ui-primitives.mdc');
    process.exit(1);
}

console.log('Shared UI contract OK (Input/Select defaults and dashboard header).');
