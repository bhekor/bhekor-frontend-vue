<script setup lang="ts">
import { Input } from '@/components/ui/input';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import SettingsSelect from '@/components/website-settings/SettingsSelect.vue';
import SettingsSwitch from '@/components/website-settings/SettingsSwitch.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { usePreferences } from './usePreferences';

import { Head } from '@inertiajs/vue3';
import { Cloud, CloudUpload, Crop, Image as ImageIcon, Info, Layers } from 'lucide-vue-next';

import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';

function defaults() {
    return {
        directory: 'uploads',
        organization: 'Year and month (/uploads/2026/01/)',
        subsizes: true,
        metadata: true,
        replace: false,
        jpeg: 82,
        webp: 80,
        generate: true,
        modern: true,
        resize: false,
        dimension: 2560,
        sizes: [
            { name: 'Thumbnail', width: 150, height: 150, crop: true },
            { name: 'Medium', width: 300, height: 300, crop: true },
            { name: 'Large', width: 1024, height: 1024, crop: true },
            { name: 'Full', width: '', height: '', crop: false },
        ],
        driver: 'Local (Server)',
        limit: 10,
        types: 'jpg, jpeg, png, gif, webp, svg, mp4, webm, pdf',
    };
}
const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences('media', defaults());
</script>
<template>
    <Head title="Media" />
    <AppLayout>
        <form @submit.prevent="save" class="settings-editor text-[#171626]">
            <div v-if="error" role="alert" class="p-3 text-red-700">{{ error }} <button v-if="!ready" type="button" @click="load">Retry</button></div>
            <div v-if="saving" role="status">Saving…</div>
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading title="Media" description="Manage how media files are uploaded, stored, and displayed on your site." />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                    <SettingsNav :loading="loading" class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3" active="Media" />
                    <fieldset style="display: contents" :disabled="disabled">
                        <div class="grid min-w-0 gap-2">
                            <div class="grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)]">
                                <section>
                                    <article>
                                        <header>
                                            <span><ImageIcon /></span>
                                            <div>
                                                <h2>Media Settings</h2>
                                                <p>Configure default media upload and organization options.</p>
                                            </div>
                                        </header>
                                        <div class="fields">
                                            <label class="field">Default upload directory<Input v-model="form.directory" /></label>
                                            <label class="field"
                                                >Organize uploads by<SettingsSelect
                                                    v-model="form.organization"
                                                    label="Organize uploads by"
                                                    :options="[
                                                        'Year and month (/uploads/2026/01/)',
                                                        'Year (/uploads/2026/)',
                                                        'Single directory (/uploads/)',
                                                    ]"
                                            /></label>
                                            <div class="grid gap-2.5 pt-2">
                                                <label class="switch"
                                                    ><SettingsSwitch v-model="form.subsizes" />Create image sub-sizes automatically</label
                                                ><label class="switch"
                                                    ><SettingsSwitch v-model="form.metadata" />Generate image metadata (EXIF, IPTC, etc.)</label
                                                ><label class="switch"
                                                    ><SettingsSwitch v-model="form.replace" />Allow users to replace media files</label
                                                >
                                            </div>
                                        </div>
                                    </article>
                                    <article class="grow">
                                        <header>
                                            <span><Crop /></span>
                                            <div>
                                                <h2>Image Processing</h2>
                                                <p>Control how your images are resized and optimized.</p>
                                            </div>
                                        </header>
                                        <div class="fields">
                                            <label class="field"
                                                >Default JPEG quality<span class="flex items-center gap-3"
                                                    ><Input style="width: 90px" type="number" min="1" max="100" v-model.number="form.jpeg" />%</span
                                                ></label
                                            >
                                            <label class="field"
                                                >Default WebP quality<span class="flex items-center gap-3"
                                                    ><Input style="width: 90px" type="number" min="1" max="100" v-model.number="form.webp" />%</span
                                                ></label
                                            >
                                            <div class="grid gap-2.5 pt-1">
                                                <label class="switch"
                                                    ><SettingsSwitch v-model="form.generate" />Generate WebP versions (if supported)</label
                                                ><label class="switch"
                                                    ><SettingsSwitch v-model="form.modern" />Use modern image formats (WebP, AVIF)</label
                                                ><label class="switch"><SettingsSwitch v-model="form.resize" />Resize large images on upload</label>
                                            </div>
                                            <label class="field"
                                                >Maximum image dimension<span class="flex items-center gap-3"
                                                    ><Input style="width: 120px" type="number" min="1" v-model.number="form.dimension" />px</span
                                                ></label
                                            >
                                        </div>
                                    </article>
                                </section>
                                <section>
                                    <article>
                                        <header>
                                            <span><Layers /></span>
                                            <div>
                                                <h2>Image Sizes</h2>
                                                <p>Define the default image sizes generated for uploaded images.</p>
                                            </div>
                                        </header>
                                        <table>
                                            <thead>
                                                <tr>
                                                    <th>Size name</th>
                                                    <th>Width (px)</th>
                                                    <th>Height (px)</th>
                                                    <th>Crop</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr v-for="size in form.sizes" :key="size.name">
                                                    <th scope="row">{{ size.name }}</th>
                                                    <td v-for="axis in ['width', 'height'] as const" :key="axis">
                                                        <Input
                                                            type="number"
                                                            min="1"
                                                            v-model.number="size[axis]"
                                                            :aria-label="size.name + ' ' + axis"
                                                            :disabled="size.name === 'Full'"
                                                            placeholder="—"
                                                        />
                                                    </td>
                                                    <td>
                                                        <SettingsSwitch
                                                            v-model="size.crop"
                                                            :aria-label="'Crop ' + size.name"
                                                            :disabled="size.name === 'Full'"
                                                        />
                                                    </td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </article>
                                    <article class="secondary">
                                        <header>
                                            <span><Cloud /></span>
                                            <div>
                                                <h2>Storage</h2>
                                                <p>Choose where and how media files are stored.</p>
                                            </div>
                                        </header>
                                        <div class="fields">
                                            <label class="field"
                                                >Storage driver<SettingsSelect
                                                    v-model="form.driver"
                                                    label="Storage driver"
                                                    :options="['Local (Server)', 'Amazon S3']"
                                            /></label>
                                        </div>
                                    </article>
                                    <article class="secondary grow">
                                        <header>
                                            <span><CloudUpload /></span>
                                            <div>
                                                <h2>Upload Restrictions</h2>
                                                <p>Set limits and allowed file types for media uploads.</p>
                                            </div>
                                        </header>
                                        <div class="fields">
                                            <label class="field"
                                                >Maximum file size<span class="flex items-center gap-3"
                                                    ><Input style="width: 133px" type="number" min="1" v-model.number="form.limit" />MB</span
                                                ></label
                                            >
                                            <label class="field"
                                                >Allowed file types<Input v-model="form.types" aria-describedby="types-help"
                                            /></label>
                                            <p id="types-help">Separate file types with commas (e.g., jpg, png, pdf).</p>
                                        </div>
                                    </article>
                                </section>
                            </div>
                            <aside>
                                <div class="flex items-start gap-4 rounded-xl bg-[#efe8ff] px-3 py-2">
                                    <Info class="size-6 shrink-0 text-violet-700" />
                                    <div>
                                        <h2>Media Tip</h2>
                                        <p>
                                            Use optimized image sizes and modern formats (e.g., WebP) to improve your site's performance and loading
                                            speed.
                                        </p>
                                    </div>
                                </div>
                            </aside>
                        </div>
                    </fieldset>
                </div>
            </main>
            <SettingsActions :disabled="disabled" @reset="reset" @discard="discard" /></form
    ></AppLayout>
