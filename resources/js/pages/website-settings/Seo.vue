<script setup lang="ts">
import MediaPicker from '@/components/media/MediaPicker.vue';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import SettingsSelect from '@/components/website-settings/SettingsSelect.vue';
import SettingsSwitch from '@/components/website-settings/SettingsSwitch.vue';
import { usePreferences } from './usePreferences';

import AppLayout from '@/layouts/AppLayout.vue';
import { mediaFileUrl } from '@/lib/media-api';

import type { ContentMediaAssociation } from '@/types/media';
import { Head } from '@inertiajs/vue3';
import { House, Layers, SearchX, Share2, ShieldCheck, SlidersHorizontal, Upload, X } from 'lucide-vue-next';
import { ref } from 'vue';
import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';
const services = [
    ['google', 'Google Search Console', 'Google'],
    ['bing', 'Bing Webmaster Tools', 'Bing'],
    ['yandex', 'Yandex Webmaster', 'Yandex'],
] as const;
const sample = 'A powerful, flexible CMS and visual website builder for modern websites.';
function defaults() {
    return {
        title: '',
        description: '',
        indexable: true,
        image: null as string | null,
        keywords: '',
        home: '',
        intro: '',
        google: '',
        bing: '',
        yandex: '',
        graph: true,
        cards: true,
        fallback: true,
        schema: true,
        type: 'Organization',
        strip: false,
        canonical: true,
    };
}
const picker = ref(false);
const keys = {
    title: 'seo.meta_title',
    description: 'seo.meta_description',
    indexable: 'seo.indexable',
    image: 'seo.social_image_media_id',
} as const;
const { form, loading, saving, disabled, save, discard, reset, error, load, ready, writable } = usePreferences('seo', defaults(), keys);
function chooseImage(items: ContentMediaAssociation[]) {
    form.value.image = items[0]?.id ?? null;
    picker.value = false;
}
</script>
<template>
    <Head title="SEO" />
    <AppLayout>
        <form @submit.prevent="save" class="settings-editor text-[#171626]">
            <div v-if="error" role="alert" class="p-3 text-red-700">{{ error }} <button v-if="!ready" type="button" @click="load">Retry</button></div>
            <div v-if="saving" role="status">Saving…</div>
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading title="SEO" description="Optimize your site for search engines and improve your site’s visibility." />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                    <SettingsNav :loading="loading" class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3" active="SEO" />
                    <fieldset :disabled="disabled" class="panels">
                        <article>
                            <header>
                                <span><SearchX /></span>
                                <div>
                                    <h2>General SEO</h2>
                                    <p>Basic SEO settings for your entire site.</p>
                                </div>
                            </header>
                            <div class="fields">
                                <label>Site title<Input v-model="form.title" placeholder="Branble CMS" :disabled="!writable.has(keys.title)" /></label>
                                <label
                                    ><span class="self-start pt-1">Meta description</span
                                    ><span>
                                        <Textarea
                                            v-model="form.description"
                                            :placeholder="sample"
                                            :disabled="!writable.has(keys.description)"
                                        /><small>{{ form.description.length }} / 160 characters</small></span
                                    ></label
                                >
                                <label>Meta keywords<Input v-model="form.keywords" /></label>
                                <label class="switch"
                                    ><SettingsSwitch v-model="form.indexable" :disabled="!writable.has(keys.indexable)" />Allow search engines to
                                    index this site</label
                                >
                            </div>
                        </article>
                        <article>
                            <header>
                                <span><House /></span>
                                <div>
                                    <h2>Homepage SEO</h2>
                                    <p>Customize the SEO for your homepage.</p>
                                </div>
                            </header>
                            <div class="fields homepage">
                                <label>Homepage title<Input v-model="form.home" /></label>
                                <label
                                    ><span class="self-start pt-4">Homepage description</span
                                    ><span>
                                        <Textarea v-model="form.intro" class="!h-[92px]" /><small
                                            >{{ form.intro.length }} / 160 characters</small
                                        ></span
                                    ></label
                                >
                            </div>
                        </article>
                        <article>
                            <header>
                                <span><ShieldCheck /></span>
                                <div>
                                    <h2>Site Verification</h2>
                                    <p>Verify your site with search engines and other services.</p>
                                </div>
                            </header>
                            <div class="fields verification">
                                <label v-for="[key, label, brand] in services" :key="key">
                                    <span class="flex items-center gap-4">
                                        <svg v-if="key === 'google'" viewBox="0 0 20 20" class="size-5 shrink-0" aria-hidden="true">
                                            <path d="M16 5A8 8 0 0 0 3 6" stroke="#ea4335" />
                                            <path d="M3 6Q1 10 3 14" stroke="#fbbc05" />
                                            <path d="M3 14A8 8 0 0 0 16 15" stroke="#34a853" />
                                            <path d="M16 15Q18 13 18 10H10" stroke="#4285f4" />
                                        </svg>
                                        <svg v-else-if="key === 'bing'" viewBox="0 0 20 20" class="size-5 shrink-0" aria-hidden="true">
                                            <path fill="#008093" d="M3 0L7 2V15L13 12L10 11L8 6L17 10V14L7 20L3 18Z" />
                                        </svg>
                                        <span v-else class="grid size-5 shrink-0 place-items-center rounded-full bg-red-600 text-white">Y</span
                                        >{{ label }}</span
                                    >
                                    <Input v-model="form[key]" :placeholder="'Enter ' + brand + ' verification code'" />
                                </label>
                            </div>
                        </article>
                        <article>
                            <header>
                                <span><Share2 /></span>
                                <div>
                                    <h2>Social Sharing (Open Graph)</h2>
                                    <p>Control how your site looks when shared on social media.</p>
                                </div>
                            </header>
                            <div class="social">
                                <div class="grid content-start gap-3">
                                    <label class="switch"><SettingsSwitch v-model="form.graph" />Enable Open Graph (Facebook, LinkedIn, etc.)</label>
                                    <label class="switch"><SettingsSwitch v-model="form.cards" />Enable X (Twitter) cards</label>
                                    <label class="switch"><SettingsSwitch v-model="form.fallback" />Use site title and description as default</label>
                                </div>
                                <div class="relative text-[13px]">
                                    <button
                                        type="button"
                                        class="relative mb-1 block h-[82px] w-full overflow-hidden rounded-lg bg-violet-200"
                                        aria-label="Choose default social share image"
                                        :disabled="!writable.has(keys.image)"
                                        @click="picker = true"
                                    >
                                        <img v-if="form.image" :src="mediaFileUrl(form.image)" class="size-full object-cover" alt="" />
                                        <svg v-else viewBox="0 0 170 82" preserveAspectRatio="none" class="size-full" aria-hidden="true">
                                            <defs>
                                                <linearGradient id="seo-sky" x2="1" y2="1">
                                                    <stop stop-color="#e5cfff" />
                                                    <stop offset="1" stop-color="#b78fff" />
                                                </linearGradient>
                                            </defs>
                                            <path fill="url(#seo-sky)" d="M0 0H170V66H0Z" />
                                            <circle cx="113" cy="21" r="9" fill="#faf5ff" />
                                            <path fill="#9251ff" d="M0 66L29 39Q35 33 42 39L72 66ZM70 66L116 21Q121 15 127 21L170 64V66Z" />
                                            <path fill="#7937f6" d="M30 66L73 23Q80 16 87 23L130 66Z" />
                                        </svg>
                                        <span class="absolute bottom-1.5 right-2 rounded-md bg-white p-2 shadow"><Upload class="size-4" /></span>
                                    </button>
                                    <button
                                        v-if="form.image && writable.has(keys.image)"
                                        type="button"
                                        aria-label="Remove social image"
                                        class="absolute right-2 top-1 rounded bg-white p-1"
                                        @click="form.image = null"
                                    >
                                        <X class="size-4" />
                                    </button>
                                    Default social share image
                                    <p>Recommended: 1200 × 630 px</p>
                                </div>
                            </div>
                        </article>
                        <article>
                            <header>
                                <span><Layers /></span>
                                <div>
                                    <h2>Structured Data</h2>
                                    <p>Add structured data to help search engines understand your content.</p>
                                </div>
                            </header>
                            <div class="fields schema">
                                <label class="switch"><SettingsSwitch v-model="form.schema" />Enable structured data (Schema.org)</label>
                                <label
                                    >Default schema type<SettingsSelect
                                        v-model="form.type"
                                        label="Default schema type"
                                        :options="['Organization', 'Person', 'WebSite']"
                                        :disabled="disabled"
                                /></label>
                            </div>
                        </article>
                        <article>
                            <header>
                                <span><SlidersHorizontal /></span>
                                <div>
                                    <h2>Advanced SEO</h2>
                                    <p>Additional SEO and indexing options.</p>
                                </div>
                            </header>
                            <div class="grid gap-3">
                                <label class="switch"
                                    ><SettingsSwitch v-model="form.strip" /><span class="self-start"
                                        >Remove category and tag base from URLs<span class="block font-normal text-[#292953]"
                                            >(e.g. /category/news → /news)</span
                                        ></span
                                    ></label
                                >
                                <label class="switch"><SettingsSwitch v-model="form.canonical" />Add canonical URL to all pages</label>
                            </div>
                        </article>
                    </fieldset>
                </div>
            </main>
            <SettingsActions :disabled="disabled" @reset="reset" @discard="discard" />
        </form>
        <MediaPicker
            v-model:open="picker"
            :multiple="false"
            initial-category="image"
            :selected="form.image ? [{ id: form.image, role: 'attachment', sort_order: 0 }] : []"
            @confirm="chooseImage"
        />
    </AppLayout>
