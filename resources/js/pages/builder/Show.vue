<script setup lang="ts">
/**
 * Builder document details — matches Page Builder list/create admin layout.
 */
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import {
    deleteBuilderDocument,
    getBuilderDocument,
    getBuilderRevision,
    listBuilderRevisions,
    publishBuilderDocument,
    restoreBuilderRevision,
    updateBuilderDocument,
} from '@/lib/builder-api';
import { notifyApiError, toast } from '@/shared/notifications';
import { formatDateTime } from '@/lib/datetime';
import type { BuilderDocument, BuilderDocumentRevision } from '@/types/builder';
import { Head, Link, router } from '@inertiajs/vue3';
import { Boxes, ChevronDown, ChevronLeft, FileText, History, LayoutGrid, LayoutTemplate, Pencil, Trash2 } from 'lucide-vue-next';
import { computed, onMounted, ref, type Component } from 'vue';

const props = defineProps<{
    documentId: string;
}>();


const {
    canViewBuilder,
    canUpdateBuilder,
    canPublishBuilder,
    canDeleteBuilder,
    canRestoreBuilderRevisions,
} = useCmsPermissions();

const document = ref<BuilderDocument | null>(null);
const revisions = ref<BuilderDocumentRevision[]>([]);
const selectedRevision = ref<BuilderDocumentRevision | null>(null);

const loading = ref(true);
const saving = ref(false);
const acting = ref(false);
const error = ref<string | null>(null);
const forbidden = ref(false);
const flash = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const showAdvanced = ref(false);

const title = ref('');
const description = ref('');
const documentJson = ref('');

const confirmOpen = ref(false);
const confirmKind = ref<'publish' | 'delete' | 'restore'>('publish');
const pendingRestoreId = ref<string | null>(null);

const fieldClass =
    'h-10 w-full rounded-[10px] border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0';
const textareaClass =
    'rounded-[10px] border-[#e0dce9] bg-[#f8f7fb] shadow-none focus-visible:ring-violet-200 focus-visible:ring-offset-0';

const typeLabel = computed(() => {
    const value = document.value?.type;
    if (value === 'reusable_component') return 'Component';
    if (value === 'template') return 'Template';
    return 'Page';
});

const typeIcon = computed<Component>(() => {
    const value = document.value?.type;
    if (value === 'reusable_component') return Boxes;
    if (value === 'template') return LayoutTemplate;
    return FileText;
});

const confirmTitle = computed(() => {
    if (confirmKind.value === 'delete') return 'Delete document?';
    if (confirmKind.value === 'restore') return 'Restore revision?';
    return 'Publish document?';
});

const confirmDescription = computed(() => {
    const name = document.value?.title || 'this document';
    if (confirmKind.value === 'delete') {
        return `Delete “${name}”? This soft-deletes the Builder document.`;
    }
    if (confirmKind.value === 'restore') {
        return 'Restore this revision into the current document? A new revision will be created.';
    }
    return `Publish “${name}” now?`;
});

const confirmLabel = computed(() => {
    if (confirmKind.value === 'delete') return 'Delete';
    if (confirmKind.value === 'restore') return 'Restore';
    return 'Publish';
});

async function loadDocument() {
    if (!canViewBuilder.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }

    loading.value = true;
    error.value = null;

    try {
        const item = await getBuilderDocument(props.documentId);
        document.value = item;
        title.value = item.title;
        description.value = item.description ?? '';
        documentJson.value = JSON.stringify(item.document, null, 2);
        const revisionResult = await listBuilderRevisions(props.documentId, { per_page: 50 });
        revisions.value = revisionResult.items;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else if (err instanceof ApiClientError && err.status === 404) {
            error.value = 'Document not found.';
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load document.';
        }
    } finally {
        loading.value = false;
    }
}

async function save() {
    if (!document.value || !canUpdateBuilder.value) {
        return;
    }

    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    let parsed: Record<string, unknown>;
    try {
        parsed = JSON.parse(documentJson.value) as Record<string, unknown>;
    } catch {
        fieldErrors.value = { document: 'Document JSON is invalid.' };
        showAdvanced.value = true;
        saving.value = false;
        return;
    }

    try {
        document.value = await updateBuilderDocument(props.documentId, {
            title: title.value,
            description: description.value || null,
            document: parsed,
        });
        documentJson.value = JSON.stringify(document.value.document, null, 2);
        const revisionResult = await listBuilderRevisions(props.documentId, { per_page: 50 });
        revisions.value = revisionResult.items;
        flash.value = 'Document saved.';
        toast.success(flash.value);
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to save document.';
        }
        notifyApiError(err, { fallback: 'Unable to save document.', dedupeKey: 'builder-document-save' });
    } finally {
        saving.value = false;
    }
}

