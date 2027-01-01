<script setup lang="ts">
import SchemaDrivenSettings from '@/components/builder/editor/settings/SchemaDrivenSettings.vue';
import ContentMediaSection from '@/components/content/ContentMediaSection.vue';
import ContentPublishSidebar from '@/components/content/ContentPublishSidebar.vue';
import ContentSeoPanel from '@/components/content/ContentSeoPanel.vue';
import ContentTaxonomySection from '@/components/content/ContentTaxonomySection.vue';
import CustomFieldsForm from '@/components/content/CustomFieldsForm.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useBlockEditor } from '@/composables/useBlockEditor';
import { widgetUiMeta } from '@/lib/builder-widgets-ui';
import { adminUrl } from '@/lib/admin-url';
import type { ContentItem, ContentTypeFeatures, EditorCompatibilityReport, FieldDefinition } from '@/types/content';
import type { SeoMetadata } from '@/types/seo';
import type { ContentMediaAssociation } from '@/types/media';
import type { ContentTermAssociation } from '@/types/taxonomy';
import type { BuilderElement } from '@/types/builder-document';
import { Link } from '@inertiajs/vue3';
import { ListTree, Redo2, Search, Undo2 } from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';

const props = defineProps<{
    content: ContentItem;
    title: string;
    slug: string;
    excerpt: string;
    seo: SeoMetadata;
    fields: Record<string, unknown>;
    media: ContentMediaAssociation[];
    terms: ContentTermAssociation[];
    features: ContentTypeFeatures;
    definitions: FieldDefinition[];
    fieldErrors: Record<string, string>;
    saving: boolean;
    canUpdate: boolean;
    canSubmitForReview: boolean;
    canReview: boolean;
    canPublish: boolean;
    canSchedule: boolean;
    canUnpublish: boolean;
    canArchive: boolean;
    canDelete: boolean;
    canViewBuilder: boolean;
    visualAvailable: boolean;
    compatibility?: EditorCompatibilityReport | null;
}>();

const emit = defineEmits<{
    'update:title': [value: string];
    'update:slug': [value: string];
    'update:excerpt': [value: string];
    'update:seo': [value: SeoMetadata];
    'update:fields': [value: Record<string, unknown>];
    'update:media': [value: ContentMediaAssociation[]];
    'update:terms': [value: ContentTermAssociation[]];
    documentChange: [document: Record<string, unknown>];
    save: [];
    preview: [];
    publish: [];
    schedule: [iso: string];
    submitForReview: [note?: string];
    rejectReview: [note?: string];
    unpublish: [];
    archive: [];
    restoreArchived: [];
    delete: [];
    openVisual: [];
}>();

const editor = useBlockEditor();
const search = ref('');
const inserterTab = ref<'blocks' | 'patterns' | 'media'>('blocks');
const ready = ref(false);
const readOnly = computed(() => !props.canUpdate || props.compatibility?.block.compatible === false);

const filteredWidgets = computed(() => {
    const q = search.value.trim().toLowerCase();
    if (!q) {
        return editor.widgets.value;
    }
    return editor.widgets.value.filter((widget) => {
        const label = (widget.block_label || widget.name).toLowerCase();
        return label.includes(q) || widget.type.includes(q) || (widget.description ?? '').toLowerCase().includes(q);
    });
});

const slashMatches = computed(() => {
    const q = editor.slashQuery.value.trim().toLowerCase();
    return editor.widgets.value.filter((widget) => {
        const label = (widget.block_label || widget.name).toLowerCase();
        return q === '' || label.includes(q) || widget.type.includes(q);
    });
});

onMounted(async () => {
    await editor.loadWidgets();
    editor.loadFromContent(props.content);
    ready.value = true;
});

watch(
    () => props.content.updated_at,
    () => editor.loadFromContent(props.content),
);

watch(
    () => editor.document.value,
    (doc) => {
        if (ready.value && doc) {
            emit('documentChange', doc as unknown as Record<string, unknown>);
        }
    },
    { deep: true },
);

function labelFor(type: string): string {
    const widget = editor.widgets.value.find((item) => item.type === type);
    return widget?.block_label || widget?.name || type;
}