</template>
<style scoped>
.panels {
    display: grid;
    min-width: 0;
    gap: 12px 16px;
}
@media (min-width: 1280px) {
    .panels {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.07fr);
    }
}
small {
    display: block;
    text-align: right;
    margin-top: 4px;
    font-size: 13px;
}
.fields {
    display: grid;
    gap: 8px;
    --label: 29%;
}
.homepage {
    --label: 34%;
}
.verification {
    --label: 40%;
}
.verification input::placeholder {
    color: #504f69;
    font-weight: 400;
}
.verification svg:first-child path[stroke] {
    fill: none;
    stroke-width: 3.5;
}
.schema {
    --label: 35%;
    gap: 12px;
}
.fields label:not(.switch) {
    display: grid;
    align-items: center;
    grid-template-columns: var(--label) minmax(0, 1fr);
    gap: 12px;
}
textarea {
    height: 60px;
    padding-top: 5px;
    resize: vertical;
}
::placeholder {
    color: #17172b;
    opacity: 1;
}
.social {
    display: grid;
    grid-template-columns: 1fr 169px;
    gap: 10px;
}
@container (max-width:470px) {
    .fields label:not(.switch) {
        grid-template-columns: 1fr;
        gap: 4px;
    }
    .social {
        grid-template-columns: 1fr;
    }
    .social > div:last-child {
        width: 169px;
    }
}
button {
    cursor: pointer;
}
</style>
<style scoped src="./settings-tab.css"></style>
