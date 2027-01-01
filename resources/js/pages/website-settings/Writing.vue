<script setup lang="ts">
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import SettingsSelect from '@/components/website-settings/SettingsSelect.vue';
import SettingsSwitch from '@/components/website-settings/SettingsSwitch.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { listTerms } from '@/lib/taxonomy-api';
import { toast } from '@/shared/notifications';
import { Head } from '@inertiajs/vue3';
import { CalendarDays, Feather, FileText, Info, Pencil } from 'lucide-vue-next';
import { onMounted, ref } from 'vue';
import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';
import { usePreferences } from './usePreferences';

const columns = [
    [
        {
            title: 'Writing Settings',
            description: 'Set default options for creating and editing content.',
            icon: Pencil,
            switches: [
                ['autosave', 'Enable autosave when writing', true],
                ['revisions', 'Enable revision history', true],
                ['word_count', 'Enable word count in editor', false],
            ],
            fields: [
                ['format', 'Default post format', ['Standard', 'Gallery', 'Video', 'Audio']],
                ['editor', 'Default editor', ['Block Editor (Branble)', 'Classic Editor']],
                ['category', 'Default category', ['Uncategorized']],
            ],
        },
        { title: 'Content Defaults', description: 'Set default values for new posts and pages.', icon: FileText, switches: [], fields: [] },
    ],
    [
        {
            title: 'Publishing Settings',
            description: 'Configure how content is published and scheduled.',
            icon: CalendarDays,
            switches: [
                ['schedule', 'Allow scheduled publishing', true],
                ['authors', 'Allow authors to publish content', true],
                ['review', 'Require editorial review before publishing', false],
            ],
            fields: [
                ['status', 'Default post status', ['Draft', 'Pending review', 'Published']],
                ['expiration', 'Post expiration', ['Do not expire', 'After 7 days', 'After 30 days']],
            ],
        },
        {
            title: 'Writing Enhancements',
            description: 'Additional writing and formatting options.',
            icon: Feather,
            switches: [
                ['patterns', 'Enable text patterns (e.g. /heading, /list)', true],
                ['embeds', 'Enable media embeds (e.g. YouTube, Vimeo, etc.)', true],
                ['markdown', 'Enable Markdown shortcuts', true],
                ['suggest', 'Suggest categories and tags while writing', false],
                ['focus', 'Enable distraction-free writing mode', false],
            ],
            fields: [],
        },
    ],
] as const;
const categories = ref([{ label: 'Uncategorized', value: '' }]);
onMounted(async () => {
    try {
        const result = await listTerms('category', { per_page: 100, sort: 'name' });
        categories.value.push(...result.items.map((t) => ({ label: t.name, value: t.id })));
    } catch {
        toast.info('Could not load categories.');
    }
});
function defaults() {
    const data: Record<string, string | boolean | number> = { title: '', content: '', length: 55 };
    for (const column of columns)
        for (const card of column) {
            for (const [key, , v] of card.switches) data[key] = v;
            for (const [key, , opts] of card.fields) data[key] = key === 'category' ? '' : opts[0];
        }
    return { ...data, title: '', content: '', length: 55 } as typeof data & { title: string; content: string; length: number };
}
const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences('writing', defaults());
</script>
<template>
    <Head title="Writing &amp; Publishing" />
    <AppLayout>
        <form @submit.prevent="save" class="settings-editor text-[#171626]">
            <div v-if="error" role="alert" class="p-3 text-red-700">{{ error }} <button v-if="!ready" type="button" @click="load">Retry</button></div>
            <div v-if="saving" role="status">Saving…</div>
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading
                    title="Writing &amp; Publishing"
                    description="Configure the writing experience, content creation defaults, and publishing options."
                />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,1.11fr)]">
                    <SettingsNav
                        :loading="loading"
                        class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3"
                        active="Writing &amp; Publishing"
                    />
                    <fieldset style="display: contents" :disabled="disabled">
                        <section v-for="(column, index) in columns" :key="index" class="flex min-w-0 flex-col gap-3.5">
                            <article v-for="card in column" :key="card.title" class="flex flex-col" :class="{ grow: !card.switches.length }">
                                <header>
                                    <span class="grid size-[46px] shrink-0 place-items-center rounded-xl bg-[#f0e8ff] text-violet-700"
                                        ><component :is="card.icon" class="size-6"
                                    /></span>
                                    <div>
                                        <h2>{{ card.title }}</h2>
                                        <p>{{ card.description }}</p>
                                    </div>
                                </header>
                                <div v-if="card.fields.length" class="grid gap-2" :class="index ? 'order-last mt-2' : 'mb-3'">
                                    <label v-for="[key, label, options] in card.fields" :key="label" class="row" :class="{ publishing: index }"
                                        >{{ label }}
                                        <SettingsSelect
                                            :model-value="String(form[key])"
                                            @update:model-value="form[key] = $event ?? false"
                                            :label="label"
                                            :options="key === 'category' ? categories : options"
                                        />
                                    </label>
                                </div>
                                <div v-if="card.switches.length" class="grid" :class="card.fields.length ? 'gap-2.5' : 'gap-1.5'">
                                    <label v-for="[key, label] in card.switches" :key="label" class="flex cursor-pointer items-center gap-4"
                                        ><SettingsSwitch :model-value="Boolean(form[key])" @update:model-value="form[key] = $event ?? false" />{{
                                            label
                                        }}</label
                                    >
                                </div>
                                <div v-else class="defaults grid gap-2 pb-3">
                                    <label class="row"
                                        >Default post title<Input v-model="form.title" placeholder="Enter default post title (optional)"
                                    /></label>
                                    <label class="row"
                                        ><span class="self-start pt-1">Default post content</span
                                        ><Textarea v-model="form.content" placeholder="Enter default content (optional)" />
                                    </label>
                                    <label class="mt-2 flex flex-wrap items-center gap-3"
                                        >Default excerpt length<Input v-model.number="form.length" type="number" min="0" /><span class="font-normal"
                                            >words</span
                                        ></label
                                    >
                                </div>
                            </article>
                            <aside v-if="index">
                                <div class="rounded-xl bg-[#f0e9ff] px-4 py-2">
                                    <h2 class="mb-1.5 flex items-center gap-4">
                                        <Info class="size-6 text-violet-700" />Writing &amp; Publishing Tip
                                    </h2>
                                    <p>
                                        Use these settings to customize the writing experience, set defaults for new content, and control how and when
                                        content is published.
                                    </p>
                                </div>
                            </aside>
                        </section>
                    </fieldset>
                </div>
            </main>
            <SettingsActions :disabled="disabled" @reset="reset" @discard="discard" />
        </form>
    </AppLayout>
</template>
<style scoped>
.row {
    display: grid;
    grid-template-columns: 39fr 59fr;
    gap: 10px;
    align-items: center;
}
.publishing {
    grid-template-columns: 1fr 1fr;
}
.defaults .row {
    grid-template-columns: 32fr 66fr;
}
@container (max-width:380px) {
    .row,
    .defaults .row {
        grid-template-columns: minmax(0, 1fr);
        gap: 4px;
    }
}
textarea {
    height: 103px;
    padding-top: 7px;
}
input::placeholder,
textarea::placeholder {
    color: #55556f;
    font-weight: 400;
}
input[type='number'] {
    max-width: 125px;
}
</style>
<style scoped src="./settings-tab.css"></style>