function settingText(element: BuilderElement): string {
    const text = element.settings?.text ?? element.settings?.label ?? element.settings?.title;
    return typeof text === 'string' ? text : '';
}

function onSlash(event: KeyboardEvent) {
    if (readOnly.value) {
        return;
    }
    if (event.key === '/') {
        editor.slashOpen.value = true;
        editor.slashQuery.value = '';
    } else if (event.key === 'Escape') {
        editor.slashOpen.value = false;
    } else if (event.key === 'z' && (event.ctrlKey || event.metaKey) && event.shiftKey) {
        event.preventDefault();
        editor.redo();
    } else if (event.key === 'z' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        editor.undo();
    }
}

const selectedWidget = computed(() => {
    const type = editor.selectedElement.value?.type;
    return editor.widgets.value.find((widget) => widget.type === type) ?? null;
});
</script>

<template>
    <div class="grid min-h-[70vh] gap-4 xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        <aside class="flex flex-col rounded-[12px] border border-[#e2dfeb] bg-white">
            <div class="border-b border-[#e2dfeb] p-3">
                <div class="relative">
                    <Search class="pointer-events-none absolute left-2 top-2.5 size-4 text-slate-400" />
                    <Input v-model="search" class="pl-8" placeholder="Search blocks" aria-label="Search blocks" />
                </div>
                <div class="mt-2 flex gap-1 text-xs">
                    <button
                        v-for="tab in ['blocks', 'patterns', 'media'] as const"
                        :key="tab"
                        type="button"
                        class="rounded-md px-2 py-1 capitalize"
                        :class="inserterTab === tab ? 'bg-violet-100 text-violet-800' : 'text-slate-600 hover:bg-slate-50'"
                        @click="inserterTab = tab"
                    >
                        {{ tab }}
                    </button>
                </div>
            </div>
            <div class="min-h-0 flex-1 overflow-y-auto p-3 text-sm">
                <template v-if="inserterTab === 'blocks'">
                    <section v-if="editor.frequent.value.length" class="mb-4">
                        <h3 class="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Most used</h3>
                        <button
                            v-for="widget in editor.frequent.value"
                            :key="widget.type + '-freq'"
                            type="button"
                            class="mb-1 block w-full rounded-md px-2 py-1.5 text-left hover:bg-violet-50"
                            :disabled="readOnly"
                            @click="editor.insertBlock(widget.type)"
                        >
                            {{ widget.block_label || widget.name }}
                        </button>
                    </section>
                    <section v-for="[category, items] in editor.categorized.value" :key="category" class="mb-4">
                        <h3 class="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{{ category }}</h3>
                        <button
                            v-for="widget in items.filter((item) => filteredWidgets.some((match) => match.type === item.type))"
                            :key="widget.type"
                            type="button"
                            class="mb-1 block w-full rounded-md px-2 py-1.5 text-left hover:bg-violet-50"
                            :disabled="readOnly"
                            :title="widget.description ?? widgetUiMeta(widget.type).hint"
                            @click="editor.insertBlock(widget.type)"
                        >
                            {{ widget.block_label || widget.name }}
                        </button>
                    </section>
                </template>
                <template v-else-if="inserterTab === 'patterns'">
                    <p class="text-xs text-slate-500">Patterns reuse the existing component library. They are not a separate content system.</p>
                    <ul class="mt-2 space-y-1">
                        <li v-for="name in editor.patternNames.value" :key="name" class="rounded-md bg-slate-50 px-2 py-1 text-xs">{{ name }}</li>
                        <li v-if="!editor.patternNames.value.length" class="text-xs text-slate-500">No reusable components yet.</li>
                    </ul>
                </template>
                <template v-else>
                    <ContentMediaSection
                        :model-value="media"
                        :disabled="!canUpdate || saving"
                        @update:model-value="emit('update:media', $event)"
                    />
                </template>
            </div>
        </aside>

        <section class="flex flex-col rounded-[12px] border border-[#e2dfeb] bg-white" @keydown="onSlash">
            <div class="flex items-center justify-between gap-2 border-b border-[#e2dfeb] px-4 py-2">
                <div class="flex gap-1">
                    <Button type="button" size="sm" variant="ghost" :disabled="!editor.canUndo.value" aria-label="Undo" @click="editor.undo()">
                        <Undo2 class="size-4" />
                    </Button>
                    <Button type="button" size="sm" variant="ghost" :disabled="!editor.canRedo.value" aria-label="Redo" @click="editor.redo()">
                        <Redo2 class="size-4" />
                    </Button>
                    <Button type="button" size="sm" variant="ghost" aria-label="Document list view" @click="editor.listView.value = !editor.listView.value">
                        <ListTree class="size-4" />
                    </Button>
                </div>
                <div class="flex gap-2">
                    <Button type="button" size="sm" variant="outline" @click="emit('preview')">Preview</Button>
                    <Button
                        v-if="visualAvailable && canViewBuilder && content.builder_document_id"
                        type="button"
                        size="sm"
                        variant="outline"
                        @click="emit('openVisual')"
                    >
                        Visual Page Builder
                    </Button>
                </div>
            </div>

            <div v-if="compatibility && !compatibility.block.compatible" class="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
                This document contains widgets the Block Editor cannot round-trip. Saving from here is blocked so nothing is dropped.
                <span v-if="visualAvailable"> Open the Visual Page Builder to continue editing.</span>
            </div>

            <div class="min-h-0 flex-1 space-y-4 overflow-y-auto p-6">
                <div v-if="features.title">
                    <Input
                        class="border-0 px-0 text-2xl font-bold shadow-none focus-visible:ring-0"
                        :model-value="title"
                        placeholder="Add title"
                        aria-label="Title"
                        :disabled="!canUpdate || saving"
                        @update:model-value="emit('update:title', String($event))"
                    />
                    <InputError :message="fieldErrors.title" />
                </div>

                <div v-if="editor.listView.value && editor.document.value" class="rounded-lg border border-[#eee] p-3 text-sm">
                    <button
                        v-for="row in editor.flatten(editor.document.value.root)"
                        :key="row.element.id"
                        type="button"
                        class="block w-full rounded px-2 py-1 text-left"
                        :class="editor.selectedId.value === row.element.id ? 'bg-violet-100' : 'hover:bg-slate-50'"
                        :style="{ paddingLeft: `${row.depth * 12 + 8}px` }"
                        @click="editor.selectedId.value = row.element.id"
                    >
                        {{ labelFor(row.element.type) }}
                    </button>
                </div>

                <div v-else-if="editor.document.value" class="space-y-2">
                    <article
                        v-for="child in editor.document.value.root.children ?? []"
                        :key="child.id"
                        class="rounded-lg border p-3"
                        :class="editor.selectedId.value === child.id ? 'border-violet-500 bg-violet-50/40' : 'border-[#eee]'"
                        @click="editor.selectedId.value = child.id"
                    >
                        <p class="mb-1 text-[11px] font-semibold uppercase tracking-wide text-violet-700">{{ labelFor(child.type) }}</p>
                        <Textarea
                            v-if="child.type === 'core.text' || child.type === 'core.heading' || child.type === 'core.quote'"
                            :model-value="settingText(child)"
                            :disabled="readOnly || saving"
                            :rows="child.type === 'core.text' ? 3 : 2"
                            @update:model-value="
                                editor.selectedId.value = child.id;
                                editor.updateSelectedSettings({ text: String($event) });
                            "
                        />
                        <p v-else class="text-sm text-slate-600">{{ settingText(child) || child.type }}</p>
                        <div v-if="child.children?.length" class="mt-2 space-y-1 border-l border-violet-100 pl-3">
                            <p v-for="nested in child.children" :key="nested.id" class="text-xs text-slate-500">
                                {{ labelFor(nested.type) }}
                            </p>
                        </div>
                    </article>
                    <p v-if="!(editor.document.value.root.children ?? []).length" class="text-sm text-slate-500">
                        Type <kbd class="rounded bg-slate-100 px-1">/</kbd> or insert a block from the left panel.
                    </p>
                </div>

                <div v-if="editor.slashOpen.value" class="rounded-lg border border-violet-200 bg-white p-2 shadow-sm">
                    <Input v-model="editor.slashQuery.value" placeholder="Insert block…" aria-label="Slash command" />
                    <button
                        v-for="widget in slashMatches"
                        :key="widget.type"
                        type="button"
                        class="mt-1 block w-full rounded px-2 py-1 text-left text-sm hover:bg-violet-50"
                        @click="editor.insertBlock(widget.type)"
                    >
                        {{ widget.block_label || widget.name }}
                    </button>
                </div>
            </div>
        </section>

        <aside class="space-y-4">
            <div class="rounded-[12px] border border-[#e2dfeb] bg-white p-4">
                <h2 class="mb-3 text-sm font-semibold">
                    {{ selectedWidget ? 'Block settings' : 'Post settings' }}
                </h2>
                <SchemaDrivenSettings
                    v-if="selectedWidget && editor.selectedElement.value && editor.selectedId.value !== editor.document.value?.root.id"
                    :schema="selectedWidget.settings_schema"
                    :settings="editor.selectedElement.value.settings ?? {}"
                    :disabled="readOnly || saving"
                    @update-settings="editor.updateSelectedSettings($event)"
                />
                <div v-else class="space-y-3 text-sm">
                    <div>
                        <Label for="block-slug">Permalink</Label>
                        <Input id="block-slug" :model-value="slug" :disabled="!canUpdate || saving" @update:model-value="emit('update:slug', String($event))" />
                    </div>
                    <div v-if="features.excerpt">
                        <Label for="block-excerpt">Excerpt</Label>
                        <Textarea id="block-excerpt" :model-value="excerpt" :rows="3" :disabled="!canUpdate || saving" @update:model-value="emit('update:excerpt', String($event))" />
                    </div>
                    <p class="text-xs text-slate-500">Author: {{ content.author?.name || '—' }}</p>
                </div>
            </div>

            <ContentPublishSidebar
                :status="content.status"
                :author-name="content.author?.name"
                :updated-at="content.updated_at"
                :published-at="content.published_at"
                :scheduled-publish-at="content.scheduled_publish_at"
                :saving="saving"
                :can-update="canUpdate"
                :can-submit-for-review="canSubmitForReview"
                :can-review="canReview"
                :can-publish="canPublish"
                :can-schedule="canSchedule"
                :can-unpublish="canUnpublish"
                :can-archive="canArchive"
                :can-delete="canDelete"
                :errors="fieldErrors"
                @save="emit('save')"
                @submit-for-review="emit('submitForReview', $event)"
                @reject-review="emit('rejectReview', $event)"
                @publish="emit('publish')"
                @schedule="emit('schedule', $event)"
                @unpublish="emit('unpublish')"
                @archive="emit('archive')"
                @restore-archived="emit('restoreArchived')"
                @delete="emit('delete')"
            />

            <CustomFieldsForm
                v-if="features.custom_fields && definitions.length"
                :model-value="fields"
                :definitions="definitions"
                :errors="fieldErrors"
                :disabled="!canUpdate || saving"
                @update:model-value="emit('update:fields', $event)"
            />
            <ContentTaxonomySection
                v-if="features.taxonomies"
                :model-value="terms"
                :content-type="content.content_type"
                :disabled="!canUpdate || saving"
                @update:model-value="emit('update:terms', $event)"
            />
            <ContentSeoPanel
                :model-value="seo"
                :content-title="title"
                :content-excerpt="excerpt"
                :permalink-path="`/${content.content_type === 'page' ? 'pages' : content.content_type === 'post' ? 'posts' : content.content_type}/${slug}`"
                :disabled="!canUpdate || saving"
                :errors="fieldErrors"
                @update:model-value="emit('update:seo', $event)"
            />
            <Button v-if="visualAvailable && canViewBuilder && content.builder_document_id" as-child variant="outline" class="w-full">
                <Link :href="adminUrl(`/builder/${content.builder_document_id}/edit`)">Open document in Visual Page Builder</Link>
            </Button>
        </aside>
    </div>
</template>
