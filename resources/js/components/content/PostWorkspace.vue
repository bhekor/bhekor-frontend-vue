<script setup lang="ts">
/**
 * Create / Edit workspace rendered inside AppLayout (dashboard header + sidebar).
 *
 * The Gutenberg-style PostEditor is embedded at the top of the page and owns everything it
 * already manages (title, slug, body, excerpt, terms, media, author, publish/schedule).
 * This workspace owns the tools the editor lacks, shown in cards below it:
 *   - SEO & sharing and custom fields (persisted with a seo/fields-only PATCH — never `body`)
 *   - Revision history (edit only)
 *   - Editorial workflow (review / unpublish / archive / delete)
 *
 * True fullscreen (`?editor=1`) is opt-in on Create and Edit.
 */
import ContentRevisionsPanel from '@/components/content/ContentRevisionsPanel.vue';
import ContentSeoPanel from '@/components/content/ContentSeoPanel.vue';
import ContentStatusLabel from '@/components/content/ContentStatusLabel.vue';
import CustomFieldsForm from '@/components/content/CustomFieldsForm.vue';
import PostEditor from '@/components/content/PostEditor.vue';
import WorkspaceSection from '@/components/content/WorkspaceSection.vue';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import {
    archiveContent,
    deleteContent,
    getContent,
    getContentType,
    rejectContentReview,
    restoreArchivedContent,
    submitContentForReview,
    unpublishContent,
    updateContent,
} from '@/lib/content-api';
import { formatDateTime } from '@/lib/datetime';
import { slugify } from '@/lib/slug';
import { notifyApiError, toast } from '@/shared/notifications';
import type { SharedData } from '@/types';
import type { ContentItem, ContentStatus, ContentType, ContentTypeFeatures, FieldDefinition } from '@/types/content';
import { emptySeoMetadata, normalizeSeoMetadata, type SeoMetadata } from '@/types/seo';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import { CalendarDays, ChevronDown, ExternalLink, FileText, Globe2, History, Layers, Search, SlidersHorizontal } from 'lucide-vue-next';
import { computed, nextTick, onMounted, ref, watch } from 'vue';

const props = defineProps<{
    mode: 'create' | 'edit';
    initialType?: string | null;
    contentId?: string;
}>();

const isEdit = computed(() => props.mode === 'edit');
const page = usePage<SharedData>();

const {
    canViewContent,
    canCreateContent,
    canUpdateContent,
    canDeleteContent,
    canSubmitContentForReview,
    canReviewContent,
    canUnpublishContent,
    canArchiveContent,
} = useCmsPermissions();

const canAccess = computed(() => (isEdit.value ? canViewContent.value : canCreateContent.value));
const canEditSections = computed(() => (isEdit.value ? canUpdateContent.value : canCreateContent.value));

const editorRef = ref<InstanceType<typeof PostEditor> | null>(null);
/** Bumped to force the embedded editor to reload from the server (e.g. after a revision restore). */
const editorKey = ref(0);

const content = ref<ContentItem | null>(null);
const contentType = ref<ContentType | null>(null);
const definitions = ref<FieldDefinition[]>([]);
const loading = ref(isEdit.value);
const loadError = ref<string | null>(null);
const forbidden = ref(false);

/** Mirrors of editor-owned values, used only for SEO previews and permalink hints. */
const meta = ref({ title: '', slug: '', excerpt: '', type: props.initialType || '' });
const editorDirty = ref(false);
const updatedAt = ref<string | null>(null);
const status = ref<ContentStatus>('draft');

/** Workspace-owned state. */
const seo = ref<SeoMetadata>(emptySeoMetadata());
const fields = ref<Record<string, unknown>>({});
const sectionsDirty = ref(false);
useUnsavedChanges(sectionsDirty);

const savingSections = ref(false);
const workflowBusy = ref(false);
const note = ref('');
const flash = ref<string | null>(null);
const error = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});

const typeKey = computed(() => content.value?.content_type || meta.value.type || props.initialType || 'post');
const typeSingular = computed(() => {
    const fromType = contentType.value?.singular_label?.trim() || contentType.value?.name?.trim();
    if (fromType) return fromType;
    const key = typeKey.value;
    return key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Post';
});
const typePlural = computed(
    () => contentType.value?.plural_label?.trim() || `${typeSingular.value}s`,
);
const typeSingularLower = computed(() => typeSingular.value.toLowerCase());

