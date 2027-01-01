<script setup lang="ts">
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import SettingsSelect from '@/components/website-settings/SettingsSelect.vue';
import SettingsSwitch from '@/components/website-settings/SettingsSwitch.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { usePreferences } from './usePreferences';

import { Head } from '@inertiajs/vue3';
import { Info, Layers, MessageCircleMore, ShieldCheck, User } from 'lucide-vue-next';

import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';

const options = [
    ['posts', 'Allow comments on new posts'],
    ['pages', 'Allow comments on pages'],
    ['approval', 'Require comment approval'],
    ['identity', 'Comment author must fill in name and email'],
    ['cookies', 'Show comment cookies opt-in checkbox'],
] as const;
function defaults() {
    return {
        posts: true,
        pages: false,
        approval: true,
        identity: true,
        cookies: true,
        queue: 'URL, http, https, www.',
        trash: 'spam, buy now, casino',
        perPage: 20,
        order: 'Oldest first',
        threaded: true,
        depth: 3,
        avatars: true,
        avatar: 'Gravatar (Global)',
        size: 64,
    };
}
const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences('discussion', defaults());
</script>
<template>
    <Head title="Discussion" />
    <AppLayout>
        <form @submit.prevent="save" class="settings-editor text-[#171626]">
            <div v-if="error" role="alert" class="p-3 text-red-700">{{ error }} <button v-if="!ready" type="button" @click="load">Retry</button></div>
            <div v-if="saving" role="status">Saving…</div>
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading title="Discussion" description="Control comments, feedback, and user discussions on your site." />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,1.065fr)]">
                    <SettingsNav :loading="loading" class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3" active="Discussion" />
                    <fieldset style="display: contents" :disabled="disabled">
                        <section class="grid min-w-0 content-start gap-4">
                            <article>
                                <header>
                                    <span><MessageCircleMore /></span>
                                    <h2>Comment Settings</h2>
                                </header>
                                <div class="grid gap-3">
                                    <label v-for="[key, label] in options" :key="key" class="switch"
                                        ><SettingsSwitch v-model="form[key]" />{{ label }}</label
                                    >
                                </div>
                            </article>
                            <article>
                                <header>
                                    <span><ShieldCheck /></span>
                                    <h2>Comment Moderation</h2>
                                </header>
                                <div class="grid gap-3">
                                    <label
                                        >Hold a comment in the queue if it contains<Textarea v-model="form.queue" aria-describedby="terms-help" />
                                    </label>
                                    <label
                                        >Move a comment to trash if it contains<Textarea v-model="form.trash" aria-describedby="terms-help"
                                    /></label>
                                    <p id="terms-help" class="-mt-1">Separate multiple words or phrases with commas.</p>
                                </div>
                            </article>
                        </section>
                        <section class="grid min-w-0 content-start gap-3.5">
                            <article>
                                <header>
                                    <span><Layers /></span>
                                    <h2>Comment Display</h2>
                                </header>
                                <div class="fields">
                                    <label class="row">Comments per page<Input type="number" min="1" v-model.number="form.perPage" /></label>
                                    <label class="row"
                                        >Comments order<SettingsSelect
                                            v-model="form.order"
                                            label="Comments order"
                                            :options="['Oldest first', 'Newest first']"
                                    /></label>
                                    <label class="switch mt-1.5"><SettingsSwitch v-model="form.threaded" />Enable threaded (nested) comments</label>
                                    <label class="row text-[#5c5970]"
                                        ><span class="nested">Maximum reply depth</span
                                        ><Input type="number" min="1" v-model.number="form.depth" :disabled="!form.threaded"
                                    /></label>
                                </div>
                            </article>
                            <article>
                                <header>
                                    <span><User /></span>
                                    <div>
                                        <h2>Avatars</h2>
                                        <p>Display profile pictures next to comments.</p>
                                    </div>
                                </header>
                                <div class="fields">
                                    <label class="switch"><SettingsSwitch v-model="form.avatars" />Show avatars</label>
                                    <label class="row"
                                        ><span class="indent">Default avatar</span
                                        ><SettingsSelect
                                            v-model="form.avatar"
                                            label="Default avatar"
                                            :options="['Gravatar (Global)', 'Blank', 'Initials']"
                                            :disabled="!form.avatars"
                                    /></label>
                                    <label class="row"
                                        ><span class="indent">Avatar size</span
                                        ><span class="relative"
                                            ><Input
                                                type="number"
                                                min="1"
                                                v-model.number="form.size"
                                                :disabled="!form.avatars"
                                                aria-label="Avatar size in pixels"
                                            /><span
                                                class="pointer-events-none absolute top-2"
                                                :style="{ left: String(form.size).length + 0.5 + 'ch', marginLeft: '14px' }"
                                                >px</span
                                            ></span
                                        ></label
                                    >
                                </div>
                            </article>
                            <aside>
                                <div class="rounded-xl bg-[#f1eaff] px-5 py-2.5">
                                    <h2 class="mb-2 flex items-center gap-3"><Info class="size-6 text-violet-700" />Discussion Tip</h2>
                                    <p>
                                        Use the Discussion settings to manage comments, reduce spam, and control how discussions appear on your site.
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
.fields {
    display: grid;
    gap: 8px;
}
.row {
    display: grid;
    grid-template-columns: 46fr 53fr;
    align-items: center;
    gap: 12px;
}
.indent {
    padding-left: 30px;
}
.nested {
    padding-left: 62px;
    font-weight: 450;
}
textarea {
    height: 64px;
    margin-top: 6px;
    padding: 9px 12px;
    resize: vertical;
}
input[type='number'] {
    max-width: 160px;
}
:disabled {
    opacity: 0.55;
}
@container (max-width:445px) {
    .nested,
    .indent {
        padding: 0;
    }
    .fields {
        padding-left: 0;
    }
}
@container (max-width:330px) {
    .row {
        grid-template-columns: 1fr;
        gap: 4px;
    }
}
</style>
<style scoped src="./settings-tab.css"></style>