function requestPublish() {
    if (!document.value || !canPublishBuilder.value) return;
    confirmKind.value = 'publish';
    pendingRestoreId.value = null;
    confirmOpen.value = true;
}

function requestDelete() {
    if (!document.value || !canDeleteBuilder.value) return;
    confirmKind.value = 'delete';
    pendingRestoreId.value = null;
    confirmOpen.value = true;
}

function requestRestore(revisionId: string) {
    if (!canRestoreBuilderRevisions.value) return;
    confirmKind.value = 'restore';
    pendingRestoreId.value = revisionId;
    confirmOpen.value = true;
}

async function runConfirmedAction() {
    if (!document.value) return;

    acting.value = true;
    error.value = null;
    flash.value = null;

    try {
        if (confirmKind.value === 'publish') {
            document.value = await publishBuilderDocument(props.documentId);
            const revisionResult = await listBuilderRevisions(props.documentId, { per_page: 50 });
            revisions.value = revisionResult.items;
            flash.value = 'Document published.';
            toast.success(flash.value);
            confirmOpen.value = false;
            return;
        }

        if (confirmKind.value === 'delete') {
            await deleteBuilderDocument(props.documentId);
            toast.success('Document deleted.');
            confirmOpen.value = false;
            router.visit(adminUrl('/builder'));
            return;
        }

        if (confirmKind.value === 'restore' && pendingRestoreId.value) {
            document.value = await restoreBuilderRevision(props.documentId, pendingRestoreId.value);
            title.value = document.value.title;
            description.value = document.value.description ?? '';
            documentJson.value = JSON.stringify(document.value.document, null, 2);
            const revisionResult = await listBuilderRevisions(props.documentId, { per_page: 50 });
            revisions.value = revisionResult.items;
            selectedRevision.value = null;
            flash.value = 'Revision restored.';
            toast.success(flash.value);
            confirmOpen.value = false;
        }
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Action failed.';
        notifyApiError(err, { fallback: 'Action failed.', dedupeKey: 'builder-document-show-action' });
        confirmOpen.value = false;
    } finally {
        acting.value = false;
        pendingRestoreId.value = null;
    }
}

async function inspectRevision(revisionId: string) {
    acting.value = true;
    error.value = null;
    try {
        selectedRevision.value = await getBuilderRevision(props.documentId, revisionId);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to load revision.';
    } finally {
        acting.value = false;
    }
}

function copyId() {
    if (!document.value) return;
    void navigator.clipboard.writeText(document.value.id);
    flash.value = 'Document ID copied.';
}

onMounted(() => {
    void loadDocument();
});
</script>