</template>
<style scoped>
section {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
}
.fields {
    display: grid;
    gap: 8px;
}
.field {
    display: grid;
    grid-template-columns: 39fr 59fr;
    align-items: center;
    gap: 10px;
}
.secondary .field {
    grid-template-columns: 34fr 64fr;
}
#types-help {
    margin-left: 36%;
}
table {
    margin-top: 7px;
    width: 100%;
    table-layout: fixed;
    text-align: center;
}
thead {
    background: #f5f5fc;
}
th,
td {
    height: 42px;
    font-weight: inherit;
}
th:first-child {
    text-align: left;
    width: 29%;
    padding-left: 5%;
}
th:last-child {
    width: 18%;
}
tbody tr:nth-child(even) {
    background: #faf9fd;
}
article td input[type='number'] {
    width: 82%;
    height: 30px;
}
td input[type='checkbox'] {
    margin: auto;
}
input:disabled {
    cursor: default;
}
@container (max-width:445px) {
    .field,
    .secondary .field {
        grid-template-columns: minmax(0, 1fr);
        gap: 4px;
    }
    #types-help {
        margin: 0;
    }
    .fields {
        margin-inline: 0;
    }
    table {
        font-size: 13px;
    }
    th:first-child {
        padding: 0;
    }
    article td input[type='number'] {
        padding: 0 4px;
        width: 95%;
    }
}
</style>
<style scoped src="./settings-tab.css"></style>
