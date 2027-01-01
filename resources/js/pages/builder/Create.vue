<script setup lang="ts">
/**
 * Create Builder Document — matches Pages / Page Builder admin layout.
 */
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, type SelectOption } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { createBuilderDocument } from '@/lib/builder-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BuilderDocumentType } from '@/types/builder';
import { Head, Link, router } from '@inertiajs/vue3';
import { Boxes, ChevronDown, ChevronLeft, FileText, LayoutGrid, LayoutTemplate, Plus, Sparkles } from 'lucide-vue-next';
import { computed, ref } from 'vue';

const { canCreateBuilder, canCreateContent, canUpdateBuilder } = useCmsPermissions();

const DEFAULT_DOCUMENT = {
    format_version: '1.0.0',
    styles: {},
    root: {
        id: 'root',
        type: 'core.container',
        settings: { tag: 'div' },
        children: [],
    },
};

const type = ref<BuilderDocumentType>('page');
const title = ref('');
const description = ref('');
const templateKind = ref('');
const documentJson = ref(JSON.stringify(DEFAULT_DOCUMENT, null, 2));
const showAdvanced = ref(false);
const saving = ref(false);
const error = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});

const showTemplateKind = computed(() => type.value === 'template');

const typeOptions: SelectOption[] = [
    { value: 'page', label: 'Page' },
    { value: 'template', label: 'Template' },
    { value: 'reusable_component', label: 'Reusable component' },
];

const templateKindOptions: SelectOption[] = [
    { value: '', label: 'None' },
    { value: 'header', label: 'Header' },
    { value: 'footer', label: 'Footer' },
    { value: 'homepage', label: 'Homepage' },
    { value: 'single', label: 'Single' },
    { value: 'archive', label: 'Archive' },
    { value: 'category', label: 'Category' },
    { value: 'author', label: 'Author' },
    { value: 'search', label: 'Search' },
    { value: '404', label: '404' },
];

const typeHint = computed(() => {
    if (type.value === 'template') {
        return 'Theme templates power headers, footers, and layout slots across your site.';
    }
    if (type.value === 'reusable_component') {
        return 'Reusable components can be inserted into other builder documents.';
    }
    return 'Page documents are full visual layouts you design in the Page Builder.';
});

const fieldClass =
    'h-10 w-full rounded-[10px] border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0';
const textareaClass =
    'rounded-[10px] border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0';

async function submit() {
    if (!canCreateBuilder.value) {
        return;
    }

    saving.value = true;
    error.value = null;
    fieldErrors.value = {};

    let document: Record<string, unknown>;
    try {
        document = JSON.parse(documentJson.value) as Record<string, unknown>;
    } catch {
        fieldErrors.value = { document: 'Document JSON is invalid.' };
        showAdvanced.value = true;
        saving.value = false;
        return;
    }

    const meta: Record<string, unknown> = {};
    if (type.value === 'template' && templateKind.value) {
        meta.template_kind = templateKind.value;
    }

    try {
        const created = await createBuilderDocument({
            create_page: type.value === 'page' && canCreateContent.value && canUpdateBuilder.value,
            type: type.value,
            title: title.value,
            description: description.value || null,
            meta,
            document,
        });
        toast.success('Document created.');
        router.visit(adminUrl(`/builder/${created.id}/edit`));
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to create document.';
        }
        notifyApiError(err, { fallback: 'Unable to create document.', dedupeKey: 'builder-create' });
    } finally {
        saving.value = false;
    }
}

function resetDocumentJson() {
    documentJson.value = JSON.stringify(DEFAULT_DOCUMENT, null, 2);
}
</script>

