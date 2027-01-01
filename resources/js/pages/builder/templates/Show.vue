<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { listContents, listContentTypes } from '@/lib/content-api';
import { formatDateTime } from '@/lib/datetime';
import { listTaxonomies, listTerms } from '@/lib/taxonomy-api';
import { getThemeTemplate, replaceTemplateAssignments, resolveThemeTemplates, updateThemeTemplate } from '@/lib/theme-builder-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import type { ContentItem, ContentType } from '@/types/content';
import type { TaxonomyItem, TermItem } from '@/types/taxonomy';
import {
    CONDITION_OPTIONS,
    TEMPLATE_KINDS,
    type AssignmentConditionType,
    type TemplateAssignmentInput,
    type TemplateKind,
    type TemplateResolveResult,
    type ThemeTemplate,
} from '@/types/theme-builder';
import { Link } from '@inertiajs/vue3';
import { Eye, PencilLine, Plus, Save, ScanSearch, Trash2 } from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';
import TemplateWorkspace from './TemplateWorkspace.vue';

const SPECIFICITY: Record<string, number> = {
    'content.item': 100,
    'taxonomy.term': 90,
    'context.homepage': 85,
    'context.404': 80,
    'context.search': 80,
    'context.author': 80,
    'content.type': 70,
    'content.posts': 65,
    'content.pages': 65,
    'taxonomy.category': 60,
    'taxonomy.taxonomy': 55,
    'single.all': 40,
    'archive.all': 40,
    'header.all': 40,
    'footer.all': 40,
    'site.global': 10,
};

const props = defineProps<{
    templateId: string;
}>();

const { canViewTemplates, canUpdateTemplates, canManageTemplateAssignments } = useCmsPermissions();

const template = ref<ThemeTemplate | null>(null);
const loading = ref(true);
const forbidden = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const savingMeta = ref(false);
const savingAssignments = ref(false);

const title = ref('');
const description = ref('');

const draft = ref<TemplateAssignmentInput[]>([]);
const newType = ref<AssignmentConditionType>('site.global');
const newContentTypeId = ref('');
const newContentId = ref('');
const newTaxonomyId = ref('');
const newTermId = ref('');
const newEnabled = ref(true);

const contentTypes = ref<ContentType[]>([]);
const contents = ref<ContentItem[]>([]);
const taxonomies = ref<TaxonomyItem[]>([]);
const terms = ref<TermItem[]>([]);
const resolveContext = ref('homepage');
const resolveResult = ref<TemplateResolveResult | null>(null);
const resolving = ref(false);

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Theme templates', href: adminUrl('/builder/templates') },
    { title: template.value?.title ?? 'Template', href: adminUrl(`/builder/templates/${props.templateId}`) },
]);

const kind = computed(() => (template.value?.template_kind ?? '') as TemplateKind);

const kindLabel = computed(() => TEMPLATE_KINDS.find((item) => item.value === kind.value)?.label ?? (kind.value || 'Template'));
const slots = ['header', 'main', 'footer'] as const;
watch(resolveContext, () => {
    resolveResult.value = null;
});

const availableConditions = computed(() => CONDITION_OPTIONS.filter((option) => option.kinds.includes(kind.value)));

const pageTypes = TEMPLATE_KINDS.filter((item) => !['header', 'footer'].includes(item.value));
const contentTypeOptions = computed(() => contentTypes.value.map((item) => ({ value: item.id, label: item.name })));
const contentOptions = computed(() => contents.value.map((item) => ({ value: item.id, label: item.title })));
const taxonomyOptions = computed(() => taxonomies.value.map((item) => ({ value: item.id, label: item.name })));
const termOptions = computed(() => terms.value.map((item) => ({ value: item.id, label: item.name })));

const selectedConditionMeta = computed(() => CONDITION_OPTIONS.find((item) => item.value === newType.value));

watch(
    availableConditions,
    (options) => {
        if (options.length && !options.some((item) => item.value === newType.value)) {
            newType.value = options[0].value;
        }
    },
    { immediate: true },
);

async function loadLookups() {
    try {
        if (canViewTemplates.value) {
            contentTypes.value = await listContentTypes();
            taxonomies.value = (await listTaxonomies({ per_page: 100 })).items;
        }
    } catch {
        // Lookups are optional for viewing; assignment editor needs them.
    }
}

