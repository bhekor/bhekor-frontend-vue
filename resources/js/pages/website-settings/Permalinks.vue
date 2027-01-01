<script setup lang="ts">
import { Input } from '@/components/ui/input';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { apiData } from '@/lib/api';
import { clearWebsiteCache } from '@/lib/settings-api';
import { notifyApiError, toast } from '@/shared/notifications';
import { Head } from '@inertiajs/vue3';
import { ChevronRight, ExternalLink, Globe, Info, Lightbulb, Link2, RefreshCcw, Trash2, Zap } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';
import { usePreferences } from './usePreferences';

const actions = [
    ['Regenerate Rewrite Rules', RefreshCcw],
    ['Clear Permalink Cache', Trash2],
] as const;
const origin = window.location.origin;
const tags = {
    year: '2026',
    monthnum: '01',
    day: '20',
    hour: '12',
    minute: '30',
    second: '00',
    post_id: '123',
    postname: 'sample-post',
    category: 'news',
    author: 'admin',
};
const structures = [
    ['Default', '/posts/%postname%'],
    ['Plain', '/?p=%post_id%'],
    ['Day and name', '/%year%/%monthnum%/%day%/%postname%/'],
    ['Month and name', '/%year%/%monthnum%/%postname%/'],
    ['Numeric', '/archives/%post_id%'],
    ['Post name', '/%postname%/'],
    ['Custom structure', ''],
] as const;
const defaults = { choice: 'Default', custom: '/archives/%post_id%' };
const { form, loading, saving, disabled, save, discard, reset, error, load, ready, dirty } = usePreferences('permalinks', defaults);
const { canManageSettings } = useCmsPermissions();
const running = ref(false);
async function runAction(action: string) {
    if (running.value || !canManageSettings.value) return;
    running.value = true;
    try {
        if (action === 'Regenerate Rewrite Rules') {
            if (dirty.value) {
                toast.info('Save permalink changes before regenerating rules.');
                return;
            }
            const { data } = await apiData<{ pattern: string }>('/api/v1/settings/rebuild-permalinks', { method: 'POST' });
            toast.success('Rebuilt the post URL rule for ' + data.pattern);
        } else if (await clearWebsiteCache()) toast.success('Permalink and page caches cleared.');
    } catch (error) {
        notifyApiError(error, { fallback: 'Unable to update permalink rules.' });
    } finally {
        running.value = false;
    }
}
function example(path: string, page = false) {
    const values = page ? { ...tags, post_id: '456', postname: 'sample-page' } : tags;
    return (
        origin +
        '/' +
        path.replace(/^\/+/, '').replace(/%(\w+)%/g, (match, key: keyof typeof tags) => (Object.hasOwn(values, key) ? values[key] : match))
    );
}
const previews = computed(() => {
    const path = structures.find(([name]) => name === form.value.choice)?.[1] || form.value.custom;
    const base = origin;
    return { Post: example(path), Page: origin + '/pages/sample-page', Category: base + '/category/news', Author: base + '/author/admin' };
});
function appendTag(tag: string) {
    form.value.choice = 'Custom structure';
    form.value.custom = form.value.custom.replace(/\/*$/, '') + '/%' + tag + '%';
}
</script>
<template>
    <Head title="Permalinks" />
    <AppLayout>
        <form @submit.prevent="save" class="settings-editor text-[#171626]">
            <div v-if="error" role="alert" class="p-3 text-red-700">{{ error }} <button v-if="!ready" type="button" @click="load">Retry</button></div>
            <div v-if="saving" role="status">Saving…</div>
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading title="Permalinks" description="Configure the URL structure for your posts, pages, and other content types." />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,0.70fr)]">
                    <SettingsNav :loading="loading" class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3" active="Permalinks" />
                    <fieldset style="display: contents" :disabled="disabled">
                        <section class="grid min-w-0 content-start gap-3">
                            <article>
                                <header>
                                    <span><Info /></span>
                                    <div>
                                        <h2>Permalink Structure</h2>
                                        <p>Choose how your site URLs are structured. This will apply to posts, pages, and archives.</p>
                                    </div>
                                </header>
                                <label v-for="[name, path] in structures" :key="name" class="choice">
                                    <input type="radio" name="structure" v-model="form.choice" :value="name" />
                                    <span
                                        ><strong>{{ name }}</strong
                                        ><span class="block text-[#303055]">{{
                                            path ? 'Example: ' + example(path) : 'Create a custom URL structure using available tags.'
                                        }}</span></span
                                    >
                                </label>
                                <div class="mt-1 flex flex-wrap gap-1 rounded-lg sm:ml-12">
                                    <span class="rounded-l-lg bg-[#eeeeFA] px-3 py-2 text-[#454569]">{{ origin }}</span>
                                    <Input
                                        v-model="form.custom"
                                        aria-label="Custom permalink structure"
                                        class="min-w-0 flex-1 basis-40 rounded-lg px-3 py-2"
                                        @focus="form.choice = 'Custom structure'"
                                    />
                                </div>
                            </article>
                            <article>
                                <header>
                                    <span><Globe /></span>
                                    <div>
                                        <h2>Available Tags</h2>
                                        <p>Use these tags to build your custom URL structure.</p>
                                    </div>
                                </header>
                                <div class="flex flex-wrap gap-2">
                                    <button
                                        v-for="(_, tag) in tags"
                                        :key="tag"
                                        type="button"
                                        class="rounded-[10px] bg-[#efe6ff] px-3 py-1.5 font-semibold text-[#480bde] hover:bg-violet-200"
                                        @click="appendTag(tag)"
                                    >
                                        %{{ tag }}%
                                    </button>
                                </div>
                            </article>
                        </section>
                        <section class="grid min-w-0 content-start gap-3.5">
                            <article>
                                <header>
                                    <span><Link2 /></span>
                                    <div>
                                        <h2>Permalink Preview</h2>
                                        <p>See how your URLs will look with the current setup.</p>
                                    </div>
                                </header>
                                <div
                                    v-for="(url, label) in previews"
                                    :key="label"
                                    class="grid min-h-[42px] grid-cols-[20%_1fr_auto] items-center gap-1 rounded-lg px-2 even:bg-[#f7f6fb]"
                                >
                                    <strong>{{ label }}</strong
                                    ><a
                                        class="break-all font-medium text-[#5100ff] hover:underline"
                                        :href="url"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        >{{ url }}</a
                                    ><ExternalLink class="size-4 text-[#5100ff]" />
                                </div>
                            </article>
                            <article class="actions">
                                <header>
                                    <span><Zap /></span>
                                    <h2>Quick Actions</h2>
                                </header>
                                <div class="grid gap-1">
                                    <button
                                        v-for="[label, icon] in actions"
                                        :key="label"
                                        type="button"
                                        class="flex min-h-10 w-full items-center gap-5 rounded-lg px-3 font-semibold hover:bg-violet-50"
                                        :disabled="running || !canManageSettings"
                                        @click="runAction(label)"
                                    >
                                        <component :is="icon" class="size-5" />{{ label }}<ChevronRight class="ml-auto size-4" />
                                    </button>
                                </div>
                            </article>
                            <aside>
                                <div class="rounded-xl bg-[#f0e9ff] px-3 py-3">
                                    <h2 class="flex items-center gap-4"><Lightbulb class="size-8 text-violet-700" />Permalinks Tip</h2>
                                    <p class="mt-1 px-5">
                                        A clean, descriptive URL structure (like <strong>Post name</strong>) is recommended for better SEO and a more
                                        user-friendly experience.
                                    </p>
                                </div>
                            </aside>
                        </section>
                    </fieldset>
                </div>
            </main>
            <SettingsActions :disabled="disabled" @reset="reset" @discard="discard" /></form
    ></AppLayout>
</template>
<style scoped>
strong {
    font-weight: 750;
}
.choice {
    display: flex;
    align-items: center;
    gap: clamp(12px, 2vw, 30px);
    min-height: 51px;
    padding: 5px 10px;
    border-radius: 10px;
    cursor: pointer;
    overflow-wrap: anywhere;
}
.choice:hover {
    background: #f7f5fc;
}
.choice:has(input:checked) {
    border-radius: 10px;
    background: #eee3ff;
    color: #5016a7;
}
input[type='radio'] {
    appearance: none;
    width: 23px;
    height: 23px;
    border-radius: 50%;
    border: 2px solid #aaaac4;
    flex: none;
    cursor: pointer;
    background: white;
}
input[type='radio']:checked {
    border-color: #6100ff;
    background: #6100ff;
    box-shadow: inset 0 0 0 4px white;
}
button {
    cursor: pointer;
}
</style>
<style scoped src="./settings-tab.css"></style>