const defaultFeatures: ContentTypeFeatures = {
    title: true,
    body: true,
    excerpt: true,
    featured_image: true,
    author: true,
    revisions: true,
    custom_fields: true,
    taxonomies: true,
};
const features = computed<ContentTypeFeatures>(() => ({
    ...defaultFeatures,
    ...(contentType.value?.features ?? contentType.value?.settings?.features ?? {}),
}));

const showCustomFields = computed(() => features.value.custom_fields && definitions.value.length > 0);
const showRevisions = computed(() => isEdit.value && features.value.revisions && !!content.value);

const siteUrl = computed(() => page.props.cms?.site_url ?? '/');
const siteHost = computed(() => {
    try {
        return new URL(siteUrl.value).host || 'yourwebsite.com';
    } catch {
        return 'yourwebsite.com';
    }
});
const pageTitle = computed(() => (isEdit.value ? `Edit ${typeSingular.value}` : `Create ${typeSingular.value}`));
const pageSubtitle = computed(() =>
    isEdit.value
        ? `Write in the editor, then refine SEO, fields, and publishing tools below.`
        : `Write your draft in the editor, then set SEO and sharing details below.`,
);
/** Fullscreen is available on both Create and Edit. */
const showFullscreen = computed(() => true);

const statusLabel = computed(() => {
    const current = isEdit.value ? status.value : 'draft';
    const labels: Record<string, string> = {
        draft: 'Draft',
        pending_review: 'Pending review',
        published: 'Published',
        scheduled: 'Scheduled',
        archived: 'Archived',
    };
    return labels[current] ?? current;
});
const publishTimingLabel = computed(() => {
    if (isEdit.value && content.value?.scheduled_publish_at) {
        return formatDateTime(content.value.scheduled_publish_at);
    }
    if (isEdit.value && status.value === 'published') {
        return 'Published';
    }
    return 'Immediately';
});

const permalinkPath = computed(() => {
    const type = typeKey.value;
    const segment = type === 'page' ? 'pages' : type === 'post' ? 'posts' : type;
    const slug = slugify(meta.value.slug) || (!isEdit.value ? slugify(meta.value.title) : '') || `${typeKey.value || 'item'}-slug`;
    return `/${segment}/${slug}`;
});

const authorName = computed(() =>
    isEdit.value ? (content.value?.author?.name ?? null) : (page.props.auth?.user?.name ?? 'Administrator'),
);

const createExtras = computed(() => ({ seo: seo.value, fields: fields.value }));

function applyDefaults(defs: FieldDefinition[]) {
    const next: Record<string, unknown> = {};
    for (const field of defs) {
        if (field.default_value !== null && field.default_value !== undefined) next[field.key] = field.default_value;
        else if (field.data_type === 'boolean') next[field.key] = false;
        else if (field.data_type === 'json') next[field.key] = {};
        else next[field.key] = '';
    }
    fields.value = next;
}

async function loadTypeDetails(key: string, options: { applyFieldDefaults?: boolean } = {}) {
    if (!key) {
        contentType.value = null;
        definitions.value = [];
        return;
    }
    try {
        const type = await getContentType(key);
        contentType.value = type;
        definitions.value = type.fields ?? [];
    } catch {
        contentType.value = null;
        definitions.value = [];
    }
    if (options.applyFieldDefaults) applyDefaults(definitions.value);
}

/** Adopt a server item's concurrency token and status; optionally also refresh section state. */
function adoptItem(item: ContentItem, options: { sections?: boolean } = {}) {
    content.value = item;
    updatedAt.value = item.updated_at;
    status.value = item.status;
    if (options.sections) {
        seo.value = normalizeSeoMetadata(item.seo);
        fields.value = { ...(item.fields ?? {}) };
        sectionsDirty.value = false;
    }
}