async function loadContents() {
    if (!newContentTypeId.value) {
        contents.value = [];
        return;
    }
    try {
        const selected = contentTypes.value.find((item) => item.id === newContentTypeId.value);
        contents.value = (
            await listContents({
                content_type: selected?.key,
                per_page: 50,
            })
        ).items;
    } catch {
        contents.value = [];
    }
}

async function loadTerms() {
    if (!newTaxonomyId.value) {
        terms.value = [];
        return;
    }
    try {
        const taxonomy = taxonomies.value.find((item) => item.id === newTaxonomyId.value);
        if (!taxonomy) {
            terms.value = [];
            return;
        }
        terms.value = (await listTerms(taxonomy.key, { per_page: 100 })).items;
    } catch {
        terms.value = [];
    }
}

watch(newContentTypeId, () => {
    newContentId.value = '';
    void loadContents();
});

watch(newTaxonomyId, () => {
    newTermId.value = '';
    void loadTerms();
});

async function load() {
    if (!canViewTemplates.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const item = await getThemeTemplate(props.templateId);
        template.value = item;
        title.value = item.title;
        description.value = item.description ?? '';
        draft.value = (item.assignments ?? []).map((assignment) => ({
            condition_type: assignment.condition_type,
            condition_data: { ...assignment.condition_data },
            is_enabled: assignment.is_enabled,
        }));
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else if (err instanceof ApiClientError && err.status === 404) {
            error.value = 'Template not found.';
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load template.';
        }
    } finally {
        loading.value = false;
    }
}

async function saveMeta() {
    if (!canUpdateTemplates.value || !template.value || savingMeta.value || !title.value.trim()) {
        return;
    }
    savingMeta.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;
    try {
        template.value = await updateThemeTemplate(props.templateId, {
            title: title.value,
            description: description.value || null,
        });
        flash.value = 'Template details saved.';
        toast.success('Template details saved.');
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Save failed.';
        }
        notifyApiError(err, { fallback: 'Save failed.', dedupeKey: 'template-meta-save' });
    } finally {
        savingMeta.value = false;
    }
}

function addAssignment() {
    const fields = selectedConditionMeta.value?.fields ?? [];
    const condition_data: Record<string, unknown> = {};
    if (fields.includes('content_type_id')) {
        if (!newContentTypeId.value) {
            error.value = 'Select a content type.';
            return;
        }
        condition_data.content_type_id = newContentTypeId.value;
    }
    if (fields.includes('content_id')) {
        if (!newContentId.value) {
            error.value = 'Select a content item.';
            return;
        }
        condition_data.content_id = newContentId.value;
    }
    if (fields.includes('taxonomy_id')) {
        if (!newTaxonomyId.value) {
            error.value = 'Select a taxonomy.';
            return;
        }
        condition_data.taxonomy_id = newTaxonomyId.value;
    }
    if (fields.includes('term_id')) {
        if (!newTermId.value) {
            error.value = 'Select a term.';
            return;
        }
        condition_data.term_id = newTermId.value;
    }

    draft.value.push({
        condition_type: newType.value,
        condition_data,
        is_enabled: newEnabled.value,
    });
    error.value = null;
}

function removeDraft(index: number) {
    draft.value.splice(index, 1);
}

function conditionLabel(type: string): string {
    return CONDITION_OPTIONS.find((item) => item.value === type)?.label ?? type;
}

function specificityFor(type: string): number {
    return SPECIFICITY[type] ?? 0;
}

function summarize(assignment: TemplateAssignmentInput): string {
    const data = assignment.condition_data ?? {};
    const parts = Object.entries(data).map(([key, value]) => {
        if (key === 'content_type_id') return contentTypes.value.find((item) => item.id === value)?.name ?? String(value);
        if (key === 'content_id') return contents.value.find((item) => item.id === value)?.title ?? String(value);
        if (key === 'taxonomy_id') return taxonomies.value.find((item) => item.id === value)?.name ?? String(value);
        if (key === 'term_id') return terms.value.find((item) => item.id === value)?.name ?? String(value);
        return String(value);
    });
    const scope = parts.length ? ' · ' + parts.join(' / ') : '';
    return `Priority ${specificityFor(String(assignment.condition_type))}${scope}`;
}

