<script setup lang="ts">
import { Input } from '@/components/ui/input';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import SettingsGroupForm from '@/components/website-settings/SettingsGroupForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { getAdminPath } from '@/lib/admin-url';
import type { SettingsGroup } from '@/types/settings';
import { Head } from '@inertiajs/vue3';
import { Link2, LockKeyhole, ShieldCheck, TriangleAlert } from 'lucide-vue-next';
import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';

const pathKey = 'security.admin_path';
const origin = window.location.origin;
const destinations = [
    { label: 'Sign in', suffix: 'login' },
    { label: 'Dashboard', suffix: 'dashboard' },
];
const confirmSave = 'Change the admin URL now? The old sign-in and dashboard links will stop working. You will be redirected to the new address.';
const confirmReset = 'Reset the admin URL to its default now? This discards your edits and may change the sign-in and dashboard links.';

function pathSetting(group: SettingsGroup) {
    return group.settings.find((item) => item.key === pathKey);
}

function segment(value: unknown) {
    return String(value ?? '')
        .trim()
        .replace(/^\/+|\/+$/g, '')
        .toLowerCase();
}
</script>

<template>
    <Head title="Security" />
    <AppLayout>
        <SettingsGroupForm group="security" :confirm-on-save="confirmSave" :confirm-on-reset="confirmReset">
            <template #editor="editor">
                <form class="settings-editor text-[#171626]" @submit.prevent="editor.dirty && editor.save()">
                    <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                        <SettingsHeading title="Security" description="Manage the address you use to sign in and access your admin console." />
                        <div class="grid items-start gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,0.70fr)]">
                            <SettingsNav
                                active="Security"
                                :loading="editor.loading"
                                class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                            />
                            <div v-if="editor.forbidden" role="alert" class="settings-surface rounded-xl bg-white p-4">
                                You do not have permission to view security settings.
                            </div>
                            <div v-else-if="!editor.loading && !editor.groupData" role="alert" class="settings-surface rounded-xl bg-white p-4">
                                {{ editor.error }}
                                <button type="button" class="ml-2 font-semibold text-violet-700" @click="editor.load()">Retry</button>
                            </div>
                            <template v-else-if="editor.groupData && !editor.loading">
                                <section class="grid min-w-0 gap-3">
                                    <article>
                                        <header>
                                            <span><LockKeyhole /></span>
                                            <div>
                                                <h2>Admin URL</h2>
                                                <p>Choose a unique path for your console.</p>
                                            </div>
                                        </header>
                                        <label for="admin-path" class="mb-2 block">Admin path</label>
                                        <div class="flex items-center gap-2">
                                            <span class="text-slate-500" aria-hidden="true">/</span>
                                            <Input
                                                id="admin-path"
                                                type="text"
                                                required
                                                minlength="3"
                                                maxlength="64"
                                                autocomplete="off"
                                                autocapitalize="none"
                                                :spellcheck="false"
                                                :disabled="!editor.canEdit || pathSetting(editor.groupData)?.read_only"
                                                :model-value="String(editor.values[pathKey] ?? '')"
                                                :aria-invalid="!!editor.fieldErrors[pathKey]"
                                                aria-describedby="path-help path-error"
                                                @update:model-value="editor.setValue(pathKey, $event)"
                                            />
                                        </div>
                                        <p id="path-help" class="mt-2">
                                            Use 3–64 letters, numbers or single hyphens. Reserved paths include admin, backend and login.
                                        </p>
                                        <div id="path-error" role="alert" class="mt-2 text-red-700 empty:hidden">
                                            {{ editor.fieldErrors[pathKey] || editor.error }}
                                        </div>
                                        <p v-if="!editor.canEdit && !editor.saving && !editor.resetting" class="mt-2">You have read-only access.</p>
                                        <p v-if="editor.resetting" role="status">Resetting admin URL…</p>
                                    </article>
                                    <article>
                                        <header>
                                            <span><Link2 /></span>
                                            <div>
                                                <h2>URL Preview</h2>
                                                <p>
                                                    {{
                                                        editor.dirty
                                                            ? 'These addresses will take effect after you save.'
                                                            : 'These are your current admin addresses.'
                                                    }}
                                                </p>
                                            </div>
                                        </header>
                                        <dl class="grid gap-3">
                                            <div v-for="destination in destinations" :key="destination.suffix">
                                                <dt class="mb-1">{{ destination.label }}</dt>
                                                <dd
                                                    class="break-all rounded-lg bg-[#f7f5fc] px-3 py-2.5 font-mono text-[13px] font-normal text-slate-600"
                                                >
                                                    {{ origin }}/<strong class="text-violet-700">{{ segment(editor.values[pathKey]) || '…' }}</strong
                                                    >/{{ destination.suffix }}
                                                </dd>
                                            </div>
                                        </dl>
                                    </article>
                                </section>
                                <section class="grid min-w-0 gap-3">
                                    <article>
                                        <header>
                                            <span><TriangleAlert /></span>
                                            <div>
                                                <h2>Before You Save</h2>
                                                <p>Changing the path affects everyone who signs in.</p>
                                            </div>
                                        </header>
                                        <p class="mb-3">
                                            The current path <code class="font-semibold text-violet-700">/{{ getAdminPath() }}</code> stops working
                                            immediately. You’ll be redirected to the new address.
                                        </p>
                                        <p>
                                            Update your bookmarks and share the new sign-in link with your team. If your server caches Laravel routes,
                                            clear the route cache after saving.
                                        </p>
                                    </article>
                                    <aside>
                                        <div class="rounded-xl bg-[#f0e9ff] p-4">
                                            <h2 class="flex items-center gap-3"><ShieldCheck class="shrink-0 text-violet-700" />Security Tip</h2>
                                            <p class="mt-2">
                                                A custom path can still be discovered. Protect the console with HTTPS, strong passwords, role
                                                permissions and sign-in rate limits.
                                            </p>
                                        </div>
                                    </aside>
                                </section>
                            </template>
                        </div>
                    </main>
                    <SettingsActions
                        v-if="editor.groupData && !editor.forbidden"
                        :disabled="editor.loading || editor.saving || editor.resetting"
                        :reset-disabled="!editor.canManage || !pathSetting(editor.groupData)?.is_set || pathSetting(editor.groupData)?.read_only"
                        :unchanged="!editor.dirty || !editor.canEdit"
                        :saving="editor.saving"
                        @discard="editor.discard()"
                        @reset="editor.reset(pathKey)"
                    />
                </form>
            </template>
        </SettingsGroupForm>
    </AppLayout>
</template>
<style scoped src="./settings-tab.css" />