async function load() {
    if (!isEdit.value || !props.contentId) return;
    if (!canAccess.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    loadError.value = null;
    try {
        const item = await getContent(props.contentId);
        adoptItem(item, { sections: true });
        await loadTypeDetails(item.content_type);
        if (!definitions.value.length) definitions.value = item.field_definitions ?? [];
        // Fill any definition that has no stored value so inputs are controlled.
        for (const def of definitions.value) {
            if (!(def.key in fields.value)) {
                fields.value = { ...fields.value, [def.key]: def.data_type === 'boolean' ? false : def.data_type === 'json' ? {} : (def.default_value ?? '') };
            }
        }
        await nextTick();
        sectionsDirty.value = false;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
        else loadError.value = err instanceof ApiClientError ? err.message : `Unable to load ${typeSingularLower.value} tools.`;
    } finally {
        loading.value = false;
    }
}

// Create: the editor resolves the content type; mirror it to load custom field definitions.
watch(
    () => meta.value.type,
    (key, previous) => {
        if (isEdit.value || !key || key === previous) return;
        void loadTypeDetails(key, { applyFieldDefaults: true });
    },
);

function onEditorMeta(value: { title: string; slug: string; excerpt: string; type: string }) {
    meta.value = value;
}

function onEditorSaved(item: ContentItem) {
    if (!isEdit.value) return;
    // The editor does not send seo, so unsaved SEO edits here stay intact; just refresh the token + status.
    content.value = content.value ? { ...content.value, updated_at: item.updated_at, status: item.status, published_at: item.published_at, scheduled_publish_at: item.scheduled_publish_at } : item;
    updatedAt.value = item.updated_at;
    status.value = item.status;
    error.value = null;
}

function onEditorCreated() {
    // SEO + fields travelled with the create request; don't prompt about them on the redirect.
    sectionsDirty.value = false;
}

function markSectionsDirty() {
    sectionsDirty.value = true;
    flash.value = null;
    error.value = null;
}

function describeError(err: unknown, fallback: string): string {
    if (err instanceof ApiClientError) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        return err.status === 409 ? 'Version conflict — reload the page before saving again.' : err.message;
    }
    return fallback;
}

/** PATCH only seo + custom fields. `body` (and every editor-owned field) is deliberately omitted. */
async function saveSections(): Promise<boolean> {
    if (!isEdit.value || !content.value || !canUpdateContent.value) return false;
    savingSections.value = true;
    error.value = null;
    flash.value = null;
    fieldErrors.value = {};
    try {
        const updated = await updateContent(content.value.id, {
            seo: seo.value,
            ...(showCustomFields.value ? { fields: fields.value } : {}),
            expected_updated_at: updatedAt.value,
        });
        adoptItem(updated);
        sectionsDirty.value = false;
        editorRef.value?.syncServerItem(updated);
        flash.value = 'SEO & fields saved.';
        toast.success('SEO & fields saved.');
        return true;
    } catch (err) {
        error.value = describeError(err, 'Unable to save SEO & fields.');
        notifyApiError(err, { fallback: 'Unable to save SEO & fields.', dedupeKey: 'content-sections' });
        return false;
    } finally {
        savingSections.value = false;
    }
}

async function runWorkflow(
    allowed: boolean,
    action: (id: string) => Promise<ContentItem>,
    successMessage: string,
    failureMessage: string,
    options: { requireSaved?: boolean } = {},
) {
    if (!allowed || !content.value) return;
    if (options.requireSaved) {
        if (editorDirty.value) {
            error.value = 'Save your changes in the editor first.';
            toast.warning('Save your changes in the editor first.');
            return;
        }
        if (sectionsDirty.value && !(await saveSections())) return;
    }
    workflowBusy.value = true;
    error.value = null;
    flash.value = null;
    fieldErrors.value = {};
    try {
        const updated = await action(content.value.id);
        adoptItem(updated);
        editorRef.value?.syncServerItem(updated);
        flash.value = successMessage;
        toast.success(successMessage);
    } catch (err) {
        error.value = describeError(err, failureMessage);
        notifyApiError(err, { fallback: failureMessage, dedupeKey: 'content-workflow' });
    } finally {
        workflowBusy.value = false;
    }
}

const noteOrUndefined = () => note.value.trim() || undefined;

const showSubmitReview = computed(() => canSubmitContentForReview.value && status.value === 'draft');
const showRejectReview = computed(() => canReviewContent.value && status.value === 'pending_review');
const showUnpublish = computed(() => canUnpublishContent.value && (status.value === 'published' || status.value === 'scheduled'));
const showArchive = computed(() => canArchiveContent.value && status.value !== 'archived');
const showRestoreArchived = computed(() => canArchiveContent.value && status.value === 'archived');
const hasWorkflowActions = computed(
    () => showSubmitReview.value || showRejectReview.value || showUnpublish.value || showArchive.value || showRestoreArchived.value || canDeleteContent.value,
);