async function runResolveProbe() {
    resolving.value = true;
    error.value = null;
    try {
        resolveResult.value = await resolveThemeTemplates({ context_type: resolveContext.value });
    } catch (err) {
        resolveResult.value = null;
        error.value = err instanceof ApiClientError ? err.message : 'Unable to resolve templates for this context.';
    } finally {
        resolving.value = false;
    }
}

async function saveAssignments() {
    if (!canManageTemplateAssignments.value) {
        return;
    }
    savingAssignments.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;
    try {
        const assignments = await replaceTemplateAssignments(props.templateId, draft.value);
        draft.value = assignments.map((assignment) => ({
            condition_type: assignment.condition_type,
            condition_data: { ...assignment.condition_data },
            is_enabled: assignment.is_enabled,
        }));
        if (template.value) {
            template.value.assignments = assignments;
            template.value.assignment_count = assignments.length;
            template.value.assignment_status = assignments.length
                ? assignments.some((item) => item.is_enabled)
                    ? 'assigned'
                    : 'disabled'
                : 'unassigned';
            resolveResult.value = null;
        }
        flash.value = 'Assignments saved.';
        toast.success('Template assignments saved.');
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
            if (err.code === 'ASSIGNMENT_CONFLICT') {
                error.value = 'Assignment conflict: ' + err.message;
            }
        } else {
            error.value = 'Unable to save assignments.';
        }
        notifyApiError(err, { fallback: 'Unable to save assignments.', dedupeKey: 'template-assignments' });
    } finally {
        savingAssignments.value = false;
    }
}

onMounted(async () => {
    await load();
    await loadLookups();
});
</script>