<template>
    <Head :title="document?.title ?? 'Builder Document'" />

    <AppLayout>
        <div class="builder-show-page min-h-full text-[#171626]">
            <main class="mx-auto max-w-[1700px] space-y-5 px-5 pb-10 pt-6 md:px-7">
                <div v-if="forbidden" class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                    You do not have permission to view this document.
                </div>

                <template v-else-if="loading">
                    <div class="flex items-center gap-4">
                        <Skeleton class="size-11 rounded-[10px]" />
                        <Skeleton class="size-11 rounded-[12px]" />
                        <div class="space-y-2">
                            <Skeleton class="h-6 w-64" />
                            <Skeleton class="h-4 w-96" />
                        </div>
                    </div>
                    <Skeleton class="h-40 w-full rounded-[14px]" />
                    <Skeleton class="h-64 w-full rounded-[14px]" />
                </template>

                <template v-else-if="document">
                    <section class="flex flex-wrap items-start justify-between gap-4">
                        <div class="flex min-w-0 items-start gap-4">
                            <Link
                                :href="adminUrl('/builder')"
                                class="mt-1 flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#ded9ec] bg-white text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                                aria-label="Back to Page Builder"
                            >
                                <ChevronLeft class="size-5" />
                            </Link>
                            <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                                <component :is="typeIcon" class="size-[22px]" />
                            </span>
                            <div class="min-w-0">
                                <div class="flex flex-wrap items-center gap-2">
                                    <h1 class="truncate text-[22px] font-bold leading-tight tracking-[-0.03em]">
                                        {{ document.title }}
                                    </h1>
                                    <span
                                        class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                                        :class="
                                            document.status === 'published'
                                                ? 'bg-[#e2f7e9] text-[#12652d]'
                                                : 'bg-[#efedf5] text-[#555267]'
                                        "
                                    >
                                        <span
                                            class="size-2 rounded-full"
                                            :class="document.status === 'published' ? 'bg-[#20a64a]' : 'bg-[#89879c]'"
                                        />
                                        {{ document.status === 'published' ? 'Published' : 'Draft' }}
                                    </span>
                                </div>
                                <p class="mt-1 text-[15px] text-[#55536a]">
                                    {{ document.description || `${typeLabel} document · Revision #${document.revision_number}` }}
                                </p>
                            </div>
                        </div>
                        <div class="flex flex-wrap items-center gap-3">
                            <Button
                                v-if="canPublishBuilder && document.status !== 'published'"
                                variant="outline"
                                class="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                                :disabled="acting"
                                @click="requestPublish"
                            >
                                Publish
                            </Button>
                            <Button
                                v-if="canViewBuilder"
                                as-child
                                class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                            >
                                <Link :href="adminUrl(`/builder/${documentId}/edit`)">
                                    <Pencil class="size-4" />
                                    Open Visual Editor
                                </Link>
                            </Button>
                        </div>
                    </section>

                    <p
                        v-if="flash"
                        class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700"
                    >
                        {{ flash }}
                        <button class="ml-2 underline" @click="flash = null">Dismiss</button>
                    </p>
                    <p
                        v-if="error"
                        class="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
                        role="alert"
                    >
                        {{ error }}
                        <button class="ml-2 underline" @click="error = null">Dismiss</button>
                    </p>

                    <div class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
                        <div class="space-y-5">
                            <form class="space-y-5" @submit.prevent="save">
                                <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-5 shadow-[0_2px_8px_rgba(32,24,64,.025)] md:p-6">
                                    <div class="mb-5">
                                        <h2 class="text-[17px] font-extrabold tracking-tight text-[#151527]">Document details</h2>
                                        <p class="mt-1 text-[13px] text-[#55536a]">Update metadata for this builder document.</p>
                                    </div>

                                    <div class="grid gap-4">
                                        <div class="grid gap-1.5">
                                            <Label for="show-title" class="text-xs font-semibold text-slate-700">Title</Label>
                                            <Input
                                                id="show-title"
                                                v-model="title"
                                                :disabled="!canUpdateBuilder || saving"
                                                maxlength="255"
                                                :class="fieldClass"
                                            />
                                            <InputError :message="fieldErrors.title" />
                                        </div>
                                        <div class="grid gap-1.5">
                                            <Label for="show-description" class="text-xs font-semibold text-slate-700">
                                                Description
                                            </Label>
                                            <Textarea
                                                id="show-description"
                                                v-model="description"
                                                :disabled="!canUpdateBuilder || saving"
                                                :rows="3"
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
                                            <h2 class="text-[17px] font-extrabold tracking-tight text-[#151527]">Document JSON</h2>
                                            <p class="mt-1 text-[13px] text-[#55536a]">
                                                Prefer the visual editor for layout changes. Edit raw JSON only when needed.
                                            </p>
                                        </div>
                                        <ChevronDown
                                            class="size-5 shrink-0 text-slate-500 transition-transform"
                                            :class="showAdvanced && 'rotate-180'"
                                        />
                                    </button>

                                    <div v-if="showAdvanced" class="mt-5 space-y-3 border-t border-[#eeeaf4] pt-5">
                                        <Label for="show-json" class="text-xs font-semibold text-slate-700">JSON body</Label>
                                        <Textarea
                                            id="show-json"
                                            v-model="documentJson"
                                            class="font-mono text-xs"
                                            :class="textareaClass"
                                            :rows="18"
                                            :disabled="!canUpdateBuilder || saving"
                                        />
                                        <InputError :message="fieldErrors.document" />
                                    </div>
                                </section>

                                <div class="flex flex-wrap items-center gap-3">
                                    <Button
                                        v-if="canUpdateBuilder"
                                        type="submit"
                                        class="h-[44px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-6 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                                        :disabled="saving || acting"
                                    >
                                        {{ saving ? 'Saving…' : 'Save changes' }}
                                    </Button>
                                    <Button
                                        v-if="canDeleteBuilder"
                                        type="button"
                                        variant="outline"
                                        class="h-[44px] gap-1.5 rounded-[10px] border-red-200 bg-white px-5 text-red-600 hover:bg-red-50"
                                        :disabled="saving || acting"
                                        @click="requestDelete"
                                    >
                                        <Trash2 class="size-4" />
                                        Delete
                                    </Button>
                                </div>
                            </form>

                            <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-5 shadow-[0_2px_8px_rgba(32,24,64,.025)] md:p-6">
                                <div class="mb-4 flex items-center gap-2">
                                    <span class="flex size-8 items-center justify-center rounded-lg bg-[#f0e7ff] text-violet-700">
                                        <History class="size-4" />
                                    </span>
                                    <div>
                                        <h2 class="text-[17px] font-extrabold tracking-tight text-[#151527]">Revision history</h2>
                                        <p class="text-[13px] text-[#55536a]">Inspect or restore earlier versions of this document.</p>
                                    </div>
                                </div>

                                <div v-if="revisions.length === 0" class="rounded-xl border border-dashed border-[#e2dfeb] px-4 py-8 text-center text-sm text-slate-500">
                                    No revisions yet.
                                </div>

                                <div v-else class="overflow-hidden rounded-[12px] border border-[#e8e5ef]/80">
                                    <div class="overflow-x-auto">
                                        <table class="w-full min-w-[640px] text-left text-[13px]">
                                            <thead class="h-[42px] border-b border-[#e8e5ef]/70 bg-[#fcfbfe] text-slate-800">
                                                <tr>
                                                    <th class="px-3 font-semibold">#</th>
                                                    <th class="px-3 font-semibold">Note</th>
                                                    <th class="px-3 font-semibold">Author</th>
                                                    <th class="px-3 font-semibold">Created</th>
                                                    <th class="px-3 text-center font-semibold">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr
                                                    v-for="revision in revisions"
                                                    :key="revision.id"
                                                    class="h-[52px] border-b border-[#ebe9f1]/75 last:border-0 hover:bg-[#fcfbfe]"
                                                >
                                                    <td class="px-3 font-medium">{{ revision.revision_number }}</td>
                                                    <td class="px-3 text-slate-600">{{ revision.note || '—' }}</td>
                                                    <td class="px-3">
                                                        <div class="flex items-center gap-2">
                                                            <span
                                                                class="flex size-7 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-800"
                                                            >
                                                                {{ (revision.created_by?.name || '—').slice(0, 1) }}
                                                            </span>
                                                            <span class="truncate">{{ revision.created_by?.name || '—' }}</span>
                                                        </div>
                                                    </td>
                                                    <td class="px-3 text-slate-600">{{ formatDateTime(revision.created_at) }}</td>
                                                    <td class="px-3">
                                                        <div class="flex items-center justify-center gap-2">
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                class="h-8 rounded-lg border-[#d9d5e7]"
                                                                :disabled="acting"
                                                                @click="inspectRevision(revision.id)"
                                                            >
                                                                Inspect
                                                            </Button>
                                                            <Button
                                                                v-if="canRestoreBuilderRevisions"
                                                                variant="outline"
                                                                size="sm"
                                                                class="h-8 rounded-lg border-[#d9d5e7] text-violet-700"
                                                                :disabled="acting"
                                                                @click="requestRestore(revision.id)"
                                                            >
                                                                Restore
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div
                                    v-if="selectedRevision"
                                    class="mt-4 space-y-3 rounded-[12px] border border-[#ebe7f4] bg-[#fbfafd] p-4"
                                >
                                    <div class="flex items-center justify-between gap-2">
                                        <h3 class="text-sm font-bold text-slate-900">
                                            Revision #{{ selectedRevision.revision_number }}
                                        </h3>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            class="h-8"
                                            @click="selectedRevision = null"
                                        >
                                            Close
                                        </Button>
                                    </div>
                                    <pre
                                        class="max-h-96 overflow-auto rounded-[10px] border border-[#ebe7f4] bg-white p-3 font-mono text-xs text-slate-700"
                                    >{{ JSON.stringify(selectedRevision.snapshot, null, 2) }}</pre>
                                </div>
                            </section>
                        </div>

                        <aside class="space-y-4">
                            <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                                <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold text-[#151527]">
                                    <span class="flex size-8 items-center justify-center rounded-lg bg-[#f0e7ff] text-violet-700">
                                        <LayoutGrid class="size-4" />
                                    </span>
                                    Overview
                                </h2>
                                <dl class="space-y-3 text-[13px]">
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-slate-500">Type</dt>
                                        <dd class="inline-flex items-center gap-1.5 font-medium text-slate-800">
                                            <component :is="typeIcon" class="size-3.5 text-violet-600" />
                                            {{ typeLabel }}
                                        </dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-slate-500">Status</dt>
                                        <dd class="font-medium capitalize text-slate-800">{{ document.status }}</dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-slate-500">Revision</dt>
                                        <dd class="font-medium text-slate-800">#{{ document.revision_number }}</dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-slate-500">Format</dt>
                                        <dd class="font-medium text-slate-800">{{ document.format_version }}</dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt class="text-slate-500">Updated</dt>
                                        <dd class="text-right font-medium text-slate-800">
                                            {{ formatDateTime(document.updated_at) }}
                                        </dd>
                                    </div>
                                    <div v-if="document.published_at" class="flex justify-between gap-3">
                                        <dt class="text-slate-500">Published</dt>
                                        <dd class="text-right font-medium text-slate-800">
                                            {{ formatDateTime(document.published_at) }}
                                        </dd>
                                    </div>
                                    <div v-if="document.updated_by?.name || document.created_by?.name" class="flex justify-between gap-3">
                                        <dt class="text-slate-500">By</dt>
                                        <dd class="flex items-center gap-1.5 font-medium text-slate-800">
                                            <span
                                                class="flex size-5 items-center justify-center rounded-full bg-violet-100 text-[9px] font-bold text-violet-700"
                                            >
                                                {{ (document.updated_by?.name || document.created_by?.name || 'A').slice(0, 1) }}
                                            </span>
                                            {{ document.updated_by?.name || document.created_by?.name }}
                                        </dd>
                                    </div>
                                </dl>

                                <div class="mt-4 space-y-1.5 border-t border-[#eeeaf4] pt-4">
                                    <p class="text-xs font-semibold text-slate-700">Document ID</p>
                                    <button
                                        type="button"
                                        class="flex w-full items-center justify-between gap-2 rounded-[10px] border border-[#ebe7f4] bg-[#f8f7fb] px-3 py-2 text-left font-mono text-[11px] text-slate-700 hover:bg-violet-50"
                                        @click="copyId"
                                    >
                                        <span class="truncate">{{ document.id }}</span>
                                        <span class="shrink-0 text-[10px] font-sans font-semibold uppercase tracking-wide text-violet-700">
                                            Copy
                                        </span>
                                    </button>
                                </div>
                            </section>

                            <section class="rounded-[14px] border border-[#e2dfed]/75 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.025)]">
                                <div class="rounded-[10px] bg-[#f3eaff] p-3.5">
                                    <div class="mb-2 flex items-center gap-2">
                                        <Pencil class="size-5 text-violet-700" />
                                        <h2 class="text-[15px] font-extrabold text-[#151527]">Visual editor</h2>
                                    </div>
                                    <p class="text-[13px] leading-[1.5] text-[#25243b]">
                                        Use the visual editor for drag-and-drop layout, widgets, and responsive design. Keep this
                                        page for metadata and revisions.
                                    </p>
                                    <Button
                                        v-if="canViewBuilder"
                                        as-child
                                        class="mt-3 h-9 w-full rounded-lg bg-violet-600 text-white hover:bg-violet-700"
                                    >
                                        <Link :href="adminUrl(`/builder/${documentId}/edit`)">Open editor</Link>
                                    </Button>
                                </div>
                            </section>
                        </aside>
                    </div>
                </template>

                <p
                    v-else-if="error"
                    class="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
                >
                    {{ error }}
                </p>
            </main>
        </div>

        <ConfirmDialog
            v-model:open="confirmOpen"
            :title="confirmTitle"
            :description="confirmDescription"
            :confirm-label="confirmLabel"
            :variant="confirmKind === 'delete' ? 'destructive' : 'default'"
            :loading="acting"
            @confirm="runConfirmedAction"
            @cancel="pendingRestoreId = null"
        />
    </AppLayout>
</template>

<style scoped>
.builder-show-page {
    background: #f8f7fb;
}
</style>