<template>
    <Head title="New Document" />

    <AppLayout>
        <div class="builder-create-page min-h-full text-[#171626]">
            <main class="mx-auto max-w-[1700px] space-y-5 px-5 pb-10 pt-6 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <Link
                            :href="adminUrl('/builder')"
                            class="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#ded9ec] bg-white text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                            aria-label="Back to Page Builder"
                        >
                            <ChevronLeft class="size-5" />
                        </Link>
                        <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                            <Plus class="size-[22px]" />
                        </span>
                        <div>
                            <h1 class="text-[22px] font-bold leading-tight tracking-[-0.03em]">New Document</h1>
                            <p class="mt-1 text-[15px] text-[#55536a]">
                                Create a page, template, or reusable component, then design it in the visual editor.
                            </p>
                        </div>
                    </div>
                </section>

                <div v-if="!canCreateBuilder" class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                    You do not have permission to create Builder documents.
                </div>

                <div v-else class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
                    <form class="space-y-5" @submit.prevent="submit">
                        <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-5 shadow-[0_2px_8px_rgba(32,24,64,.025)] md:p-6">
                            <div class="mb-5">
                                <h2 class="text-[17px] font-extrabold tracking-tight text-[#151527]">Document details</h2>
                                <p class="mt-1 text-[13px] text-[#55536a]">Choose a type and give this document a clear title.</p>
                            </div>

                            <div class="grid gap-4 md:grid-cols-2">
                                <div class="grid gap-1.5">
                                    <Label for="doc-type" class="text-xs font-semibold text-slate-700">Document type</Label>
                                    <div class="w-full min-w-0 [&_.relative]:flex [&_.relative]:w-full">
                                        <Select
                                            id="doc-type"
                                            v-model="type"
                                            :options="typeOptions"
                                            aria-label="Document type"
                                            class="h-10 min-w-0 rounded-[10px] border-[#e0dce9] bg-[#f8f7fb]"
                                        />
                                    </div>
                                    <p class="text-[12px] text-slate-500">{{ typeHint }}</p>
                                    <InputError :message="fieldErrors.type" />
                                </div>

                                <div v-if="showTemplateKind" class="grid gap-1.5">
                                    <Label for="template-kind" class="text-xs font-semibold text-slate-700">Template kind</Label>
                                    <div class="w-full min-w-0 [&_.relative]:flex [&_.relative]:w-full">
                                        <Select
                                            id="template-kind"
                                            v-model="templateKind"
                                            :options="templateKindOptions"
                                            aria-label="Template kind"
                                            class="h-10 min-w-0 rounded-[10px] border-[#e0dce9] bg-[#f8f7fb]"
                                        />
                                    </div>
                                    <InputError :message="fieldErrors['meta.template_kind']" />
                                </div>

                                <div class="grid gap-1.5 md:col-span-2">
                                    <Label for="doc-title" class="text-xs font-semibold text-slate-700">Title</Label>
                                    <Input
                                        id="doc-title"
                                        v-model="title"
                                        required
                                        maxlength="255"
                                        placeholder="e.g. Landing page"
                                        :class="fieldClass"
                                    />
                                    <InputError :message="fieldErrors.title" />
                                </div>

                                <div class="grid gap-1.5 md:col-span-2">
                                    <Label for="doc-description" class="text-xs font-semibold text-slate-700">Description</Label>
                                    <Textarea
                                        id="doc-description"
                                        v-model="description"
                                        :rows="3"
                                        placeholder="Optional short summary for your team"
                                        :class="textareaClass"
                                    />
                                    <InputError :message="fieldErrors.description" />
                                </div>
                            </div>
                        </section>

                        <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-5 shadow-[0_2px_8px_rgba(32,24,64,.025)] md:p-6">
                            <button
                                type="button"
                                class="flex w-full items-center justify-between gap-3 text-left"
                                @click="showAdvanced = !showAdvanced"
                            >
                                <div>
                                    <h2 class="text-[17px] font-extrabold tracking-tight text-[#151527]">Advanced</h2>
                                    <p class="mt-1 text-[13px] text-[#55536a]">
                                        Optional starter JSON. Most users can leave the default and design visually after create.
                                    </p>
                                </div>
                                <ChevronDown
                                    class="size-5 shrink-0 text-slate-500 transition-transform"
                                    :class="showAdvanced && 'rotate-180'"
                                />
                            </button>

                            <div v-if="showAdvanced" class="mt-5 space-y-3 border-t border-[#eeeaf4] pt-5">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <Label for="doc-json" class="text-xs font-semibold text-slate-700">Document JSON</Label>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        class="h-8 rounded-lg border-[#d9d5e7]"
                                        @click="resetDocumentJson"
                                    >
                                        Reset starter
                                    </Button>
                                </div>
                                <Textarea
                                    id="doc-json"
                                    v-model="documentJson"
                                    class="font-mono text-xs"
                                    :class="textareaClass"
                                    :rows="16"
                                />
                                <p class="text-[12px] text-slate-500">
                                    Provide a valid Universal Builder document body. Format id and document UUID are assigned by the
                                    server.
                                </p>
                                <InputError :message="fieldErrors.document || fieldErrors['document.root']" />
                            </div>
                        </section>

                        <p
                            v-if="error"
                            class="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
                            role="alert"
                        >
                            {{ error }}
                        </p>

                        <div class="flex flex-wrap items-center gap-3">
                            <Button
                                type="submit"
                                class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-6 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                                :disabled="saving || !title.trim()"
                            >
                                {{ saving ? 'Creating…' : 'Create & open editor' }}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                class="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                                as-child
                            >
                                <Link :href="adminUrl('/builder')">Cancel</Link>
                            </Button>
                        </div>
                    </form>

                    <aside class="space-y-4">
                        <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                            <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold text-[#151527]">
                                <span class="flex size-8 items-center justify-center rounded-lg bg-[#f0e7ff] text-violet-700">
                                    <LayoutGrid class="size-4" />
                                </span>
                                Document types
                            </h2>
                            <ul class="space-y-2.5 text-[13px] text-[#3f3d52]">
                                <li class="flex gap-2.5 rounded-[10px] border border-[#ebe7f4] bg-[#fbfafd] px-3 py-2.5">
                                    <FileText class="mt-0.5 size-4 shrink-0 text-violet-600" />
                                    <span><strong class="font-semibold text-slate-900">Page</strong> — full visual layout for a site page.</span>
                                </li>
                                <li class="flex gap-2.5 rounded-[10px] border border-[#ebe7f4] bg-[#fbfafd] px-3 py-2.5">
                                    <LayoutTemplate class="mt-0.5 size-4 shrink-0 text-violet-600" />
                                    <span><strong class="font-semibold text-slate-900">Template</strong> — header, footer, or theme slot.</span>
                                </li>
                                <li class="flex gap-2.5 rounded-[10px] border border-[#ebe7f4] bg-[#fbfafd] px-3 py-2.5">
                                    <Boxes class="mt-0.5 size-4 shrink-0 text-violet-600" />
                                    <span><strong class="font-semibold text-slate-900">Component</strong> — reusable block for other documents.</span>
                                </li>
                            </ul>
                        </section>

                        <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                            <div class="rounded-[10px] bg-[#f3eaff] p-3.5">
                                <div class="mb-2 flex items-center gap-2">
                                    <Sparkles class="size-5 text-violet-700" />
                                    <h2 class="text-[15px] font-extrabold text-[#151527]">Next step</h2>
                                </div>
                                <p class="text-[13px] leading-[1.5] text-[#25243b]">
                                    After you create the document, you’ll open the visual editor to add widgets, adjust layout, and
                                    publish when ready.
                                </p>
                            </div>
                        </section>
                    </aside>
                </div>
            </main>
        </div>
    </AppLayout>
</template>

<style scoped>
.builder-create-page {
    background: #f8f7fb;
}
</style>