<template>
    <TemplateWorkspace
        :title="template?.title ?? 'Theme Template'"
        subtitle="Manage template details and choose where this layout appears."
        :breadcrumbs="breadcrumbs"
    >
        <template v-if="template" #actions>
            <Button variant="outline" class="h-[42px] rounded-[10px] border-[#ded9ec] bg-white" as-child>
                <a :href="adminUrl('/builder/' + templateId + '/preview')" target="_blank" rel="noopener"><Eye class="size-4" />Preview</a>
            </Button>
            <Button class="h-[42px] px-4" as-child>
                <Link :href="adminUrl('/builder/' + templateId + '/edit')"><PencilLine class="size-4" />Visual editor</Link>
            </Button>
        </template>
        <template #feedback>
            <p v-if="forbidden" role="alert" class="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                You do not have permission to view this template.
            </p>
            <p v-else-if="error" role="alert" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{{ error }}</p>
            <p v-else-if="flash" role="status" class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                {{ flash }}
            </p>
        </template>
        <div v-if="loading" class="space-y-5" aria-label="Loading template">
            <Skeleton class="h-72 rounded-[14px]" /><Skeleton class="h-56 rounded-[14px]" />
        </div>
        <template v-else-if="template && !forbidden">
            <Card class="template-card">
                <CardHeader class="flex-row items-center justify-between gap-2 p-0 pb-3">
                    <CardTitle class="text-[19px] font-bold leading-6">Template details</CardTitle>
                    <Badge>{{ kindLabel }}</Badge>
                </CardHeader>
                <form @submit.prevent="saveMeta">
                    <CardContent class="space-y-3 p-0">
                        <div class="space-y-1.5">
                            <Label for="tpl-title">Title</Label>
                            <Input id="tpl-title" v-model="title" :disabled="!canUpdateTemplates" maxlength="255" required />
                            <InputError :message="fieldErrors.title" />
                        </div>
                        <div class="space-y-1.5">
                            <Label for="tpl-description">Description <span class="font-normal text-slate-500">(optional)</span></Label>
                            <Textarea
                                id="tpl-description"
                                v-model="description"
                                :disabled="!canUpdateTemplates"
                                :rows="3"
                                placeholder="Describe when to use this template"
                            />
                            <InputError :message="fieldErrors.description" />
                        </div>
                    </CardContent>
                    <CardFooter v-if="canUpdateTemplates" class="justify-end p-0 pt-4">
                        <Button type="submit" class="h-[42px] px-4" :disabled="savingMeta || !title.trim()"
                            ><Save class="size-4" />{{ savingMeta ? 'Saving…' : 'Save details' }}</Button
                        >
                    </CardFooter>
                </form>
            </Card>

            <Card class="template-card">
                <CardHeader class="p-0 pb-3">
                    <div class="flex items-center gap-2">
                        <CardTitle class="text-[19px] font-bold leading-6">Assignments</CardTitle>
                        <Badge>{{ draft.length }}</Badge>
                    </div>
                    <CardDescription class="text-[13px] leading-5 text-slate-600"
                        >More specific conditions take priority. Matching conditions with equal priority conflict.</CardDescription
                    >
                </CardHeader>
                <CardContent class="space-y-3 p-0">
                    <p v-if="!draft.length" class="text-sm text-slate-500">No assignments yet.</p>
                    <ul v-else class="divide-y divide-[#eeeaf4] rounded-xl border border-[#e5e2ed]">
                        <li
                            v-for="(assignment, index) in draft"
                            :key="assignment.condition_type + '-' + index"
                            class="flex flex-wrap items-center justify-between gap-3 px-3 py-2"
                        >
                            <div class="min-w-0 break-words">
                                <p class="text-sm font-semibold">{{ conditionLabel(assignment.condition_type) }}</p>
                                <p class="mt-1 text-xs text-[#55536a]">{{ summarize(assignment) }}</p>
                            </div>
                            <div class="flex items-center gap-4">
                                <div class="flex items-center gap-2">
                                    <Checkbox
                                        :id="'assignment-enabled-' + index"
                                        v-model:checked="assignment.is_enabled"
                                        :disabled="!canManageTemplateAssignments || savingAssignments"
                                    />
                                    <Label :for="'assignment-enabled-' + index">Enabled</Label>
                                </div>
                                <Button
                                    v-if="canManageTemplateAssignments"
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    class="text-slate-500 hover:bg-red-50 hover:text-red-700"
                                    :disabled="savingAssignments"
                                    :aria-label="'Remove ' + conditionLabel(assignment.condition_type)"
                                    @click="removeDraft(index)"
                                    ><Trash2 class="size-4"
                                /></Button>
                            </div>
                        </li>
                    </ul>
                    <div v-if="canManageTemplateAssignments" class="space-y-3">
                        <div class="grid gap-3">
                            <div class="grid min-w-0 gap-1.5">
                                <Label for="cond-type">Condition</Label>
                                <Select id="cond-type" v-model="newType" :options="availableConditions" />
                            </div>

                            <div v-if="selectedConditionMeta?.fields?.includes('content_type_id')" class="grid min-w-0 gap-1.5">
                                <Label for="assignment-type">Content type</Label>
                                <Select
                                    id="assignment-type"
                                    v-model="newContentTypeId"
                                    :options="contentTypeOptions"
                                    placeholder="Select content type"
                                />
                            </div>

                            <div v-if="selectedConditionMeta?.fields?.includes('content_id')" class="grid min-w-0 gap-1.5">
                                <Label for="assignment-content">Content item</Label>
                                <div class="grid gap-2 md:grid-cols-2">
                                    <Select
                                        v-model="newContentTypeId"
                                        :options="contentTypeOptions"
                                        aria-label="Filter by content type"
                                        placeholder="Filter by type"
                                    />
                                    <Select
                                        id="assignment-content"
                                        v-model="newContentId"
                                        :options="contentOptions"
                                        placeholder="Select content"
                                        :disabled="!newContentTypeId"
                                    />
                                </div>
                            </div>

                            <div v-if="selectedConditionMeta?.fields?.includes('taxonomy_id')" class="grid min-w-0 gap-1.5">
                                <Label for="assignment-taxonomy">Taxonomy</Label>
                                <Select id="assignment-taxonomy" v-model="newTaxonomyId" :options="taxonomyOptions" placeholder="Select taxonomy" />
                            </div>

                            <div v-if="selectedConditionMeta?.fields?.includes('term_id')" class="grid min-w-0 gap-1.5">
                                <Label for="assignment-term">Term</Label>
                                <div class="grid gap-2 md:grid-cols-2">
                                    <Select
                                        v-model="newTaxonomyId"
                                        :options="taxonomyOptions"
                                        aria-label="Filter by taxonomy"
                                        placeholder="Filter by taxonomy"
                                    />
                                    <Select
                                        id="assignment-term"
                                        v-model="newTermId"
                                        :options="termOptions"
                                        placeholder="Select term"
                                        :disabled="!newTaxonomyId"
                                    />
                                </div>
                            </div>
                        </div>
                        <InputError :message="fieldErrors.assignments || fieldErrors['assignments.0']" />
                    </div>
                </CardContent>
                <CardFooter v-if="canManageTemplateAssignments" class="flex-wrap justify-between gap-3 p-0 pt-4">
                    <div class="flex items-center gap-2">
                        <Checkbox id="new-enabled" v-model:checked="newEnabled" :disabled="savingAssignments" />
                        <Label for="new-enabled">Enabled</Label>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            class="h-[42px] rounded-[10px]"
                            :disabled="savingAssignments || !availableConditions.length"
                            @click="addAssignment"
                        >
                            <Plus class="size-4" />Add assignment
                        </Button>
                        <Button type="button" class="h-[42px] px-4" :disabled="savingAssignments" @click="saveAssignments"
                            ><Save class="size-4" />{{ savingAssignments ? 'Saving…' : 'Save assignments' }}</Button
                        >
                    </div>
                </CardFooter>
            </Card>
        </template>

        <template v-if="template && !forbidden" #sidebar>
            <Card class="template-card">
                <CardHeader class="flex-row items-center justify-between gap-2 p-0 pb-2">
                    <CardTitle class="text-[19px] font-bold leading-6">Template overview</CardTitle>
                    <StatusBadge :status="template.status" />
                </CardHeader>
                <CardContent class="p-0">
                    <dl class="divide-y divide-[#eeeaf4] text-[13px]">
                        <div
                            v-for="row in [
                                ['Created', formatDateTime(template.created_at)],
                                ['Revision', '#' + template.revision_number],
                                ['Assignments', template.assignment_status ?? 'Unassigned'],
                                ['Package override', template.is_customized ? 'Customized' : 'Not customized'],
                                ['Last updated', formatDateTime(template.updated_at)],
                            ]"
                            :key="row[0]"
                            class="flex justify-between gap-3 py-3 last:pb-0"
                        >
                            <dt class="shrink-0 text-[#55536a]">{{ row[0] }}</dt>
                            <dd class="min-w-0 break-words text-right font-semibold first-letter:uppercase">{{ row[1] }}</dd>
                        </div>
                    </dl>
                </CardContent>
            </Card>
            <Card class="template-card">
                <CardHeader class="p-0 pb-3">
                    <CardTitle class="text-[19px] font-bold leading-6">Check assignments</CardTitle>
                    <CardDescription class="text-[13px] leading-5 text-slate-600"
                        >See which published templates apply to a page type. Save changes before checking.</CardDescription
                    >
                </CardHeader>
                <CardContent class="space-y-3 p-0">
                    <div class="grid min-w-0 gap-1.5">
                        <Label for="resolve-context">Page type</Label>
                        <Select id="resolve-context" v-model="resolveContext" :options="pageTypes" :disabled="resolving" />
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        class="h-10 w-full rounded-[10px] border-violet-300 text-violet-700 hover:bg-violet-50"
                        :disabled="resolving"
                        @click="runResolveProbe"
                        ><ScanSearch class="size-4" />{{ resolving ? 'Checking…' : 'Check matches' }}</Button
                    >
                    <dl v-if="resolveResult" aria-live="polite" class="space-y-3 rounded-xl bg-[#f8f7fb] p-4 text-[13px]">
                        <div v-for="slot in slots" :key="slot" class="flex justify-between gap-3">
                            <dt class="capitalize text-[#55536a]">{{ slot }}</dt>
                            <dd class="min-w-0 break-words text-right font-semibold">{{ resolveResult[slot]?.title ?? 'No match' }}</dd>
                        </div>
                    </dl>
                </CardContent>
            </Card>
        </template>
    </TemplateWorkspace>
</template>
