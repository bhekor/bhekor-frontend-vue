<script setup lang="ts">
import { Input } from '@/components/ui/input';
import type { SelectOption } from '@/components/ui/select';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import SettingsSelect from '@/components/website-settings/SettingsSelect.vue';
import SettingsSwitch from '@/components/website-settings/SettingsSwitch.vue';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { listContents } from '@/lib/content-api';
import { notifyApiError } from '@/shared/notifications';
import { Head } from '@inertiajs/vue3';
import { House, Info, Layers, Rss, Search } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';
import { usePreferences } from './usePreferences';

const { canViewContent } = useCmsPermissions();
const defaults = {
    staticPage: false,
    home: '',
    blog: '',
    posts: 10,
    layout: 'List (Full Content)',
    excerpt: 55,
    image: true,
    author: false,
    items: 10,
    feed: 'Full text',
    feedImage: true,
    pages: true,
    custom: false,
    results: 10,
};
const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences('reading', defaults, {
    staticPage: 'reading.homepage_display',
    posts: 'reading.posts_per_page',
});
const pages = ref<SelectOption[]>([]);
const loadingPages = ref(false);
const pagePlaceholder = computed(() => {
    if (!form.value.staticPage) return 'Select a page...';
    if (!canViewContent.value) return 'Pages unavailable';
    if (loadingPages.value) return 'Loading pages…';
    return pages.value.length ? 'Select a page...' : 'No published pages';
});
watch(
    () => form.value.staticPage,
    async (enabled) => {
        if (!enabled || !canViewContent.value || loadingPages.value || pages.value.length) return;
        loadingPages.value = true;
        try {
            const choices: SelectOption[] = [];
            for (let page = 1; ; page++) {
                const result = await listContents({ content_type: 'page', status: 'published', per_page: 100, page });
                choices.push(...result.items.map((item) => ({ value: item.id, label: item.title || 'Untitled' })));
                if (!result.items.length || page >= result.meta.total_pages) break;
            }
            pages.value = [{ label: 'None', value: '' }, ...choices];
        } catch (error) {
            notifyApiError(error, { fallback: 'Unable to load published pages.' });
        } finally {
            loadingPages.value = false;
        }
    },
);
</script>
<template>
    <Head title="Reading" />
    <AppLayout>
        <form @submit.prevent="save" class="settings-editor text-[#171626]">
            <div v-if="error" role="alert" class="p-3 text-red-700">{{ error }} <button v-if="!ready" type="button" @click="load">Retry</button></div>
            <div v-if="saving" role="status">Saving…</div>
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading title="Reading" description="Configure how your site's content is displayed and read by your visitors." />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,0.985fr)]">
                    <SettingsNav :loading="loading" class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3" active="Reading" />
                    <fieldset :disabled="disabled" class="grid min-w-0 content-start gap-4">
                        <article>
                            <header>
                                <span><House class="size-6" /></span>
                                <div>
                                    <h2>Your Homepage</h2>
                                    <p>Choose what visitors see when they visit your site's homepage.</p>
                                </div>
                            </header>
                            <label
                                v-for="choice in [false, true]"
                                :key="String(choice)"
                                class="flex min-h-14 cursor-pointer items-center gap-7 rounded-xl px-3 py-1"
                                :class="{ 'bg-[#f3edff]': form.staticPage === choice }"
                            >
                                <input type="radio" name="homepage" v-model="form.staticPage" :value="choice" />
                                <span
                                    >{{ choice ? 'A static page' : 'Your latest posts'
                                    }}<span class="block text-[13px] font-normal leading-4 text-[#28265a]">{{
                                        choice ? 'Choose a specific page to use as your homepage.' : 'Display your most recent posts on the homepage.'
                                    }}</span></span
                                >
                            </label>
                            <div class="page-fields mt-2 grid gap-3 font-normal">
                                <label class="field"
                                    >Homepage<SettingsSelect
                                        v-model="form.home"
                                        label="Homepage"
                                        :options="pages"
                                        :disabled="disabled || !form.staticPage || !pages.length"
                                        :placeholder="pagePlaceholder" /></label
                                ><label class="field"
                                    >Posts page<SettingsSelect
                                        v-model="form.blog"
                                        label="Posts page"
                                        :options="pages"
                                        :disabled="disabled || !form.staticPage || !pages.length"
                                        :placeholder="pagePlaceholder"
                                /></label>
                            </div>
                        </article>
                        <article>
                            <header>
                                <span><Layers class="size-6" /></span>
                                <div>
                                    <h2>Blog Pages</h2>
                                    <p>Control how your posts are displayed in list views.</p>
                                </div>
                            </header>
                            <div class="grid gap-2">
                                <label class="field"
                                    >Posts per page<span class="flex items-center gap-3"
                                        ><Input type="number" min="1" required max="100" v-model.number="form.posts" /></span></label
                                ><label class="field"
                                    >Blog page layout<SettingsSelect
                                        v-model="form.layout"
                                        label="Blog page layout"
                                        :options="['List (Full Content)', 'List (Excerpt)', 'Grid']"
                                        :disabled="disabled" /></label
                                ><label class="field"
                                    >Post excerpt length<span class="flex items-center gap-3"
                                        ><Input type="number" min="1" required v-model.number="form.excerpt" />words</span
                                    ></label
                                ><label class="flex items-center gap-3.5"
                                    ><SettingsSwitch v-model="form.image" />Show featured image in posts list</label
                                ><label class="flex items-center gap-3.5"><SettingsSwitch v-model="form.author" />Show post author</label>
                            </div>
                        </article>
                    </fieldset>
                    <fieldset :disabled="disabled" class="grid min-w-0 content-start gap-3.5">
                        <article>
                            <header>
                                <span><Rss class="size-6" /></span>
                                <div>
                                    <h2>Syndication (RSS)</h2>
                                    <p>Configure your RSS feed settings.</p>
                                </div>
                            </header>
                            <div class="grid gap-2">
                                <label class="field"
                                    >Items per feed<span class="flex items-center gap-3"
                                        ><Input type="number" min="1" required v-model.number="form.items" /></span></label
                                ><label class="field"
                                    >Feed content<SettingsSelect
                                        v-model="form.feed"
                                        label="Feed content"
                                        :options="['Full text', 'Summary']"
                                        :disabled="disabled" /></label
                                ><label class="flex items-center gap-3.5"
                                    ><SettingsSwitch v-model="form.feedImage" />Include featured image in feed</label
                                >
                            </div>
                        </article>
                        <article>
                            <header>
                                <span><Search class="size-6" /></span>
                                <div>
                                    <h2>Search</h2>
                                    <p>Configure how search works on your site.</p>
                                </div>
                            </header>
                            <div class="grid gap-3">
                                <label class="flex items-center gap-3.5"><SettingsSwitch v-model="form.pages" />Include pages in search results</label
                                ><label class="flex items-center gap-3.5"><SettingsSwitch v-model="form.custom" />Include custom post types</label
                                ><label class="field"
                                    >Search results per page<span class="flex items-center gap-3"
                                        ><Input type="number" min="1" required v-model.number="form.results" /></span
                                ></label>
                            </div>
                        </article>
                        <aside>
                            <div class="rounded-xl bg-[#f2ebff] px-5 py-3">
                                <h2 class="mb-2 flex items-center gap-3"><Info class="size-6 text-violet-700" />Reading Tip</h2>
                                <p>
                                    Use the <strong>Reading</strong> settings to control your homepage, blog display, RSS feeds, and search behaviour.
                                </p>
                            </div>
                        </aside>
                    </fieldset>
                </div>
            </main>
            <SettingsActions :disabled="disabled" @reset="reset" @discard="discard" /></form
    ></AppLayout>
</template>
<style scoped>
.field {
    display: grid;
    grid-template-columns: 41fr 57fr;
    gap: 10px;
    align-items: center;
}
fieldset:last-child .field {
    grid-template-columns: 45fr 53fr;
}
.page-fields {
    padding: 0 6px 0 63px;
}
.page-fields .field {
    grid-template-columns: 25fr 75fr;
}
input[type='radio'] {
    appearance: none;
    flex: none;
    width: 20px;
    height: 20px;
    border-radius: 100%;
    border: 2px solid #999ab1;
    cursor: pointer;
}
input[type='radio']:checked {
    border: 6px solid #6610ff;
}
input[type='number'] {
    max-width: 134px;
}
@container (max-width:450px) {
    .page-fields {
        padding: 0;
    }
    .field,
    .page-fields .field,
    fieldset:last-child .field {
        grid-template-columns: minmax(0, 1fr);
        gap: 4px;
    }
}
</style>
<style scoped src="./settings-tab.css"></style>