const onSubmitForReview = () =>
    runWorkflow(canSubmitContentForReview.value, (id) => submitContentForReview(id, noteOrUndefined()), 'Submitted for review.', 'Submit for review failed.', {
        requireSaved: true,
    });

const onRejectReview = () =>
    runWorkflow(canReviewContent.value, (id) => rejectContentReview(id, noteOrUndefined()), 'Review rejected; content returned to draft.', 'Reject review failed.');

async function onUnpublish() {
    if (!window.confirm('Unpublish this content and return it to draft?')) return;
    await runWorkflow(canUnpublishContent.value, (id) => unpublishContent(id), 'Content unpublished.', 'Unpublish failed.');
}

async function onArchive() {
    if (!window.confirm('Archive this content? It will no longer be publicly available.')) return;
    await runWorkflow(canArchiveContent.value, (id) => archiveContent(id), 'Content archived.', 'Archive failed.');
}

const onRestoreArchived = () =>
    runWorkflow(canArchiveContent.value, (id) => restoreArchivedContent(id), 'Archived content restored to draft.', 'Restore failed.');

async function onDelete() {
    if (!canDeleteContent.value || !content.value) return;
    if (!window.confirm(`Delete “${content.value.title}”? This soft-deletes the content.`)) return;
    workflowBusy.value = true;
    try {
        await deleteContent(content.value.id);
        const title = content.value.title;
        sectionsDirty.value = false;
        editorDirty.value = false;
        toast.success(`“${title}” moved to trash.`);
        workflowBusy.value = false;
        router.visit(adminUrl(`/content?type=${encodeURIComponent(content.value.content_type)}`));
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Delete failed.';
        notifyApiError(err, { fallback: 'Delete failed.', dedupeKey: 'content-delete' });
        workflowBusy.value = false;
    }
}

function onRestored(item: ContentItem) {
    adoptItem(item, { sections: true });
    // Title/body changed server-side: remount the embedded editor so it reloads the restored revision.
    editorDirty.value = false;
    editorKey.value += 1;
    flash.value = 'Revision restored. A new revision was created.';
    toast.success('Revision restored. A new revision was created.');
}

/** Opt-in true fullscreen. Unsaved-change prompts come from the editor/workspace guards. */
function openFullscreen() {
    if (isEdit.value && props.contentId) {
        router.visit(adminUrl(`/content/${props.contentId}/edit?editor=1`));
        return;
    }
    const type = encodeURIComponent(typeKey.value || props.initialType || 'post');
    router.visit(adminUrl(`/content/create?type=${type}&editor=1`));
}

onMounted(() => {
    if (isEdit.value) {
        void load();
        return;
    }
    // Create: the editor emits its resolved type; load definitions for the initial one right away.
    const key = meta.value.type || props.initialType || '';
    if (key) void loadTypeDetails(key, { applyFieldDefaults: true });
});
</script>

