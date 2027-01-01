<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { inspectExtension, installExtension } from '@/lib/extensions-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { ExtensionInspectResult } from '@/types/extensions';
import { Head, Link, router } from '@inertiajs/vue3';
import { ref } from 'vue';

const { canInstallExtensions } = useCmsPermissions();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Extensions', href: adminUrl('/extensions') },
    { title: 'Install', href: adminUrl('/extensions/install') },
];

const file = ref<File | null>(null);
const inspection = ref<ExtensionInspectResult | null>(null);
const confirmInstall = ref(false);
const error = ref<string | null>(null);
const busy = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

async function onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const selected = input.files?.[0] ?? null;
    file.value = selected;
    inspection.value = null;
    confirmInstall.value = false;
    error.value = null;
    if (!selected || !canInstallExtensions.value) {
        return;
    }
    busy.value = true;
    try {
        inspection.value = await inspectExtension(selected);
        toast.info('Package inspected. Review the details before installing.');
    } catch (err) {
        error.value =
            err instanceof ApiClientError ? err.message : ((err as { error?: { message?: string } })?.error?.message ?? 'Inspection failed.');
        notifyApiError(err, { fallback: 'Inspection failed.', dedupeKey: 'extension-inspect' });
    } finally {
        busy.value = false;
    }
}

async function install() {
    if (!file.value || !confirmInstall.value || !canInstallExtensions.value) {
        return;
    }
    busy.value = true;
    error.value = null;
    try {
        const result = await installExtension(file.value);
        toast.success(`“${result.extension.name}” installed.`);
        router.visit(adminUrl(`/extensions/${result.extension.id}`));
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : ((err as { error?: { message?: string } })?.error?.message ?? 'Install failed.');
        notifyApiError(err, { fallback: 'Install failed.', dedupeKey: 'extension-install' });
    } finally {
        busy.value = false;
    }
}

function permissionLabel(perm: unknown): string {
    if (typeof perm === 'string') {
        return perm;
    }
    if (perm && typeof perm === 'object' && 'key' in perm && typeof (perm as { key: unknown }).key === 'string') {
        return (perm as { key: string }).key;
    }
    return '—';
}
</script>

<template>
    <Head title="Install extension" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="flex flex-col gap-6 p-4 md:p-6">
            <div>
                <p class="text-sm text-muted-foreground">
                    <Link :href="adminUrl('/extensions')" class="hover:underline">← Extensions</Link>
                </p>
                <h1 class="mt-2 text-[22px] font-semibold tracking-tight">Install extension</h1>
                <p class="mt-1 text-sm text-muted-foreground">
                    Upload a package to inspect it. Installation does not grant permissions or activate the extension.
                </p>
            </div>

            <p v-if="!canInstallExtensions" class="text-sm text-destructive">You do not have permission to install extensions.</p>

            <template v-else>
                <div class="flex flex-wrap items-center gap-3">
                    <Button type="button" :disabled="busy" @click="fileInput?.click()">
                        {{ busy && !inspection ? 'Inspecting…' : 'Choose ZIP package' }}
                    </Button>
                    <input ref="fileInput" type="file" accept=".zip,application/zip" class="hidden" @change="onFile" />
                    <span v-if="file" class="text-sm text-muted-foreground">{{ file.name }}</span>
                </div>

                <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

                <section v-if="inspection" class="space-y-4">
                    <h2 class="text-lg font-medium">Inspection</h2>
                    <dl class="grid gap-2 text-sm sm:grid-cols-2">
                        <div>
                            <dt class="text-muted-foreground">Name</dt>
                            <dd>{{ inspection.preview.name }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted-foreground">Identifier</dt>
                            <dd>{{ inspection.preview.extension_id }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted-foreground">Version</dt>
                            <dd>{{ inspection.preview.version }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted-foreground">Type</dt>
                            <dd>{{ inspection.preview.package_type }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted-foreground">Contributions</dt>
                            <dd>{{ (inspection.preview.contribution_types || []).join(', ') || '—' }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted-foreground">Runtime</dt>
                            <dd>{{ inspection.preview.runtime?.target || 'n/a' }}</dd>
                        </div>
                    </dl>

                    <div v-if="inspection.preview.requested_permissions?.length">
                        <h3 class="font-medium">Requested permissions</h3>
                        <ul class="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                            <li v-for="(perm, index) in inspection.preview.requested_permissions" :key="index">
                                {{ permissionLabel(perm) }}
                            </li>
                        </ul>
                    </div>

                    <div v-if="inspection.warnings.length">
                        <h3 class="font-medium">Security warnings</h3>
                        <ul class="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800 dark:text-amber-300">
                            <li v-for="(warning, index) in inspection.warnings" :key="index">{{ warning }}</li>
                        </ul>
                    </div>

                    <label class="flex items-start gap-2 text-sm">
                        <input v-model="confirmInstall" type="checkbox" class="mt-1" />
                        <span>
                            I understand this package is not activated automatically, requested permissions are not granted until approved, and
                            package contents are not cryptographically trusted.
                        </span>
                    </label>

                    <Button :disabled="busy || !confirmInstall" @click="install">
                        {{ busy ? 'Installing…' : 'Confirm install' }}
                    </Button>
                </section>
            </template>
        </div>
    </AppLayout>
</template>