<template>
    <Head :title="pageTitle" />

    <AppLayout>
        <div class="post-workspace-page min-h-full text-[#171626]">
            <main class="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700">
                            <FileText class="size-[22px]" />
                        </span>
                        <div>
                            <h1 class="text-[22px] font-bold leading-tight tracking-[-0.03em]">{{ pageTitle }}</h1>
                            <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-[#55536a]">
                                <span>{{ pageSubtitle }}</span>
                                <template v-if="isEdit">
                                    <span aria-hidden="true">·</span>
                                    <ContentStatusLabel :status="status" />
                                    <template v-if="content">
                                        <span aria-hidden="true">·</span>
                                        <span>Updated {{ formatDateTime(content.updated_at) }}</span>
                                    </template>
                                </template>
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                        <Button
                            as-child
                            variant="outline"
                            class="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-5"
                        >
                            <Link :href="adminUrl(`/content?type=${encodeURIComponent(typeKey)}`)">Back to {{ typePlural }}</Link>
                        </Button>
                    </div>
                </section>

                <p v-if="forbidden && isEdit" class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
                    You do not have permission to view this content.
                </p>

                <PostEditor
                    v-if="canAccess && !forbidden"
                    :key="editorKey"
                    ref="editorRef"
                    :mode="mode"
                    variant="embedded"
                    :initial-type="initialType"
                    :content-id="contentId"
                    :create-extras="isEdit ? undefined : createExtras"
                    @meta="onEditorMeta"
                    @saved="onEditorSaved"
                    @created="onEditorCreated"
                    @dirty-change="editorDirty = $event"
                />

                <template v-if="canAccess && !forbidden">
                    <div v-if="error || flash" class="space-y-2">
                        <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{{ error }}</p>
                        <p v-if="flash" class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{{ flash }}</p>
                    </div>
                    <p v-if="loadError" class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">{{ loadError }}</p>

                    <div v-if="loading" class="space-y-5">
                        <div class="h-96 animate-pulse rounded-[13px] border border-[#e5e2ed] bg-white" />
                    </div>

                    <div v-else class="space-y-5">
                        <WorkspaceSection
                            title="SEO & Sharing"
                            description="Control how this content appears in search results and when shared on social networks."
                            :icon="Search"
                        >
                            <div class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
                                <fieldset :disabled="!canEditSections || savingSections" class="min-w-0">
                                    <ContentSeoPanel
                                        v-model="seo"
                                        bare
                                        :content-title="meta.title"
                                        :content-excerpt="meta.excerpt"
                                        :site-host="siteHost"
                                        :permalink-path="permalinkPath"
                                        :disabled="!canEditSections || savingSections"
                                        :errors="fieldErrors"
                                        @update:model-value="markSectionsDirty"
                                    />
                                </fieldset>

                                <aside class="overflow-hidden rounded-[14px] bg-[#faf9fd] xl:sticky xl:top-[78px]">
                                    <header class="flex items-center gap-2.5 px-5 pb-1 pt-5">
                                        <span class="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                                            <Layers class="size-4" />
                                        </span>
                                        <h3 class="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">Publishing</h3>
                                    </header>

                                    <div class="space-y-4 px-5 py-5">
                                        <div class="grid gap-2">
                                            <Label class="text-[13px] font-semibold text-[#3A3550]">Status</Label>
                                            <div
                                                class="flex h-[42px] w-full items-center gap-2 rounded-[10px] border border-[#ebe7f2] bg-white px-3.5 text-sm font-medium text-[#1B1730]"
                                                aria-label="Status"
                                            >
                                                <FileText class="size-4 shrink-0 text-[#655F76]" />
                                                <span class="min-w-0 flex-1 truncate">{{ statusLabel }}</span>
                                                <ChevronDown class="size-4 shrink-0 text-[#655F76]" aria-hidden="true" />
                                            </div>
                                        </div>

                                        <div class="grid gap-2">
                                            <Label class="text-[13px] font-semibold text-[#3A3550]">Visibility</Label>
                                            <div
                                                class="flex h-[42px] w-full items-center gap-2 rounded-[10px] border border-[#ebe7f2] bg-white px-3.5 text-sm font-medium text-[#1B1730]"
                                                aria-label="Visibility"
                                            >
                                                <Globe2 class="size-4 shrink-0 text-[#655F76]" />
                                                <span class="min-w-0 flex-1 truncate">Public</span>
                                                <ChevronDown class="size-4 shrink-0 text-[#655F76]" aria-hidden="true" />
                                            </div>
                                        </div>

                                        <div class="grid gap-2">
                                            <Label class="text-[13px] font-semibold text-[#3A3550]">Publish</Label>
                                            <div
                                                class="flex h-[42px] w-full items-center gap-2 rounded-[10px] border border-[#ebe7f2] bg-white px-3.5 text-sm font-medium text-[#1B1730]"
                                                aria-label="Publish timing"
                                            >
                                                <CalendarDays class="size-4 shrink-0 text-[#655F76]" />
                                                <span class="min-w-0 flex-1 truncate">{{ publishTimingLabel }}</span>
                                                <ChevronDown class="size-4 shrink-0 text-[#655F76]" aria-hidden="true" />
                                            </div>
                                        </div>

                                        <p v-if="authorName" class="text-[12px] text-[#655F76]">
                                            Author: <span class="font-semibold text-[#3A3550]">{{ authorName }}</span>
                                        </p>

                                        <Button
                                            v-if="showFullscreen"
                                            type="button"
                                            class="h-11 w-full rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[14px] font-semibold text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                                            @click="openFullscreen"
                                        >
                                            Open in Content Editor
                                            <ExternalLink class="size-4" />
                                        </Button>

                                        <div v-if="isEdit && hasWorkflowActions" class="space-y-3 pt-1">
                                            <div v-if="showSubmitReview || showRejectReview" class="grid gap-2">
                                                <Label for="workflow-note">Editorial note (optional)</Label>
                                                <Textarea id="workflow-note" v-model="note" :rows="2" :disabled="workflowBusy" placeholder="Reason or note for reviewers" />
                                            </div>
                                            <div class="flex flex-col gap-2">
                                                <Button v-if="showSubmitReview" type="button" class="h-10 w-full rounded-[10px]" :disabled="workflowBusy" @click="onSubmitForReview">
                                                    Submit for review
                                                </Button>
                                                <Button v-if="showRejectReview" type="button" variant="outline" class="h-10 w-full rounded-[10px] border-[#d9d5e7] bg-white" :disabled="workflowBusy" @click="onRejectReview">
                                                    Reject review
                                                </Button>
                                                <Button v-if="showUnpublish" type="button" variant="outline" class="h-10 w-full rounded-[10px] border-[#d9d5e7] bg-white" :disabled="workflowBusy" @click="onUnpublish">
                                                    Unpublish
                                                </Button>
                                                <Button v-if="showArchive" type="button" variant="outline" class="h-10 w-full rounded-[10px] border-[#d9d5e7] bg-white" :disabled="workflowBusy" @click="onArchive">
                                                    Archive
                                                </Button>
                                                <Button v-if="showRestoreArchived" type="button" class="h-10 w-full rounded-[10px]" :disabled="workflowBusy" @click="onRestoreArchived">
                                                    Restore to draft
                                                </Button>
                                                <Button v-if="canDeleteContent" type="button" variant="destructive" class="h-10 w-full rounded-[10px]" :disabled="workflowBusy" @click="onDelete">
                                                    Delete
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </aside>
                            </div>

                            <template #footer>
                                <p class="text-[12px] text-[#6F6A80]">
                                    <template v-if="!isEdit">Saved with the {{ typeSingularLower }} when you save a draft or publish.</template>
                                    <template v-else-if="sectionsDirty">Unsaved SEO{{ showCustomFields ? ' & field' : '' }} changes.</template>
                                    <template v-else>All SEO changes saved.</template>
                                </p>
                                <Button
                                    v-if="isEdit"
                                    type="button"
                                    class="h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                                    :disabled="!sectionsDirty || savingSections || !canEditSections"
                                    @click="saveSections"
                                >
                                    {{ savingSections ? 'Saving…' : 'Save SEO' + (showCustomFields ? ' & fields' : '') }}
                                </Button>
                            </template>
                        </WorkspaceSection>

                        <WorkspaceSection
                            v-if="showCustomFields"
                            title="Custom fields"
                            description="Extra fields configured for this content type."
                            :icon="SlidersHorizontal"
                        >
                            <fieldset :disabled="!canEditSections || savingSections" class="min-w-0">
                                <CustomFieldsForm
                                    v-model="fields"
                                    bare
                                    :definitions="definitions"
                                    :errors="fieldErrors"
                                    :disabled="!canEditSections || savingSections"
                                    @update:model-value="markSectionsDirty"
                                />
                            </fieldset>
                            <template #footer>
                                <p class="text-[12px] text-[#6F6A80]">
                                    <template v-if="!isEdit">Saved with the {{ typeSingularLower }} when you save a draft or publish.</template>
                                    <template v-else-if="sectionsDirty">Unsaved changes.</template>
                                    <template v-else>All field changes saved.</template>
                                </p>
                                <Button
                                    v-if="isEdit"
                                    type="button"
                                    class="h-10 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-white shadow-none hover:from-[#9548f4] hover:to-[#7429e7]"
                                    :disabled="!sectionsDirty || savingSections || !canEditSections"
                                    @click="saveSections"
                                >
                                    {{ savingSections ? 'Saving…' : 'Save SEO & fields' }}
                                </Button>
                            </template>
                        </WorkspaceSection>

                        <WorkspaceSection
                            v-if="showRevisions && content"
                            title="Revision history"
                            description="Restoring a revision creates a new revision. Earlier history is kept."
                            :icon="History"
                        >
                            <ContentRevisionsPanel :content-id="content.id" :can-restore="canUpdateContent" bare @restored="onRestored" />
                        </WorkspaceSection>
                    </div>
                </template>
            </main>
        </div>
    </AppLayout>
</template>
