<script setup lang="ts">
import BlockInlineToolbar from '@/components/content/BlockInlineToolbar.vue';
import BlockSettingsPanel from '@/components/content/BlockSettingsPanel.vue';
import ContentTaxonomySection from '@/components/content/ContentTaxonomySection.vue';
import CreatePostSkeleton from '@/components/content/CreatePostSkeleton.vue';
import InputError from '@/components/InputError.vue';
import MediaPicker from '@/components/media/MediaPicker.vue';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import EditorLayout from '@/layouts/EditorLayout.vue';
import { createElementId } from '@/lib/builder-document';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import {
    createContent,
    getContent,
    getContentType,
    listContentTypes,
    previewContent,
    publishContent,
    submitContentForReview,
    scheduleContent,
    updateContent,
} from '@/lib/content-api';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/datetime';
import { mediaFileUrl } from '@/lib/media-api';
import { slugify, slugifyInput } from '@/lib/slug';
import { listUsers } from '@/lib/users-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { SharedData } from '@/types';
import type { ContentAuthor, ContentItem, ContentStatus, ContentType, FieldDefinition } from '@/types/content';
import type { DirectoryUser } from '@/types/identity';
import type { ContentMediaAssociation } from '@/types/media';
import type { SeoMetadata } from '@/types/seo';
import type { ContentTermAssociation } from '@/types/taxonomy';
import { emptyRichTextDocument, ensureRichTextDocument, type RichTextBlock, type RichTextBlockType, type RichTextDocument } from '@/types/richtext';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import {
    Calendar,
    ChevronDown,
    Copy,
    GripVertical,
    Code2,
    Columns2,
    FileText,
    Heading,
    Image as ImageIcon,
    Link2,
    List,
    ListOrdered,
    ListTree,
    Maximize2,
    MoreHorizontal,
    Plus,
    Quote,
    Redo2,
    Search,
    SquareCode,
    Trash2,
    Type,
    Undo2,
    X,
} from 'lucide-vue-next';
import { onClickOutside } from '@vueuse/core';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

const props = withDefaults(
    defineProps<{
        mode: 'create' | 'edit';
        initialType?: string | null;
        contentId?: string;
        /**
         * `fullscreen` renders inside EditorLayout (`h-svh`, no dashboard chrome).
         * `embedded` renders as a bounded panel inside an AppLayout page (see PostWorkspace).
         */
        variant?: 'fullscreen' | 'embedded';
        /** Parent-owned payload merged into the create request only (e.g. SEO, custom fields). */
        createExtras?: { seo?: SeoMetadata | null; fields?: Record<string, unknown> };
    }>(),
    { variant: 'fullscreen', initialType: null, contentId: undefined, createExtras: undefined },
);
const emit = defineEmits<{
    /** Title / slug / excerpt / type changed (parent uses these for SEO previews). */
    meta: [value: { title: string; slug: string; excerpt: string; type: string }];
    /** Server accepted a save/publish/schedule; carries the fresh item. */
    saved: [item: ContentItem];
    /** Create succeeded just before navigating to the edit screen. */
    created: [item: ContentItem];
    'dirty-change': [dirty: boolean];
}>();
const embedded = computed(() => props.variant === 'embedded');
const isEdit = computed(() => props.mode === 'edit');
const modKeyLabel = typeof navigator !== 'undefined' && navigator.platform.includes('Mac') ? '⌘' : 'Ctrl';
const page = usePage<SharedData>();
const writing=page.props.cms?.writing??{};
import {listTerms} from '@/lib/taxonomy-api';
const termChoices=ref<ContentTermAssociation[]>([]);
const suggestions=computed(()=>{
 if(!writing.suggest)return [];
 const text=[title.value,...body.value.blocks.map(blockText)].join(' ').toLowerCase();
 return termChoices.value.filter(term=>term.name && text.includes(term.name.toLowerCase()) && !form.value.terms.some(t=>t.id===term.id)).slice(0,5);
});
onMounted(async()=>{
 if(!writing.suggest)return;
 for(const taxonomy of ['category','tag']){
 try{const {items}=await listTerms(taxonomy,{per_page:100,sort:'name'});
 termChoices.value.push(...items.map(item=>({id:item.id,name:item.name,slug:item.slug,parent_id:item.parent_id??null,taxonomy})));
 }catch{toast.warning('Could not load '+taxonomy+' suggestions.');}
 }
});
const { canViewBuilder, canCreateContent, canViewContent, canUpdateContent, canPublishContent, canScheduleContent, canViewUsers } = useCmsPermissions();

/** Whether the current user may open this editor at all. */
const canAccess = computed(() => (isEdit.value ? canViewContent.value : canCreateContent.value));
/** Whether the current user may persist changes from this editor. */
const canPersist = computed(() => (isEdit.value ? canUpdateContent.value : canCreateContent.value));
const accessDeniedMessage = computed(() =>
    isEdit.value ? 'You do not have permission to view this content.' : 'You do not have permission to create content.',
);

function initialsFor(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

const currentUserId = computed(() => page.props.auth?.user?.public_id ?? '');
const currentUserName = computed(() => page.props.auth?.user?.name ?? 'Administrator');
const authors = ref<DirectoryUser[]>([]);
const authorsLoading = ref(false);
const selectedAuthorId = ref('');
const selectedAuthor = computed(() => authors.value.find((user) => user.id === selectedAuthorId.value) ?? null);
const selectedAuthorName = computed(() => selectedAuthor.value?.name ?? currentUserName.value);
const selectedAuthorInitials = computed(() => initialsFor(selectedAuthorName.value));
const authorOptions = computed<SelectOption[]>(() => {
    const nameCounts = authors.value.reduce<Record<string, number>>((counts, user) => {
        counts[user.name] = (counts[user.name] ?? 0) + 1;
        return counts;
    }, {});

    return authors.value.map((user) => ({
        label: (nameCounts[user.name] ?? 0) > 1 && user.email ? `${user.name} (${user.email})` : user.name,
        value: user.id,
    }));
});

const types = ref<ContentType[]>([]);
const selectedType = ref(props.initialType || '');
const definitions = ref<FieldDefinition[]>([]);
const loadingTypes = ref(true);
const loadFailed = ref<'not_found' | 'error' | null>(null);
const editingContentId = ref(props.contentId ?? '');
const contentUpdatedAt = ref<string | null>(null);
const contentStatus = ref<ContentStatus>('draft');
const saving = ref(false);
const error = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const slugManual = ref(false);
const leftTab = ref<'blocks' | 'patterns' | 'media'>('blocks');
const inspectorTab = ref<'post' | 'block'>('post');
// Embedded panels share the page width with the admin sidebar; start with the inserter closed on narrower screens.
const leftOpen = ref(!writing.focus && (props.variant !== 'embedded' || (typeof window !== 'undefined' && window.innerWidth >= 1600)));
const rightOpen = ref(!writing.focus);
const activeBlock = ref(0);
const focusedBlock = ref<number | null>(null);
const draggingFrom = ref<number | null>(null);
const dropBefore = ref<number | null>(null);
const pageRevision = ref<number>();
const builderId = ref<string | null>();
const visualAvailable = ref(false);
const protectedWidgets = ref<string[]>([]);

function syncPage(item: ContentItem) {
    if (item.content_type !== 'page') return;
    pageRevision.value = item.page_revision ?? pageRevision.value;
    builderId.value = item.builder_document_id ?? builderId.value;
    visualAvailable.value = item.editor_compatibility?.visual.available ?? visualAvailable.value;
    protectedWidgets.value = item.protected_widgets ?? protectedWidgets.value;
}

async function openBuilder() {
    if (!isEdit.value) return persistThen('draft', true);
    if (dirty.value || !builderId.value) await persistThen('draft');
    if (!dirty.value && !error.value && builderId.value) router.visit(adminUrl('/builder/' + builderId.value + '/edit'));
}
const searchBlocks = ref('');
const title = ref('');
const publishWhen = ref('now');
const publishMenuOpen = ref(false);
const publishMenuRoot = ref<HTMLElement | null>(null);
onClickOutside(publishMenuRoot, () => {
    publishMenuOpen.value = false;
});
const scheduleAt = ref('');
const sticky = ref(false);
const comments = ref(true);
const editingStarted = ref(false);
const pickerOpen = ref(false);
const imagePickerOpen = ref(false);
const imagePickerIndex = ref<number | null>(null);
const blockPickerOpen = ref(false);
const blockPickerSearch = ref('');
const outlineOpen = ref(false);
const listViewOpen = ref(false);
const moreOpen = ref(false);
const outlineRoot = ref<HTMLElement | null>(null);
const listViewRoot = ref<HTMLElement | null>(null);
const moreRoot = ref<HTMLElement | null>(null);
onClickOutside(outlineRoot, () => {
    outlineOpen.value = false;
});
onClickOutside(listViewRoot, () => {
    listViewOpen.value = false;
});
onClickOutside(moreRoot, () => {
    moreOpen.value = false;
});
const HISTORY_LIMIT = 50;
const historyPast = ref<string[]>([]);
const historyFuture = ref<string[]>([]);
let applyingHistory = false;
let historyHeld = false;
let lastHistoryJson = '';
const openSections = ref({
    summary: true,
    categories: false,
    tags: false,
    featured: true,
    excerpt: false,
    discussion: false,
});
const openGroups = ref<Record<string, boolean>>({
    Text: true,
    Media: false,
    Design: false,
    Layout: false,
    Widgets: false,
    Embeds: false,
});

const body = ref<RichTextDocument>(emptyRichTextDocument());
const classic=ref(!isEdit.value && writing.editor==='Classic Editor');
const classicText=computed({
 get:()=>body.value.blocks.map(blockText).join('\n\n'),
 set:(text:string)=>{
    body.value.blocks=[withClientId({type:'paragraph',text})];
    markDirty();
 }
});
const formatPicker=ref(false);
const formatCategory=computed(()=>writing.format==='Video'?'video':writing.format==='Audio'?'audio':'image');
const formatMedia=computed(()=>form.value.media.filter(item=>item.role==='post_format'));
function applyFormatMedia(items:ContentMediaAssociation[]){
 if(items.some(item=>!item.mime_type?.startsWith(formatCategory.value+'/'))){
    toast.warning('Select '+formatCategory.value+' files only.');
    return;
 }
 const keep=form.value.media.filter(item=>item.role!=='post_format' && !items.some(incoming=>incoming.id===item.id));
 form.value.media=[...keep,...items.map(item=>({...item,role:'post_format'}))];
 formatPicker.value=false;
 markDirty();
}
const form = ref({
    slug: '',
    excerpt: '',
    fields: {} as Record<string, unknown>,
    media: [] as ContentMediaAssociation[],
    terms: [] as ContentTermAssociation[],
});
const dirty = ref(false);
useUnsavedChanges(dirty);

const featuredImage = computed(() => form.value.media.find((item) => item.role === 'featured') ?? form.value.media[0] ?? null);
const selectedBlock = computed(() => body.value.blocks[activeBlock.value] ?? null);
const permalinkTypeSegment = computed(() => {
    const type = selectedType.value || 'post';
    return type === 'page' ? 'pages' : type === 'post' ? 'posts' : type;
});
const siteOrigin = computed(() => {
    const raw = page.props.cms?.site_url || '';
    try {
        if (!raw) return 'https://your-site.com';
        const url = new URL(raw);
        return url.origin;
    } catch {
        const cleaned = raw.replace(/\/$/, '') || 'https://your-site.com';
        return cleaned.startsWith('http') ? cleaned : `https://${cleaned}`;
    }
});
const permalinkPreview = computed(() => {
    const slug = slugify(form.value.slug) || (!isEdit.value ? slugify(title.value) : '') || `${selectedType.value || props.initialType || 'item'}-slug`;
    return `${siteOrigin.value}/${permalinkTypeSegment.value}/${slug}`;
});
const publishOptions = computed<SelectOption[]>(() => {
    const options: SelectOption[] = [{ label: 'Immediately', value: 'now' }];
    if (writing.schedule!==false && canScheduleContent.value) options.push({ label: 'Schedule…', value: 'schedule' });
    return options;
});
const summaryStatus = computed(() => {
    if (!isEdit.value) return publishWhen.value === 'schedule' && scheduleAt.value ? 'scheduled' : 'draft';

    const scheduledIso = publishWhen.value === 'schedule' ? fromDateTimeLocalValue(scheduleAt.value) : null;
    const intendsSchedule = scheduledIso !== null && new Date(scheduledIso) > new Date();
    if (intendsSchedule && !['published', 'archived', 'scheduled'].includes(contentStatus.value)) return 'scheduled';

    return contentStatus.value;
});
const typeSingular = computed(() => {
    const match = types.value.find((type) => type.key === (selectedType.value || props.initialType));
    const fromType = match?.singular_label?.trim() || match?.name?.trim();
    if (fromType) return fromType;
    const key = selectedType.value || props.initialType || 'post';
    return key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Post';
});
const typeSingularLower = computed(() => typeSingular.value.toLowerCase());
const typeKeyForCopy = computed(() => selectedType.value || props.initialType || 'post');
const slugPlaceholder = computed(() => `${typeKeyForCopy.value}-slug`);
const headerTitle = computed(() => (isEdit.value ? `Edit ${typeSingular.value}` : `Create ${typeSingular.value}`));
const headerSubtitle = computed(() =>
    isEdit.value
        ? `Update and publish this ${typeSingularLower.value}.`
        : `Write, design, and publish a new ${typeSingularLower.value} on your website.`,
);
/** Three-pane grid that collapses cleanly when the inserter or settings pane is closed. */
const gridColumnsClass = computed(() => {
    if (leftOpen.value && rightOpen.value) return 'xl:grid-cols-[272px_minmax(0,1fr)_352px]';
    if (leftOpen.value) return 'xl:grid-cols-[272px_minmax(0,1fr)]';
    if (rightOpen.value) return 'xl:grid-cols-[minmax(0,1fr)_352px]';
    return 'xl:grid-cols-[minmax(0,1fr)]';
});
const defaultSave=computed(()=>isEdit.value || selectedType.value!=='post'?'draft':writing.status==='Pending review'||writing.review?'review':writing.status==='Published' && canPublishContent.value?'publish':'draft');
const saveLabel = computed(() => isEdit.value?'Save':defaultSave.value==='review'?'Submit for review':defaultSave.value==='publish'?'Publish post':'Save Draft');
/**
 * Published posts and pages are already live, so the primary action updates them.
 * Drafts still publish, and a future date still schedules.
 */
const primaryActionLabel = computed(() => {
    if (publishWhen.value === 'schedule') return 'Schedule';
    if (isEdit.value && contentStatus.value === 'published') return 'Update';
    return 'Publish';
});
/** Fullscreen back returns to the AppLayout workspace page, dropping `editor=1`. */
const backHref = computed(() =>
    isEdit.value && editingContentId.value
        ? adminUrl(`/content/${editingContentId.value}/edit`)
        : adminUrl(`/content/create?type=${encodeURIComponent(selectedType.value || props.initialType || 'post')}`),
);
/** Enter true fullscreen from the embedded editor (Create and Edit). */
const canEnterFullscreen = computed(() => embedded.value);

function openFullscreen() {
    const id = editingContentId.value || props.contentId;
    if (isEdit.value && id) {
        router.visit(adminUrl(`/content/${id}/edit?editor=1`));
        return;
    }
    const type = encodeURIComponent(selectedType.value || props.initialType || 'post');
    router.visit(adminUrl(`/content/create?type=${type}&editor=1`));
}
const imagePickerSelected = computed(() => {
    const index = imagePickerIndex.value;
    const mediaId = index == null ? '' : body.value.blocks[index]?.media_id ?? '';
    return mediaId ? [{ id: mediaId, role: 'attachment', sort_order: 0 }] : [];
});
const canvasIsEmpty = computed(
    () =>
        !editingStarted.value &&
        body.value.blocks.every(
            (block) => !block.text && !(block.items ?? []).some(Boolean) && !(block.cells ?? []).some(Boolean) && !block.media_id && block.type !== 'columns' && block.type !== 'horizontal_rule',
        ),
);
const filteredMostUsed = computed(() =>
    mostUsed.filter((item) => item.label.toLowerCase().includes(searchBlocks.value.toLowerCase())),
);
const pickerBlocks = computed(() => {
    const query = blockPickerSearch.value.toLowerCase().trim();
    const items = [...mostUsed, ...catalog.filter((item) => !mostUsed.some((used) => used.id === item.id))];
    if (!query) return items;
    return items.filter((item) => item.label.toLowerCase().includes(query));
});

type InserterItem = { id: string; type: RichTextBlockType; label: string; icon: typeof FileText; group: string };

const mostUsed: InserterItem[] = [
    { id: 'paragraph', type: 'paragraph', label: 'Paragraph', icon: Type, group: 'Text' },
    { id: 'heading', type: 'heading', label: 'Heading', icon: Heading, group: 'Text' },
    { id: 'image', type: 'image', label: 'Image', icon: ImageIcon, group: 'Media' },
    { id: 'columns', type: 'columns', label: 'Columns', icon: Columns2, group: 'Layout' },
    { id: 'list', type: 'bullet_list', label: 'List', icon: List, group: 'Text' },
    { id: 'quote', type: 'quote', label: 'Quote', icon: Quote, group: 'Text' },
];

const catalog: InserterItem[] = [
    { id: 'paragraph', type: 'paragraph', label: 'Paragraph', icon: Type, group: 'Text' },
    { id: 'heading', type: 'heading', label: 'Heading', icon: Heading, group: 'Text' },
    { id: 'list', type: 'bullet_list', label: 'List', icon: List, group: 'Text' },
    { id: 'ordered_list', type: 'ordered_list', label: 'Numbered list', icon: ListOrdered, group: 'Text' },
    { id: 'quote', type: 'quote', label: 'Quote', icon: Quote, group: 'Text' },
    { id: 'code', type: 'code', label: 'Code', icon: Code2, group: 'Text' },
    { id: 'preformatted', type: 'code', label: 'Preformatted', icon: SquareCode, group: 'Text' },
    { id: 'image', type: 'image', label: 'Image', icon: ImageIcon, group: 'Media' },
    { id: 'divider', type: 'horizontal_rule', label: 'Divider', icon: Columns2, group: 'Design' },
    { id: 'columns', type: 'columns', label: 'Columns', icon: Columns2, group: 'Layout' },
];

const groups = ['Text', 'Media', 'Design', 'Layout', 'Widgets', 'Embeds'] as const;

function visibleInGroup(group: string) {
    return catalog.filter(
        (item) => item.group === group && item.label.toLowerCase().includes(searchBlocks.value.toLowerCase()),
    );
}

function markDirty() {
    dirty.value = true;
    error.value = null;
}

function applyDefaults(fields: FieldDefinition[]) {
    const next: Record<string, unknown> = {};
    for (const field of fields) {
        if (field.default_value !== null && field.default_value !== undefined) next[field.key] = field.default_value;
        else if (field.data_type === 'boolean') next[field.key] = false;
        else if (field.data_type === 'json') next[field.key] = {};
        else next[field.key] = '';
    }
    form.value.fields = next;
}

async function loadTypeDetails(key: string, keepFieldValues = false) {
    if (!key) {
        definitions.value = [];
        return;
    }
    const type = await getContentType(key);
    definitions.value = type.fields ?? [];
    if (!keepFieldValues) applyDefaults(definitions.value);
}

watch(title, (value) => {
    // Create only: keep permalink in sync with the title until the author edits the slug.
    // Edit never auto-rewrites an existing slug — bookmarks and shared links must stay stable.
    if (!isEdit.value && !slugManual.value) {
        form.value.slug = slugify(value);
    }
    ensureHistory();
    markDirty();
});

watch(selectedType, async (key, previous) => {
    // Edit mode locks the content type; hydration must not wipe terms, media, or field values.
    if (isEdit.value) return;
    if (!key || key === previous) return;
    form.value.terms = [];
    form.value.media = [];
    await loadTypeDetails(key);
    markDirty();
});

watch(publishWhen, (value) => {
    if (value === 'schedule') {
        openSections.value = { ...openSections.value, summary: true };
        if (!scheduleAt.value) {
            const next = new Date();
            next.setHours(next.getHours() + 1, 0, 0, 0);
            scheduleAt.value = toDateTimeLocalValue(next.toISOString());
        }
    }
    markDirty();
});

function currentUserAsAuthor(): DirectoryUser {
    return {
        id: currentUserId.value || 'self',
        name: currentUserName.value,
        email: page.props.auth?.user?.email ?? '',
        is_active: true,
        email_verified_at: null,
        created_at: null,
        updated_at: null,
    };
}

function authorStub(author: ContentAuthor): DirectoryUser {
    return {
        id: author.id ?? '',
        name: author.name,
        email: '',
        is_active: true,
        email_verified_at: null,
        created_at: null,
        updated_at: null,
    };
}

/** Ensure the content's saved author appears in the picker and is selected. */
function applyAuthorSelection(author: ContentAuthor | null | undefined) {
    if (!author?.id) return;
    if (!authors.value.some((user) => user.id === author.id)) {
        authors.value = [...authors.value, authorStub(author)].sort((a, b) => a.name.localeCompare(b.name));
    }
    selectedAuthorId.value = author.id;
}

async function loadAuthors(preferred?: ContentAuthor | null) {
    const self = currentUserAsAuthor();
    authorsLoading.value = true;

    if (!canViewUsers.value) {
        authors.value = [self];
        selectedAuthorId.value = self.id;
        applyAuthorSelection(preferred);
        authorsLoading.value = false;
        return;
    }

    try {
        const collected: DirectoryUser[] = [];
        let pageNumber = 1;
        let totalPages = 1;

        do {
            const result = await listUsers({
                status: 'active',
                per_page: 100,
                page: pageNumber,
                sort: 'name',
            });
            collected.push(...result.items);
            totalPages = Math.max(1, result.meta.total_pages || 1);
            pageNumber += 1;
        } while (pageNumber <= totalPages);

        const byId = new Map<string, DirectoryUser>();
        for (const user of collected) {
            if (user.is_active === false) continue;
            byId.set(user.id, user);
        }
        if (self.id && self.id !== 'self' && !byId.has(self.id)) {
            byId.set(self.id, self);
        }

        const items = Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
        authors.value = items.length ? items : [self];
        selectedAuthorId.value = self.id !== 'self' && byId.has(self.id) ? self.id : authors.value[0]?.id ?? self.id;
    } catch {
        authors.value = [self];
        selectedAuthorId.value = self.id;
    } finally {
        applyAuthorSelection(preferred);
        authorsLoading.value = false;
    }
}

function bodyHasContent(doc: RichTextDocument): boolean {
    return doc.blocks.some(
        (block) =>
            !!block.text ||
            (block.items ?? []).some(Boolean) ||
            (block.cells ?? []).some(Boolean) ||
            !!block.media_id ||
            block.type === 'columns' ||
            block.type === 'horizontal_rule',
    );
}

function resetHistory() {
    historyPast.value = [];
    historyFuture.value = [];
    historyHeld = false;
    lastHistoryJson = historySnapshot();
}

/** Populate every editor control from a loaded content item (edit mode). */
async function hydrateFromItem(item: ContentItem) {
    syncPage(item);
    editingContentId.value = item.id;
    contentUpdatedAt.value = item.updated_at;
    contentStatus.value = item.status;
    selectedType.value = item.content_type;
    slugManual.value = true;

    await loadTypeDetails(item.content_type, true);
    const defaults: Record<string, unknown> = {};
    for (const field of definitions.value) {
        if (field.default_value !== null && field.default_value !== undefined) defaults[field.key] = field.default_value;
        else if (field.data_type === 'boolean') defaults[field.key] = false;
        else if (field.data_type === 'json') defaults[field.key] = {};
        else defaults[field.key] = '';
    }

    title.value = item.title;
    form.value = {
        slug: item.slug,
        excerpt: item.excerpt ?? '',
        fields: { ...defaults, ...(item.fields ?? {}) },
        media: item.media ?? [],
        terms: item.terms ?? [],
    };

    const doc = ensureRichTextDocument(item.body_document);
    body.value = { ...doc, blocks: doc.blocks.map((block) => withClientId(block)) };
    activeBlock.value = 0;
    editingStarted.value = bodyHasContent(body.value);

    if (item.status === 'scheduled' && item.scheduled_publish_at) {
        scheduleAt.value = toDateTimeLocalValue(item.scheduled_publish_at);
        publishWhen.value = 'schedule';
    } else {
        publishWhen.value = 'now';
        scheduleAt.value = '';
    }

    await loadAuthors(item.author);

    // Watchers above fire after this tick; wait so hydration does not count as an edit.
    await nextTick();
    dirty.value = false;
    error.value = null;
    resetHistory();
}

async function loadForEdit() {
    if (!canViewContent.value || !editingContentId.value) {
        loadingTypes.value = false;
        return;
    }
    try {
        await hydrateFromItem(await getContent(editingContentId.value));
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
            loadFailed.value = 'not_found';
        } else {
            loadFailed.value = 'error';
            error.value = err instanceof ApiClientError ? err.message : `Unable to load this ${typeSingularLower.value}.`;
        }
    } finally {
        loadingTypes.value = false;
    }
}

onMounted(async () => {
    if(!isEdit.value && !title.value){
        title.value=String(writing.title||'');
        if(writing.content)body.value.blocks=[withClientId({type:'paragraph',text:String(writing.content)})];
    }
    lastHistoryJson = historySnapshot();
    window.addEventListener('keydown', onEditorKeydown);
    if (isEdit.value) {
        await loadForEdit();
        return;
    }
    if (!canCreateContent.value) {
        loadingTypes.value = false;
        return;
    }
    try {
        types.value = (await listContentTypes()).filter((t) => t.is_enabled);
        if (!selectedType.value && types.value.length) selectedType.value = types.value[0].key;
        if (selectedType.value) await loadTypeDetails(selectedType.value);
        await loadAuthors();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to load content types.';
    } finally {
        loadingTypes.value = false;
    }
});

// Only autosave an existing draft. Publishing always requires a workflow action.
let autosaveTimer:ReturnType<typeof setTimeout>|undefined;
watch([body,title,form],()=>{
    clearTimeout(autosaveTimer);
    if(!writing.autosave || !isEdit.value)return;
    autosaveTimer=setTimeout(async()=>{
        if(!dirty.value || saving.value || contentStatus.value!=='draft' || !canUpdateContent.value || !title.value.trim())return;
        const payload=savePayload();
        saving.value=true;
        try{
            const updated=await updateContent(editingContentId.value,{...payload,expected_updated_at:contentUpdatedAt.value});
            if(JSON.stringify(savePayload())===JSON.stringify(payload)) dirty.value=false;
            applyServerItem(updated);
        }catch{toast.warning('Draft autosave failed. Changes are still in the editor.');}
        finally{saving.value=false;}
    },30000);
},{deep:true});
onUnmounted(() => {
    clearTimeout(autosaveTimer);
    window.removeEventListener('keydown', onEditorKeydown);
});

const canUndo = computed(() => historyPast.value.length > 0);
const canRedo = computed(() => historyFuture.value.length > 0);
const headingBlocks = computed(() =>
    body.value.blocks
        .map((block, index) => ({ block, index }))
        .filter((item) => item.block.type === 'heading'),
);

function historySnapshot(): string {
    return JSON.stringify({
        title: title.value,
        body: body.value,
        activeBlock: activeBlock.value,
        editingStarted: editingStarted.value,
    });
}

function ensureHistory() {
    if (applyingHistory || historyHeld) return;
    const json = historySnapshot();
    if (json === lastHistoryJson && historyPast.value.length > 0) {
        historyHeld = true;
        return;
    }
    historyPast.value.push(json);
    if (historyPast.value.length > HISTORY_LIMIT) historyPast.value.shift();
    lastHistoryJson = json;
    historyFuture.value = [];
    historyHeld = true;
}

function captureHistory() {
    historyHeld = false;
    ensureHistory();
}

function restoreHistory(json: string) {
    const parsed = JSON.parse(json) as {
        title: string;
        body: RichTextDocument;
        activeBlock: number;
        editingStarted: boolean;
    };
    applyingHistory = true;
    title.value = parsed.title;
    body.value = {
        format: 'bhekor-richtext',
        version: 1,
        blocks: (parsed.body.blocks ?? []).map((block) => withClientId(block)),
    };
    activeBlock.value = Math.min(parsed.activeBlock, Math.max(0, body.value.blocks.length - 1));
    editingStarted.value = parsed.editingStarted;
    focusedBlock.value = null;
    lastHistoryJson = historySnapshot();
    applyingHistory = false;
}

function undo() {
    if (!historyPast.value.length) return;
    historyFuture.value.push(historySnapshot());
    const prev = historyPast.value.pop();
    if (!prev) return;
    restoreHistory(prev);
    historyHeld = false;
}

function redo() {
    if (!historyFuture.value.length) return;
    historyPast.value.push(historySnapshot());
    const next = historyFuture.value.pop();
    if (!next) return;
    restoreHistory(next);
    historyHeld = false;
}

function onEditorKeydown(event: KeyboardEvent) {
    const meta = event.metaKey || event.ctrlKey;
    if (!meta) return;
    if (event.key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
        return;
    }
    if (event.key === 'y' || (event.key === 'z' && event.shiftKey)) {
        event.preventDefault();
        redo();
    }
}

function toggleInserter() {
    if (leftOpen.value && leftTab.value === 'blocks') {
        leftOpen.value = false;
        return;
    }
    leftOpen.value = true;
    leftTab.value = 'blocks';
}

function closeCanvasMenus() {
    outlineOpen.value = false;
    listViewOpen.value = false;
    moreOpen.value = false;
}

function toggleOutline() {
    const next = !outlineOpen.value;
    closeCanvasMenus();
    outlineOpen.value = next;
}

function toggleListView() {
    const next = !listViewOpen.value;
    closeCanvasMenus();
    listViewOpen.value = next;
}

function toggleMore() {
    const next = !moreOpen.value;
    closeCanvasMenus();
    moreOpen.value = next;
}

function blockName(block: RichTextBlock): string {
    if (block.type === 'heading') return `Heading ${block.level ?? 2}`;
    return catalog.find((item) => item.type === block.type)?.label ?? block.type;
}

function blockPreview(block: RichTextBlock): string {
    if (block.type === 'horizontal_rule') return 'Divider';
    if (block.type === 'image') return block.alt || (block.media_id ? 'Image' : 'No image selected');
    const text = blockText(block).replace(/\s+/g, ' ').trim();
    return text ? text.slice(0, 52) : 'Empty';
}

function blockIconFor(type: RichTextBlockType) {
    return catalog.find((item) => item.type === type)?.icon ?? Type;
}

function selectCanvasBlock(index: number) {
    closeCanvasMenus();
    focusBlockEditor(index);
}

function duplicateBlock(index: number) {
    const current = body.value.blocks[index];
    if (!current) return;
    captureHistory();
    const copy = withClientId({ ...JSON.parse(JSON.stringify(current)), element_id: undefined, clientId: undefined });
    const blocks = [...body.value.blocks];
    blocks.splice(index + 1, 0, copy);
    body.value = { ...body.value, blocks };
    activeBlock.value = index + 1;
    editingStarted.value = true;
    markDirty();
    focusBlockEditor(index + 1);
    closeCanvasMenus();
}

async function copyBlockText(index: number) {
    const current = body.value.blocks[index];
    if (!current) return;
    const text = blockText(current) || blockName(current);
    try {
        await navigator.clipboard.writeText(text);
        toast.success('Block text copied.');
    } catch {
        error.value = 'Unable to copy block text.';
        toast.error('Unable to copy block text.');
    }
    closeCanvasMenus();
}

const headingClass: Record<number, string> = {
    1: 'text-[2.25rem] font-bold leading-[1.2]',
    2: 'text-[1.875rem] font-bold leading-[1.25]',
    3: 'text-[1.5rem] font-semibold leading-[1.3]',
    4: 'text-[1.25rem] font-semibold leading-[1.35]',
    5: 'text-[1.125rem] font-semibold leading-[1.4]',
    6: 'text-[1rem] font-semibold uppercase tracking-wide leading-[1.5]',
};

function blockAlignClass(block: RichTextBlock): string {
    const align = block.align ?? (block.type === 'image' ? 'center' : 'left');
    if (align === 'center') return 'text-center';
    if (align === 'right') return 'text-right';
    return 'text-left';
}

function blockText(block: RichTextBlock): string {
    if (block.items?.length) return block.items.join('\n');
    if (block.cells?.length) return block.cells.filter(Boolean).join('\n') || block.cells[0] || '';
    return block.text ?? '';
}

function withClientId(block: RichTextBlock): RichTextBlock {
    return block.clientId ? block : { ...block, clientId: block.element_id ?? createElementId('blk') };
}

body.value = {
    ...body.value,
    blocks: body.value.blocks.map((block) => withClientId(block)),
};

function newBlock(type: RichTextBlockType, from?: RichTextBlock): RichTextBlock {
    const text = from ? blockText(from) : '';
    if (type === 'heading') return withClientId({ type, level: from?.level && from.level >= 1 && from.level <= 6 ? from.level : 2, text, align: from?.align ?? 'left' });
    if (type === 'bullet_list' || type === 'ordered_list') return withClientId({ type, items: from?.items?.length ? [...from.items] : text ? text.split('\n') : [''] });
    if (type === 'image') return withClientId({ type, media_id: from?.media_id ?? '', alt: from?.alt ?? '', align: from?.align ?? 'center', width: from?.width && from.width >= 25 && from.width <= 100 ? from.width : 100 });
    if (type === 'horizontal_rule') return withClientId({ type });
    if (type === 'columns') {
        const count = from?.count && from.count >= 2 ? from.count : 2;
        const cells = [...(from?.cells ?? (text ? [text] : []))];
        while (cells.length < count) cells.push('');
        return withClientId({ type, count, cells: cells.slice(0, count) });
    }
    if (type === 'paragraph' || type === 'quote' || type === 'code') return withClientId({ type, text, align: from?.align ?? 'left' });
    return withClientId({ type, text });
}

function moveBlock(from: number, to: number) {
    const blocks = [...body.value.blocks];
    if (from === to || from < 0 || to < 0 || from >= blocks.length || to >= blocks.length) return;
    captureHistory();
    const [item] = blocks.splice(from, 1);
    blocks.splice(to, 0, item);
    body.value = { ...body.value, blocks };
    activeBlock.value = to;
    focusedBlock.value = to;
    editingStarted.value = true;
    markDirty();
}

function moveBlockBy(index: number, delta: number) {
    moveBlock(index, index + delta);
}

function insertBeforeIndex(from: number, before: number) {
    if (from === before || from + 1 === before) return;
    const insert = from < before ? before - 1 : before;
    moveBlock(from, insert);
}

function onBlockDragStart(event: DragEvent, index: number) {
    draggingFrom.value = index;
    dropBefore.value = index;
    event.dataTransfer?.setData('text/plain', String(index));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    window.addEventListener('dragend', onBlockDragEnd, { once: true });
}

function onBlockDragOver(event: DragEvent, index: number) {
    if (draggingFrom.value === null) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    dropBefore.value = event.clientY < rect.top + rect.height / 2 ? index : index + 1;
}

function onBlockDrop(event: DragEvent) {
    event.preventDefault();
    const from = draggingFrom.value;
    const before = dropBefore.value;
    draggingFrom.value = null;
    dropBefore.value = null;
    if (from == null || before == null) return;
    insertBeforeIndex(from, before);
}

function onBlockDragEnd() {
    draggingFrom.value = null;
    dropBefore.value = null;
}

function addBlock(type: RichTextBlockType) {
    captureHistory();
    editingStarted.value = true;
    const blocks = [...body.value.blocks];
    const first = blocks[0];
    if (blocks.length === 1 && first?.type === 'paragraph' && !first.text && type !== 'paragraph') {
        blocks[0] = newBlock(type);
        activeBlock.value = 0;
    } else if (blocks.length === 1 && first?.type === 'paragraph' && !first.text && type === 'paragraph') {
        activeBlock.value = 0;
    } else {
        blocks.splice(activeBlock.value + 1, 0, newBlock(type));
        activeBlock.value = Math.min(activeBlock.value + 1, blocks.length - 1);
    }
    body.value = { ...body.value, blocks };
    markDirty();
    focusBlockEditor(activeBlock.value);
}

function focusBlockEditor(index: number) {
    focusedBlock.value = index;
    activeBlock.value = index;
    inspectorTab.value = 'block';
    rightOpen.value = true;
    nextTick(() => {
        const root = document.querySelector(`[data-block-index="${index}"]`);
        const field = root?.querySelector<HTMLElement>('[data-block-field]');
        field?.focus();
    });
}

function onBlockFocus(index: number) {
    historyHeld = false;
    focusedBlock.value = index;
    activeBlock.value = index;
    inspectorTab.value = 'block';
    rightOpen.value = true;
}

function onBlockBlur(event: FocusEvent, index: number) {
    const root = event.currentTarget as HTMLElement;
    const next = event.relatedTarget as Node | null;
    if (next && root.contains(next)) return;
    window.setTimeout(() => {
        if (focusedBlock.value !== index) return;
        if (root.contains(document.activeElement)) return;
        focusedBlock.value = null;
    }, 0);
}

function onCanvasPointerDown(event: PointerEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-block-index]')) return;
    focusedBlock.value = null;
}

function patchBlock(index: number, patch: Partial<RichTextBlock>) {
    ensureHistory();
    editingStarted.value = true;
    const blocks = [...body.value.blocks];
    blocks[index] = { ...blocks[index], ...patch };
    body.value = { ...body.value, blocks };
    markDirty();
}

function updateBlock(index: number, text: string) {
    if(body.value.blocks[index]?.type==='paragraph'){
        const shortcut=text.trim();
        if((writing.patterns && shortcut==='/heading') || (writing.markdown && /^#{1,6} $/.test(text))){
            transformBlock(index,'heading');
            patchBlock(index,{text:'',level:shortcut.startsWith('#')?shortcut.length:2});
            return;
        }
        if((writing.patterns && shortcut==='/list') || (writing.markdown && ['- ','* '].includes(text))){
            transformBlock(index,'bullet_list');
            patchBlock(index,{items:['']});
            return;
        }
    }
    patchBlock(index, { text });
}

function transformBlock(index: number, type: RichTextBlockType) {
    const current = body.value.blocks[index];
    if (!current || current.type === type) return;
    captureHistory();
    editingStarted.value = true;
    const blocks = [...body.value.blocks];
    blocks[index] = { ...newBlock(type, current), clientId: current.clientId, element_id: current.element_id };
    body.value = { ...body.value, blocks };
    markDirty();
    focusBlockEditor(index);
}

function setHeadingLevel(index: number, level: number) {
    patchBlock(index, { level });
}

function setListType(index: number, type: 'bullet_list' | 'ordered_list') {
    const current = body.value.blocks[index];
    patchBlock(index, { type, items: current.items?.length ? current.items : [''] });
}

function setColumnCount(index: number, count: number) {
    const current = body.value.blocks[index];
    const cells = [...(current.cells ?? [''])];
    while (cells.length < count) cells.push('');
    patchBlock(index, { count, cells: cells.slice(0, count) });
}

function removeBlock(index: number) {
    captureHistory();
    editingStarted.value = true;
    const blocks = [...body.value.blocks];
    if (blocks.length <= 1) {
        body.value = {
            format: 'bhekor-richtext',
            version: 1,
            blocks: emptyRichTextDocument().blocks.map((block) => withClientId(block)),
        };
        activeBlock.value = 0;
        focusedBlock.value = null;
        markDirty();
        return;
    }
    blocks.splice(index, 1);
    body.value = { ...body.value, blocks };
    activeBlock.value = Math.min(index, blocks.length - 1);
    focusedBlock.value = null;
    markDirty();
}

function openImagePicker(index: number) {
    imagePickerIndex.value = index;
    imagePickerOpen.value = true;
}

function onImageConfirm(items: ContentMediaAssociation[]) {
    const index = imagePickerIndex.value;
    const item = items[0];
    imagePickerOpen.value = false;
    imagePickerIndex.value = null;
    if (index == null || !item) return;
    const current = body.value.blocks[index];
    patchBlock(index, { media_id: item.id, alt: current?.alt || item.title || '' });
}

function updateListItem(index: number, itemIndex: number, value: string) {
    const current = body.value.blocks[index];
    const items = [...(current.items ?? [''])];
    items[itemIndex] = value;
    patchBlock(index, { items });
}

function focusListItem(blockIndex: number, itemIndex: number) {
    nextTick(() => {
        const el = document.querySelector<HTMLInputElement>(`[data-list-item="${blockIndex}-${itemIndex}"]`);
        el?.focus();
    });
}

function onListKeydown(event: KeyboardEvent, blockIndex: number, itemIndex: number) {
    const current = body.value.blocks[blockIndex];
    const items = [...(current.items ?? [''])];
    if (event.key === 'Enter') {
        event.preventDefault();
        items.splice(itemIndex + 1, 0, '');
        patchBlock(blockIndex, { items });
        focusListItem(blockIndex, itemIndex + 1);
        return;
    }
    if (event.key === 'Backspace' && items[itemIndex] === '' && items.length > 1) {
        event.preventDefault();
        items.splice(itemIndex, 1);
        patchBlock(blockIndex, { items });
        focusListItem(blockIndex, Math.max(0, itemIndex - 1));
    }
}

function updateColumnCell(index: number, cellIndex: number, value: string) {
    const current = body.value.blocks[index];
    const cells = [...(current.cells ?? [''])];
    cells[cellIndex] = value;
    patchBlock(index, { cells });
}

function onSlugInput(value: string | number) {
    slugManual.value = true;
    form.value.slug = slugifyInput(String(value ?? ''));
    markDirty();
}

function onSlugBlur() {
    form.value.slug = slugify(form.value.slug);
}

function resolvedSlug(): string {
    const fromField = slugify(form.value.slug);
    if (fromField) return fromField;
    // Create fallback when the slug field is still empty.
    if (!isEdit.value) return slugify(title.value);
    return form.value.slug;
}

function savePayload() {
    const authorId = selectedAuthorId.value && selectedAuthorId.value !== 'self' ? selectedAuthorId.value : currentUserId.value;
    const slug = resolvedSlug();
    if (slug && form.value.slug !== slug) {
        form.value.slug = slug;
    }

    return {
        title: title.value,
        slug,
        excerpt: form.value.excerpt || (!isEdit.value && selectedType.value==='post' && Number(writing.length)>0 ? body.value.blocks.map(blockText).join(' ').trim().split(/\s+/).slice(0,Number(writing.length)).join(' ') || null:null),
        ...(selectedType.value === 'page' && pageRevision.value !== undefined ? { expected_revision: pageRevision.value } : {}),
        body: {
            format: body.value.format,
            version: body.value.version,
            blocks: body.value.blocks.map((block) => {
                const saved = { ...block };
                if (selectedType.value === 'page') saved.element_id = block.element_id ?? block.clientId;
                delete saved.clientId;
                return saved;
            }),
        },
        ...(authorId ? { author: authorId } : {}),
        fields: form.value.fields,
        media: form.value.media.map((item, index) => ({ id: item.id, role: item.role || 'attachment', sort_order: index })),
        terms: form.value.terms.map((item) => item.id),
    };
}

/** Sync status, concurrency token, and author selection from a server response. */
function applyServerItem(item: ContentItem) {
    syncPage(item);
    contentUpdatedAt.value = item.updated_at;
    contentStatus.value = item.status;
    applyAuthorSelection(item.author);
    emit('saved', item);
}

/**
 * Called by the parent workspace after it PATCHes seo/fields/workflow on its own.
 * Only refreshes the concurrency token, status and custom fields — never touches
 * title, body, or other unsaved editor state.
 */
function syncServerItem(item: ContentItem) {
    contentUpdatedAt.value = item.updated_at;
    contentStatus.value = item.status;
    form.value = { ...form.value, fields: { ...form.value.fields, ...(item.fields ?? {}) } };
}

defineExpose({ syncServerItem });

watch(
    () => [title.value, form.value.slug, form.value.excerpt, selectedType.value] as const,
    ([nextTitle, slug, excerpt, type]) => {
        emit('meta', { title: nextTitle, slug, excerpt, type });
    },
    { immediate: true },
);

watch(dirty, (value) => emit('dirty-change', value));

async function previewInNewWindow(id: string) {
    const win = window.open('about:blank', '_blank');
    const preview = await previewContent(id);
    if (win) {
        win.document.open();
        win.document.write(preview.html);
        win.document.close();
    }
}

async function persistThen(action: 'draft' | 'review' | 'publish' | 'schedule' | 'preview', openCreatedPage = false) {
    if (saving.value || !canPersist.value) return;
    if (!isEdit.value && !selectedType.value) return;
    if (isEdit.value && !editingContentId.value) return;
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    const wasPublished = isEdit.value && contentStatus.value === 'published';
    let savedChanges = false;
    try {
        let id = editingContentId.value;
        let createdItem: ContentItem | null = null;

        if (isEdit.value) {
            // Always save on explicit draft; otherwise only when there are unsaved changes.
            if (action === 'draft' || dirty.value) {
                const payload = savePayload();
                const updated = await updateContent(id, {
                    ...payload,
                    expected_updated_at: contentUpdatedAt.value,
                });
                dirty.value = JSON.stringify(savePayload()) !== JSON.stringify(payload);
                applyServerItem(updated);
                if (dirty.value) return;
                savedChanges = true;
            }
        } else {
            const created = await createContent({
                content_type: selectedType.value,
                ...savePayload(),
                ...(props.createExtras ?? {}),
            });
            dirty.value = false;
            id = created.id;
            createdItem = created;
            savedChanges = true;
        }

        if(action==='review'){
            const reviewed=await submitContentForReview(id);
            if(isEdit.value)applyServerItem(reviewed);
            else createdItem=reviewed;
            toast.success('Submitted for review.');
        }
        if (action === 'publish') {
            if (!canPublishContent.value) throw new Error('You do not have permission to publish content.');
            if (!wasPublished) {
                const published = await publishContent(id);
                if (isEdit.value) applyServerItem(published);
            }
        }
        if (action === 'schedule') {
            if (!canScheduleContent.value) throw new Error('You do not have permission to schedule content.');
            const scheduledIso = fromDateTimeLocalValue(scheduleAt.value);
            if (!scheduledIso || new Date(scheduledIso) <= new Date()) {
                const message = 'Choose a future publication time.';
                error.value = message;
                toast.warning(message);
                return;
            }
            const scheduled = await scheduleContent(id, scheduledIso);
            if (isEdit.value) applyServerItem(scheduled);
        }
        if (action === 'preview') {
            await previewInNewWindow(id);
        } else {
            if (action === 'draft') {
                toast.success(isEdit.value ? 'Draft saved.' : 'Draft created.');
            } else if (action === 'publish') {
                if (isEdit.value && wasPublished) {
                    if (savedChanges) toast.success('Changes saved.');
                    else toast.info(`This ${typeSingularLower.value} is already published.`);
                } else {
                    toast.success(`${typeSingular.value} published.`);
                }
            } else if (action === 'schedule') {
                toast.success(`${typeSingular.value} scheduled for publication.`);
            }
            if (!isEdit.value) {
                if (createdItem) emit('created', createdItem);
                if (openCreatedPage && createdItem?.builder_document_id && createdItem.editor_compatibility?.visual.available) {
                    router.visit(adminUrl('/builder/' + createdItem.builder_document_id + '/edit'));
                    return;
                }
                if (openCreatedPage) toast.info('Page Builder is unavailable for this draft. Opening the page editor.');
                // Embedded create lands on the AppLayout edit workspace; fullscreen stays fullscreen.
                router.visit(adminUrl(embedded.value ? `/content/${id}/edit` : `/content/${id}/edit?editor=1`));
            }
        }
    } catch (err) {
        const fallback =
            action === 'publish'
                ? `Unable to publish this ${typeSingularLower.value}.`
                : action === 'schedule'
                  ? `Unable to schedule this ${typeSingularLower.value}.`
                  : action === 'preview'
                    ? `Unable to preview this ${typeSingularLower.value}.`
                    : isEdit.value
                      ? 'Unable to save draft.'
                      : 'Unable to create draft.';
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else error.value = err instanceof Error ? err.message : fallback;
        notifyApiError(err, { fallback, dedupeKey: `content-editor-${action}` });
    } finally {
        saving.value = false;
    }
}

function insertPattern(name: string) {
    captureHistory();
    title.value = title.value || name;
    body.value = {
        format: 'bhekor-richtext',
        version: 1,
        blocks: [
            withClientId({ type: 'heading', level: 2, text: name, align: 'left' }),
            withClientId({ type: 'paragraph', text: 'Start writing your content here.', align: 'left' }),
        ],
    };
    activeBlock.value = 1;
    editingStarted.value = true;
    markDirty();
    leftTab.value = 'blocks';
}

function toggleSection(name: keyof typeof openSections.value) {
    openSections.value = { ...openSections.value, [name]: !openSections.value[name] };
}

function toggleGroup(group: string) {
    openGroups.value = { ...openGroups.value, [group]: !openGroups.value[group] };
}

function onFeaturedConfirm(items: ContentMediaAssociation[]) {
    const next = items.map((item, index) => ({ ...item, role: index === 0 ? 'featured' : item.role || 'attachment' }));
    form.value.media = next;
    pickerOpen.value = false;
    markDirty();
}

function removeFeaturedImage() {
    form.value.media = form.value.media.filter((item) => item.role !== 'featured');
    markDirty();
}

function revealSummary() {
    inspectorTab.value = 'post';
    rightOpen.value = true;
    openSections.value = { ...openSections.value, summary: true };
}

function publishAction() {
    if (publishWhen.value === 'schedule') {
        if (!canScheduleContent.value) {
            const message = 'You do not have permission to schedule content.';
            error.value = message;
            toast.error(message);
            return;
        }
        const scheduledIso = fromDateTimeLocalValue(scheduleAt.value);
        if (!scheduledIso || new Date(scheduledIso) <= new Date()) {
            revealSummary();
            const message = 'Choose a future publication time in Summary.';
            error.value = message;
            toast.warning(message);
            return;
        }
        persistThen('schedule');
        return;
    }
    persistThen('publish');
}

function onPublishWhenChange(value: string) {
    publishWhen.value = value === 'schedule' ? 'schedule' : 'now';
}

function onAuthorChange(value: string) {
    selectedAuthorId.value = value;
    markDirty();
}

function toggleSticky() {
    sticky.value = !sticky.value;
    markDirty();
}

function toggleComments() {
    comments.value = !comments.value;
    markDirty();
}

async function copyPermalink() {
    try {
        await navigator.clipboard.writeText(permalinkPreview.value);
        toast.success('Permalink copied.');
    } catch {
        error.value = 'Unable to copy permalink.';
        toast.error('Unable to copy permalink.');
    }
}

function openBlockPicker() {
    blockPickerSearch.value = '';
    blockPickerOpen.value = true;
}

function pickBlockFromPicker(type: RichTextBlockType) {
    blockPickerOpen.value = false;
    addBlock(type);
}

// Browsers without field-sizing need a new measurement after edits and line wrapping.
const vFitParagraph = {
    mounted(el: HTMLTextAreaElement) {
        if (CSS.supports('field-sizing', 'content')) return;
        fitParagraph(el);
        let width = el.clientWidth;
        const observer = new ResizeObserver(() => {
            if (width === el.clientWidth) return;
            width = el.clientWidth;
            fitParagraph(el);
        });
        observer.observe(el);
        paragraphObservers.set(el, observer);
    },
    updated(el: HTMLTextAreaElement, binding: { value: string; oldValue: string | null }) {
        if (binding.value !== binding.oldValue && paragraphObservers.has(el)) fitParagraph(el);
    },
    unmounted(el: HTMLTextAreaElement) {
        paragraphObservers.get(el)?.disconnect();
        paragraphObservers.delete(el);
    },
};

const paragraphObservers = new WeakMap<HTMLTextAreaElement, ResizeObserver>();

function fitParagraph(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
}

function onParagraphKeydown(event: KeyboardEvent, index: number) {
    const text = body.value.blocks[index]?.text ?? '';
    if (event.key === '/' && text.length === 0) {
        event.preventDefault();
        openBlockPicker();
    }
}
</script>

<template>
    <Head v-if="!embedded" :title="headerTitle" />
    <component :is="embedded ? 'div' : EditorLayout">
        <div
            :class="
                embedded
                    ? 'flex min-h-[720px] flex-col overflow-hidden rounded-[13px] border border-[#e5e2ed] bg-[#F3F0FA] text-[#1B1730] xl:h-[min(78vh,900px)]'
                    : 'flex h-svh flex-col overflow-hidden bg-[#F3F0FA] text-[#1B1730]'
            "
        >
            <header
                class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E8E4F0] bg-[#F7F5FC] px-4 md:px-6"
                :class="embedded ? 'py-2.5' : 'py-3.5'"
            >
                <div v-if="!embedded" class="flex items-center gap-3.5">
                    <Link
                        :href="backHref"
                        class="grid size-10 place-items-center rounded-xl text-[#2B2740] hover:bg-white"
                        :aria-label="`Back to ${typeSingularLower} workspace`"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
                    </Link>
                    <span class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#EFE6FF] text-[#7C3AED]">
                        <FileText class="size-[22px]" />
                    </span>
                    <div>
                        <h1 class="text-[22px] font-extrabold leading-none tracking-[-0.03em] text-[#1B1730]">{{ headerTitle }}</h1>
                        <p class="mt-1.5 text-[13px] text-[#6F6A80]">{{ headerSubtitle }}</p>
                    </div>
                </div>
                <p v-else class="text-[13px] font-semibold text-[#6F6A80]">Editor</p>
                <div class="flex items-center gap-2" :class="embedded ? 'ml-auto' : ''">
                    <button
                        v-if="canEnterFullscreen"
                        type="button"
                        class="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E4DFEE] bg-white px-4 text-[13px] font-semibold text-[#2B2740] hover:bg-[#FAF8FF]"
                        aria-label="Open fullscreen editor"
                        @click="openFullscreen"
                    >
                        <Maximize2 class="size-4 text-[#6F6A80]" />
                        Fullscreen
                    </button>
                    <button
                        v-if="selectedType === 'page' && canViewBuilder && (!isEdit || visualAvailable)"
                        type="button"
                        class="rounded-xl border border-violet-200 px-3 py-2 text-sm font-semibold text-violet-700"
                        :disabled="saving || !canPersist"
                        @click="openBuilder"
                    >{{ dirty || !builderId ? 'Save and open Page Builder' : 'Edit with Page Builder' }}</button>
                    <button
                        type="button"
                        class="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E4DFEE] bg-white px-4 text-[13px] font-semibold text-[#2B2740] hover:bg-[#FAF8FF]"
                        :disabled="saving || !canPersist"
                        @click="persistThen(defaultSave)"
                    >
                        <FileText class="size-4 text-[#6F6A80]" />
                        {{ saveLabel }}
                    </button>
                    <button
                        type="button"
                        class="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E4DFEE] bg-white px-4 text-[13px] font-semibold text-[#2B2740] hover:bg-[#FAF8FF]"
                        :disabled="saving"
                        @click="persistThen('preview')"
                    >
                        <svg class="size-4 text-[#6F6A80]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        Preview
                    </button>
                    <div ref="publishMenuRoot" class="relative">
                        <div class="flex h-10 overflow-hidden rounded-[10px] border border-[#5A20C2] bg-gradient-to-b from-[#8B5CF6] to-[#6828DA]">
                            <button
                                type="button"
                                class="inline-flex items-center px-5 text-[13px] font-semibold text-white hover:bg-white/10 disabled:opacity-60"
                                :disabled="saving"
                                @click="publishAction"
                            >
                                {{ primaryActionLabel }}
                            </button>
                            <button
                                type="button"
                                class="inline-flex w-10 items-center justify-center border-l border-white/25 text-white hover:bg-white/10"
                                :class="publishMenuOpen ? 'bg-white/10' : ''"
                                aria-label="Publish options"
                                :aria-expanded="publishMenuOpen"
                                @click.stop="publishMenuOpen = !publishMenuOpen"
                            >
                                <ChevronDown class="size-4 transition-transform" :class="publishMenuOpen ? 'rotate-180' : ''" />
                            </button>
                        </div>
                        <div
                            v-if="publishMenuOpen"
                            class="absolute right-0 z-50 mt-1.5 w-52 overflow-hidden rounded-xl border border-[#E8E4F0] bg-white py-1 shadow-[0_10px_28px_rgba(40,24,80,0.14)]"
                        >
                            <button
                                type="button"
                                class="flex w-full px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]"
                                :class="publishWhen === 'now' ? 'font-semibold text-[#7C3AED]' : ''"
                                @click="publishWhen = 'now'; publishMenuOpen = false"
                            >
                                Publish immediately
                            </button>
                            <button
                                type="button"
                                class="flex w-full px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]"
                                :class="publishWhen === 'schedule' ? 'font-semibold text-[#7C3AED]' : ''"
                                @click="publishWhen = 'schedule'; publishMenuOpen = false"
                            >
                                Schedule…
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <p v-if="error" class="mx-4 mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>
            <div v-if="!canAccess" class="m-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                {{ accessDeniedMessage }}
            </div>
            <CreatePostSkeleton v-else-if="loadingTypes" />
            <div v-else-if="loadFailed === 'not_found'" class="m-6 rounded-xl border border-[#E8E4F0] bg-white p-6 text-sm text-[#3A3550]">
                This {{ typeSingularLower }} could not be found. It may have been deleted.
            </div>
            <div v-else-if="loadFailed === 'error'" class="m-6 rounded-xl border border-[#E8E4F0] bg-white p-6 text-sm text-[#3A3550]">
                Unable to load this {{ typeSingularLower }}. Try reloading the page.
            </div>

            <div
                v-else
                class="grid min-h-0 flex-1 grid-cols-1 overflow-hidden"
                :class="[gridColumnsClass, embedded ? 'max-xl:overflow-y-auto' : '']"
            >
                <aside
                    v-if="leftOpen"
                    class="order-2 flex min-h-0 flex-col overflow-hidden border-b border-[#EDEAF3] bg-white xl:order-1 xl:border-b-0 xl:border-r"
                    :class="embedded ? 'max-xl:h-[420px]' : ''"
                >
                    <div class="flex h-[52px] shrink-0 items-center gap-1 border-b border-[#EDEAF3] px-3">
                        <button
                            v-for="item in [
                                { id: 'blocks', label: 'Blocks' },
                                { id: 'patterns', label: 'Patterns' },
                                { id: 'media', label: 'Media' },
                            ]"
                            :key="item.id"
                            class="h-8 rounded-lg px-3 text-[13px] font-semibold"
                            :class="leftTab === item.id ? 'bg-[#7C3AED] text-white' : 'text-[#6B657C] hover:bg-[#F6F3FB]'"
                            @click="leftTab = item.id as typeof leftTab"
                        >
                            {{ item.label }}
                        </button>
                        <button class="ml-auto grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB]" aria-label="Close inserter" @click="leftOpen = false">
                            <X class="size-4" />
                        </button>
                    </div>

                    <div class="editor-pane-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-16 pt-3">
                        <template v-if="leftTab === 'blocks'">
                            <label class="relative block">
                                <Search class="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-[#757575]" />
                                <input
                                    v-model="searchBlocks"
                                    class="h-9 w-full rounded-[2px] border-0 bg-[#f0f0f0] pl-8 pr-8 text-[13px] text-[#1e1e1e] outline-none ring-0 placeholder:text-[#757575] focus:bg-white focus:shadow-[0_0_0_1px_#7C3AED]"
                                    placeholder="Search"
                                />
                                <button
                                    type="button"
                                    class="absolute right-2 top-1/2 -translate-y-1/2 text-[#757575] hover:text-[#1e1e1e]"
                                    aria-label="Clear search"
                                    @click="searchBlocks = ''"
                                >
                                    <X class="size-3.5" />
                                </button>
                            </label>

                            <h3 class="mb-1 mt-5 px-1 text-[11px] font-medium uppercase tracking-[0.04em] text-[#1e1e1e]">Most used</h3>
                            <div class="grid grid-cols-3">
                                <button
                                    v-for="block in filteredMostUsed"
                                    :key="block.id"
                                    class="group flex h-[88px] flex-col items-center justify-center gap-2 rounded-[2px] text-[12px] text-[#1e1e1e] hover:bg-[#f0f0f0] hover:text-[#7C3AED]"
                                    @click="addBlock(block.type)"
                                >
                                    <component :is="block.icon" class="size-6 stroke-[1.5] text-[#1e1e1e] group-hover:text-[#7C3AED]" />
                                    {{ block.label }}
                                </button>
                            </div>

                            <template v-for="group in groups" :key="group">
                                <button
                                    type="button"
                                    class="mt-2 flex h-9 w-full items-center justify-between px-1 text-left text-[13px] font-medium text-[#1e1e1e] hover:text-[#7C3AED]"
                                    @click="toggleGroup(group)"
                                >
                                    {{ group }}
                                    <ChevronDown class="size-4 text-[#1e1e1e] transition" :class="openGroups[group] ? 'rotate-180' : ''" />
                                </button>
                                <div v-if="openGroups[group]" class="pb-1">
                                    <div v-if="visibleInGroup(group).length" class="grid grid-cols-3">
                                        <button
                                            v-for="block in visibleInGroup(group)"
                                            :key="block.id"
                                            class="group flex h-[88px] flex-col items-center justify-center gap-2 rounded-[2px] text-[12px] text-[#1e1e1e] hover:bg-[#f0f0f0] hover:text-[#7C3AED]"
                                            @click="addBlock(block.type)"
                                        >
                                            <component :is="block.icon" class="size-6 stroke-[1.5] text-[#1e1e1e] group-hover:text-[#7C3AED]" />
                                            {{ block.label }}
                                        </button>
                                    </div>
                                    <p v-else class="px-1 py-3 text-[12px] text-[#757575]">No blocks found.</p>
                                </div>
                            </template>
                        </template>

                        <template v-else-if="leftTab === 'patterns'">
                            <h3 class="mb-2 px-1 text-[11px] font-medium uppercase tracking-[0.04em] text-[#1e1e1e]">Starter patterns</h3>
                            <button
                                v-for="pattern in ['Hero with intro', 'Two column story', 'Quote highlight', 'Call to action']"
                                :key="pattern"
                                class="mb-1 w-full rounded-[2px] p-2 text-left text-[13px] text-[#1e1e1e] hover:bg-[#f0f0f0]"
                                @click="insertPattern(pattern)"
                            >
                                <span class="mb-2 block h-16 rounded-[2px] bg-[#f0f0f0]" />
                                {{ pattern }}
                            </button>
                        </template>

                        <template v-else>
                            <h3 class="mb-2 text-[13px] font-bold">Media Library</h3>
                            <p class="text-xs leading-5 text-[#6F6A80]">Choose images from the Featured Image panel or insert an Image block.</p>
                            <button
                                type="button"
                                class="mt-3 h-9 w-full rounded-xl border border-[#E4DFEE] text-[13px] font-semibold hover:bg-[#F8F5FF]"
                                @click="pickerOpen = true"
                            >
                                Open Featured Image
                            </button>
                        </template>
                    </div>
                </aside>

                <main class="order-1 flex min-h-0 flex-col overflow-hidden bg-white xl:order-2" :class="embedded ? 'max-xl:min-h-[560px]' : ''">
                    <div class="flex h-[52px] shrink-0 items-center gap-1 border-b border-[#EDEAF3] px-3">
                        <button
                            type="button"
                            class="grid size-8 place-items-center rounded-lg shadow-sm"
                            :class="leftOpen && leftTab === 'blocks' ? 'bg-[#7C3AED] text-white' : 'bg-[#F3EDFF] text-[#7C3AED] hover:bg-[#EDE4FF]'"
                            :aria-pressed="leftOpen && leftTab === 'blocks'"
                            aria-label="Add block"
                            @click="toggleInserter"
                        >
                            <Plus class="size-4" />
                        </button>
                        <button
                            type="button"
                            class="grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB] disabled:opacity-30"
                            aria-label="Undo"
                            :disabled="!canUndo"
                            @click="undo"
                        >
                            <Undo2 class="size-4" />
                        </button>
                        <button
                            type="button"
                            class="grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB] disabled:opacity-30"
                            aria-label="Redo"
                            :disabled="!canRedo"
                            @click="redo"
                        >
                            <Redo2 class="size-4" />
                        </button>
                        <span class="mx-1 h-5 w-px bg-[#E7E3EE]" />
                        <div ref="outlineRoot" class="relative">
                            <button
                                type="button"
                                class="grid size-8 place-items-center rounded-md hover:bg-[#F6F3FB]"
                                :class="outlineOpen ? 'bg-[#F3EDFF] text-[#7C3AED]' : 'text-[#655F76]'"
                                aria-label="Document outline"
                                :aria-expanded="outlineOpen"
                                @click="toggleOutline"
                            >
                                <ListTree class="size-4" />
                            </button>
                            <div
                                v-if="outlineOpen"
                                class="absolute left-0 top-[calc(100%+8px)] z-30 w-[280px] overflow-hidden rounded-xl bg-white py-2 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]"
                            >
                                <p class="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#655F76]">Document outline</p>
                                <p v-if="!headingBlocks.length" class="px-3 py-2 text-[13px] text-[#6F6A80]">No headings yet. Add a heading to build an outline.</p>
                                <button
                                    v-for="item in headingBlocks"
                                    :key="item.block.clientId || item.index"
                                    type="button"
                                    class="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]"
                                    @click="selectCanvasBlock(item.index)"
                                >
                                    <span class="w-8 shrink-0 text-[11px] font-semibold text-[#655F76]">H{{ item.block.level ?? 2 }}</span>
                                    <span class="min-w-0 truncate">{{ blockPreview(item.block) }}</span>
                                </button>
                            </div>
                        </div>
                        <div ref="listViewRoot" class="relative ml-auto">
                            <button
                                type="button"
                                class="inline-flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] font-medium hover:bg-[#F6F3FB]"
                                :class="listViewOpen ? 'bg-[#F3EDFF] text-[#7C3AED]' : 'text-[#5B566C]'"
                                :aria-expanded="listViewOpen"
                                @click="toggleListView"
                            >
                                <List class="size-4" />
                                List View
                            </button>
                            <div
                                v-if="listViewOpen"
                                class="absolute right-0 top-[calc(100%+8px)] z-30 w-[320px] overflow-hidden rounded-xl bg-white py-2 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]"
                            >
                                <p class="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#655F76]">List view</p>
                                <div class="max-h-[360px] overflow-y-auto">
                                    <div
                                        v-for="(block, index) in body.blocks"
                                        :key="block.clientId || index"
                                        class="flex items-center gap-1 px-1"
                                    >
                                        <button
                                            type="button"
                                            class="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-[#F6F3FB]"
                                            :class="activeBlock === index ? 'bg-[#F3EDFF]' : ''"
                                            @click="selectCanvasBlock(index)"
                                        >
                                            <component :is="blockIconFor(block.type)" class="size-4 shrink-0 stroke-[1.6] text-[#6D28D9]" />
                                            <span class="min-w-0">
                                                <span class="block truncate text-[13px] font-medium text-[#1B1730]">{{ blockName(block) }}</span>
                                                <span class="block truncate text-[11px] text-[#655F76]">{{ blockPreview(block) }}</span>
                                            </span>
                                        </button>
                                        <button
                                            type="button"
                                            class="grid size-7 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB] disabled:opacity-30"
                                            aria-label="Move up"
                                            :disabled="index === 0"
                                            @click="moveBlockBy(index, -1)"
                                        >
                                            <ChevronDown class="size-3.5 rotate-180" />
                                        </button>
                                        <button
                                            type="button"
                                            class="grid size-7 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB] disabled:opacity-30"
                                            aria-label="Move down"
                                            :disabled="index === body.blocks.length - 1"
                                            @click="moveBlockBy(index, 1)"
                                        >
                                            <ChevronDown class="size-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div ref="moreRoot" class="relative">
                            <button
                                type="button"
                                class="grid size-8 place-items-center rounded-md hover:bg-[#F6F3FB]"
                                :class="moreOpen ? 'bg-[#F3EDFF] text-[#7C3AED]' : 'text-[#5B566C]'"
                                aria-label="More"
                                :aria-expanded="moreOpen"
                                @click="toggleMore"
                            >
                                <MoreHorizontal class="size-5" />
                            </button>
                            <div
                                v-if="moreOpen"
                                class="absolute right-0 top-[calc(100%+8px)] z-30 w-[240px] overflow-hidden rounded-xl bg-white py-1.5 shadow-[0_0_0_1px_rgba(15,15,15,0.08),0_16px_40px_rgba(15,15,15,0.16)]"
                            >
                                <button
                                    type="button"
                                    class="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]"
                                    @click="duplicateBlock(activeBlock)"
                                >
                                    <Copy class="size-4 text-[#655F76]" />
                                    Duplicate block
                                </button>
                                <button
                                    type="button"
                                    class="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-[#1B1730] hover:bg-[#F6F3FB]"
                                    @click="copyBlockText(activeBlock)"
                                >
                                    <Copy class="size-4 text-[#655F76]" />
                                    Copy block text
                                </button>
                                <button
                                    type="button"
                                    class="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-[#B42318] hover:bg-[#FDECEC]"
                                    @click="removeBlock(activeBlock); closeCanvasMenus()"
                                >
                                    <Trash2 class="size-4" />
                                    Delete block
                                </button>
                                <div class="my-1 h-px bg-[#EEEBF4]" />
                                <p class="px-3 py-2 text-[11px] leading-4 text-[#655F76]">
                                    Undo {{ modKeyLabel }}+Z
                                    · Redo {{ modKeyLabel }}+Shift+Z
                                    · Move block Alt+↑/↓
                                </p>
                            </div>
                        </div>
                    </div>

                    <div class="editor-pane-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain" @pointerdown="onCanvasPointerDown">
                    <div class="mx-auto w-full max-w-[1100px] px-8 pb-24 pt-10 md:px-12">
                        <input
                            v-model="title"
                            class="mb-3 w-full border-0 bg-transparent p-0 text-[40px] font-semibold leading-[1.15] tracking-[-0.04em] text-[#1B1730] outline-none placeholder:font-semibold placeholder:text-[#655F76]"
                            :placeholder="`Add ${typeSingularLower} title...`"
                            @focus="focusedBlock = null"
                        />

                        <div v-if="suggestions.length" class="flex gap-2 text-xs">Suggested terms
                            <button v-for="term in suggestions" :key="term.id" type="button" class="text-violet-700" @click="form.terms.push(term);markDirty()">+ {{term.name}}</button>
                        </div>
                        <p v-if="writing.word_count" class="text-xs text-muted-foreground">{{body.blocks.map(blockText).join(' ').trim().split(/\s+/).filter(Boolean).length}} words</p>
                        <div v-if="!isEdit && selectedType==='post' && writing.format && writing.format!=='Standard'" class="my-3">
                            <button type="button" class="text-violet-700" @click="formatPicker=true">Choose {{writing.format}} media ({{formatMedia.length}})</button>
                            <button v-if="formatMedia.length" type="button" class="ml-3" @click="applyFormatMedia([])">Clear selection</button>
                            <MediaPicker v-model:open="formatPicker" :selected="formatMedia" :multiple="writing.format==='Gallery'" :initial-category="formatCategory" @confirm="applyFormatMedia"/>
                        </div>
                        <p v-if="protectedWidgets.length" role="note" class="my-4 rounded-lg bg-violet-50 p-3 text-sm text-violet-900">
                            Protected in Page Builder · {{ protectedWidgets.join(', ') }}. These widgets and their settings stay in place when you save.
                        </p>
                        <div v-if="classic && body.blocks.every(block=>block.type==='paragraph')">
                            <textarea v-model="classicText" class="min-h-96 w-full" aria-label="Classic editor"></textarea>
                            <button type="button" @click="classic=false">Switch to block editor</button>
                        </div>
                        <div v-else
                            class="space-y-2 pt-2"
                            @dragover.prevent
                            @drop="onBlockDrop"
                        >
                            <div
                                v-for="(block, index) in body.blocks"
                                :key="block.clientId || index"
                                class="group relative px-0"
                                :class="draggingFrom === index ? 'opacity-40' : ''"
                                :data-block-index="index"
                                tabindex="-1"
                                @focusin="onBlockFocus(index)"
                                @focusout="onBlockBlur($event, index)"
                                @dragover="onBlockDragOver($event, index)"
                                @keydown.alt.up.prevent="moveBlockBy(index, -1)"
                                @keydown.alt.down.prevent="moveBlockBy(index, 1)"
                            >
                                <div
                                    v-if="draggingFrom !== null && dropBefore === index"
                                    class="pointer-events-none absolute -top-4 left-0 right-0 h-1 rounded-full bg-[#7C3AED]"
                                />
                                <button
                                    type="button"
                                    class="absolute -left-8 top-1 z-10 grid size-7 cursor-grab place-items-center rounded-md text-[#655F76] opacity-0 hover:bg-[#F6F3FB] hover:text-[#1B1730] group-hover:opacity-100 active:cursor-grabbing"
                                    :class="focusedBlock === index || draggingFrom === index ? 'opacity-100' : ''"
                                    aria-label="Drag to reorder"
                                    draggable="true"
                                    @mousedown.stop
                                    @click.stop="onBlockFocus(index)"
                                    @dragstart="onBlockDragStart($event, index)"
                                    @dragend="onBlockDragEnd"
                                >
                                    <GripVertical class="size-4" />
                                </button>
                                <div v-if="focusedBlock === index" class="pointer-events-none absolute bottom-full left-0 z-20 mb-1">
                                    <div class="pointer-events-auto">
                                    <BlockInlineToolbar
                                        :block="block"
                                        :can-move-up="index > 0"
                                        :can-move-down="index < body.blocks.length - 1"
                                        @transform="transformBlock(index, $event)"
                                        @set-level="setHeadingLevel(index, $event)"
                                        @set-list-type="setListType(index, $event)"
                                        @set-column-count="setColumnCount(index, $event)"
                                        @move-up="moveBlockBy(index, -1)"
                                        @move-down="moveBlockBy(index, 1)"
                                        @drag-start="onBlockDragStart($event, index)"
                                    />
                                    </div>
                                </div>

                                <div v-if="block.image_src !== undefined" class="space-y-2">
                                    <img :src="block.image_src" :alt="block.text" class="max-h-64" />
                                    <input v-model="block.image_src" aria-label="Image URL" class="w-full rounded border p-2" @input="markDirty" />
                                    <input v-model="block.text" aria-label="Alternative text" class="w-full rounded border p-2" @input="markDirty" />
                                </div>
                                <input
                                    v-else-if="block.button_href !== undefined"
                                    v-model="block.text"
                                    aria-label="Button label"
                                    class="rounded-lg border px-3 py-2 font-semibold"
                                    @input="markDirty"
                                />
                                <input
                                    v-if="block.button_href !== undefined"
                                    v-model="block.button_href"
                                    aria-label="Button link"
                                    class="ml-2 rounded-lg border px-3 py-2"
                                    @input="markDirty"
                                />
                                <input
                                    v-else-if="block.type === 'heading'"
                                    data-block-field
                                    :value="block.text || ''"
                                    placeholder="Heading"
                                    :class="['w-full border-0 bg-transparent outline-none ring-0 placeholder:text-[#655F76]', headingClass[block.level ?? 2], blockAlignClass(block)]"
                                    @input="updateBlock(index, ($event.target as HTMLInputElement).value)"
                                />
                                <textarea
                                    v-else-if="block.type === 'paragraph' && block.image_src === undefined"
                                    v-fit-paragraph="block.text || ''"
                                    rows="1"
                                    data-block-field
                                    :value="block.text || ''"
                                    placeholder="Type / to choose a block"
                                    :class="['block min-h-7 w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-[16px] leading-7 [field-sizing:content] outline-none ring-0 placeholder:text-[#655F76]', blockAlignClass(block)]"
                                    @input="updateBlock(index, ($event.target as HTMLTextAreaElement).value)"
                                    @keydown="onParagraphKeydown($event, index)"
                                />
                                <textarea
                                    v-else-if="block.type === 'quote'"
                                    data-block-field
                                    :value="block.text || ''"
                                    placeholder="Quote"
                                    :class="['min-h-[48px] w-full resize-none border-y-0 border-r-0 border-l-4 border-l-[#1e1e1e] bg-transparent pl-4 text-[18px] italic leading-7 outline-none ring-0 placeholder:text-[#655F76]', blockAlignClass(block)]"
                                    @input="updateBlock(index, ($event.target as HTMLTextAreaElement).value)"
                                />
                                <textarea
                                    v-else-if="block.type === 'code'"
                                    data-block-field
                                    :value="block.text || ''"
                                    placeholder="Write code…"
                                    class="min-h-[48px] w-full resize-none border-0 bg-[#f0f0f0] p-3 font-mono text-[13px] leading-6 outline-none ring-0 placeholder:text-[#655F76]"
                                    @input="updateBlock(index, ($event.target as HTMLTextAreaElement).value)"
                                />
                                <component
                                    :is="block.type === 'ordered_list' ? 'ol' : 'ul'"
                                    v-else-if="block.type === 'bullet_list' || block.type === 'ordered_list'"
                                    :class="block.type === 'ordered_list' ? 'list-decimal pl-7' : 'list-disc pl-7'"
                                    class="space-y-1 text-[16px] leading-7 text-[#1e1e1e]"
                                >
                                    <li v-for="(item, itemIndex) in (block.items ?? [''])" :key="itemIndex" class="marker:text-[#1e1e1e]">
                                        <input
                                            :data-list-item="`${index}-${itemIndex}`"
                                            data-block-field
                                            :value="item"
                                            class="w-full border-0 bg-transparent outline-none ring-0 placeholder:text-[#655F76]"
                                            placeholder="List item"
                                            @input="updateListItem(index, itemIndex, ($event.target as HTMLInputElement).value)"
                                            @keydown="onListKeydown($event, index, itemIndex)"
                                        />
                                    </li>
                                </component>
                                <div
                                    v-else-if="block.type === 'columns'"
                                    class="grid gap-6"
                                    :class="(block.count ?? 2) === 4 ? 'grid-cols-4' : (block.count ?? 2) === 3 ? 'grid-cols-3' : 'grid-cols-2'"
                                >
                                    <div
                                        v-for="(cell, cellIndex) in (block.cells ?? ['', ''])"
                                        :key="cellIndex"
                                        class="min-h-[120px] bg-[#f8f8f8] px-4 py-3"
                                    >
                                        <textarea
                                            data-block-field
                                            :value="cell"
                                            placeholder="Type / to add content"
                                            class="min-h-[96px] w-full resize-none border-0 bg-transparent text-[16px] leading-7 outline-none ring-0 placeholder:text-[#655F76]"
                                            @input="updateColumnCell(index, cellIndex, ($event.target as HTMLTextAreaElement).value)"
                                        />
                                    </div>
                                </div>
                                <div
                                    v-else-if="block.type === 'image'"
                                    :class="block.align === 'left' ? 'text-left' : block.align === 'right' ? 'text-right' : 'text-center'"
                                >
                                    <button
                                        v-if="!block.media_id"
                                        type="button"
                                        data-block-field
                                        class="inline-flex min-h-[160px] w-full max-w-[640px] flex-col items-center justify-center gap-2 bg-[#f0f0f0] text-[13px] text-[#1e1e1e] hover:bg-[#e7e7e7]"
                                        @click="openImagePicker(index)"
                                    >
                                        <ImageIcon class="size-6 stroke-[1.5]" />
                                        Upload or select an image
                                    </button>
                                    <div
                                        v-else
                                        data-block-field
                                        tabindex="0"
                                        class="inline-block max-w-full cursor-text outline-none"
                                        :style="{ width: `${block.width && block.width >= 25 ? block.width : 100}%` }"
                                    >
                                        <img
                                            :src="mediaFileUrl(block.media_id)"
                                            :alt="block.alt || ''"
                                            class="max-h-[420px] w-full object-contain"
                                            draggable="false"
                                        />
                                    </div>
                                </div>
                                <hr v-else-if="block.type === 'horizontal_rule'" class="my-4 border-0 border-t border-[#ccc]" />
                            </div>
                            <div
                                v-if="draggingFrom !== null && dropBefore === body.blocks.length"
                                class="h-1 rounded-full bg-[#7C3AED]"
                            />
                            <div v-if="canvasIsEmpty" class="mx-auto max-w-[500px] rounded-2xl border border-dashed border-[#D9CBEF] bg-[#FBF9FF] px-8 py-11 text-center">
                                <span class="mx-auto mb-5 grid size-14 place-items-center rounded-[14px] bg-[#EDE4FF]">
                                    <span class="grid grid-cols-2 gap-1">
                                        <span v-for="n in 4" :key="n" class="size-3.5 rounded-[4px] bg-[#B197F8]" />
                                    </span>
                                </span>
                                <h2 class="text-[17px] font-extrabold text-[#1B1730]">Build your content with blocks</h2>
                                <p class="mt-1 text-[13px] text-[#655F76]">Add text, images, media, layouts and more.</p>
                                <button
                                    type="button"
                                    class="mt-5 inline-flex h-10 items-center gap-1 rounded-full bg-[#7C3AED] px-5 text-[13px] font-semibold text-white hover:bg-[#6D28D9]"
                                    @click="openBlockPicker"
                                >
                                    <Plus class="size-4" />
                                    Add Block
                                </button>
                            </div>
                        </div>
                        <InputError :message="fieldErrors.body" />
                    </div>
                    </div>
                </main>

                <aside
                    v-if="rightOpen"
                    class="order-3 flex min-h-0 flex-col overflow-hidden border-t border-[#EDEAF3] bg-white xl:border-l xl:border-t-0"
                    :class="embedded ? 'max-xl:h-[520px]' : ''"
                >
                    <div class="flex h-[52px] shrink-0 items-center border-b border-[#EDEAF3] px-2">
                        <button
                            class="h-full px-4 text-[14px] font-semibold"
                            :class="inspectorTab === 'post' ? 'border-b-2 border-[#7C3AED] text-[#7C3AED]' : 'text-[#6B657C]'"
                            @click="inspectorTab = 'post'"
                        >
                            {{ typeSingular }}
                        </button>
                        <button
                            class="h-full px-4 text-[14px] font-semibold"
                            :class="inspectorTab === 'block' ? 'border-b-2 border-[#7C3AED] text-[#7C3AED]' : 'text-[#6B657C]'"
                            @click="inspectorTab = 'block'"
                        >
                            Block
                        </button>
                        <button class="ml-auto grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB]" aria-label="Close settings" @click="rightOpen = false">
                            <X class="size-4" />
                        </button>
                    </div>

                    <div class="editor-pane-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pb-16">
                    <BlockSettingsPanel
                        v-if="inspectorTab === 'block'"
                        :block="selectedBlock"
                        :can-move-up="activeBlock > 0"
                        :can-move-down="activeBlock < body.blocks.length - 1"
                        @patch="patchBlock(activeBlock, $event)"
                        @set-level="setHeadingLevel(activeBlock, $event)"
                        @set-list-type="setListType(activeBlock, $event)"
                        @set-column-count="setColumnCount(activeBlock, $event)"
                        @replace-image="openImagePicker(activeBlock)"
                        @move-up="moveBlockBy(activeBlock, -1)"
                        @move-down="moveBlockBy(activeBlock, 1)"
                        @remove="removeBlock(activeBlock)"
                    />

                    <div v-else class="divide-y divide-[#EEEBF4]">
                        <section>
                            <button class="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold" @click="toggleSection('summary')">
                                Summary
                                <ChevronDown class="ml-auto size-4 text-[#655F76] transition" :class="openSections.summary ? 'rotate-180' : ''" />
                            </button>
                            <div v-if="openSections.summary" class="space-y-4 px-4 pb-4">
                                <div class="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-3 gap-y-3 text-[13px] text-[#3A3550]">
                                    <span class="text-[12px] font-semibold text-[#6F6A80]">Status</span>
                                    <StatusBadge :status="summaryStatus" class="justify-self-start" />

                                    <span class="text-[12px] font-semibold text-[#6F6A80]">Publish</span>
                                    <div class="min-w-0 w-full [&>div]:w-full">
                                        <Select
                                            :model-value="publishWhen"
                                            :options="publishOptions"
                                            size="sm"
                                            class="h-8 min-w-0 w-full rounded-lg border-[#E6E1EE] px-2 text-[12px] shadow-none focus-visible:border-[#b5a4e8] focus-visible:ring-0 focus-visible:ring-offset-0"
                                            aria-label="Publish timing"
                                            :disabled="saving"
                                            @update:model-value="onPublishWhenChange"
                                        />
                                    </div>

                                    <template v-if="publishWhen === 'schedule'">
                                        <span class="text-[12px] font-semibold text-[#6F6A80]">Date</span>
                                        <div class="relative min-w-0">
                                            <Calendar class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#655F76]" />
                                            <Input
                                                v-model="scheduleAt"
                                                type="datetime-local"
                                                class="h-8 min-w-0 rounded-lg border-[#E6E1EE] pl-8 text-[12px] shadow-none focus-visible:border-[#b5a4e8] focus-visible:ring-0 focus-visible:ring-offset-0"
                                                :disabled="saving || !canScheduleContent"
                                                @update:model-value="markDirty"
                                            />
                                        </div>
                                    </template>

                                    <span class="text-[12px] font-semibold text-[#6F6A80]">Permalink</span>
                                    <div class="min-w-0 space-y-1">
                                        <div class="flex min-w-0 items-center gap-1.5">
                                            <Input
                                                :model-value="form.slug"
                                                class="h-8 min-w-0 flex-1 rounded-lg border-[#E6E1EE] px-2.5 font-mono text-[12px] shadow-none focus-visible:border-[#b5a4e8] focus-visible:ring-0 focus-visible:ring-offset-0"
                                                :placeholder="slugPlaceholder"
                                                aria-label="Slug"
                                                autocomplete="off"
                                                spellcheck="false"
                                                :title="permalinkPreview"
                                                :disabled="saving"
                                                @update:model-value="onSlugInput"
                                                @blur="onSlugBlur"
                                            />
                                            <button
                                                type="button"
                                                class="grid size-8 shrink-0 place-items-center rounded-lg border border-[#E6E1EE] bg-white text-[#655F76] transition-colors hover:border-[#c9c3da] hover:bg-[#F6F3FB] hover:text-[#7C3AED]"
                                                aria-label="Copy permalink"
                                                :title="`Copy ${permalinkPreview}`"
                                                @click="copyPermalink"
                                            >
                                                <Link2 class="size-3.5" />
                                            </button>
                                        </div>
                                        <InputError :message="fieldErrors.slug" />
                                    </div>

                                    <span class="text-[12px] font-semibold text-[#6F6A80]">Author</span>
                                    <div class="flex min-w-0 items-center gap-2">
                                        <Avatar class="size-7 shrink-0 bg-[#EDE4FF] text-[10px] font-bold text-[#7C3AED]">
                                            <AvatarFallback class="bg-transparent text-[10px] font-bold text-[#7C3AED]">{{ selectedAuthorInitials }}</AvatarFallback>
                                        </Avatar>
                                        <div class="min-w-0 w-full flex-1 [&>div]:w-full">
                                            <Select
                                                :model-value="selectedAuthorId"
                                                :options="authorOptions"
                                                size="sm"
                                                class="h-8 w-full min-w-0 rounded-lg border-[#E6E1EE] px-2 text-[12px] shadow-none focus-visible:border-[#b5a4e8] focus-visible:ring-0 focus-visible:ring-offset-0"
                                                content-class="z-[80]"
                                                aria-label="Author"
                                                placeholder="Select author"
                                                :disabled="saving || authorsLoading || authorOptions.length === 0"
                                                @update:model-value="onAuthorChange"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div class="space-y-2 rounded-xl border border-[#EEEBF4] bg-[#FBF9FF] px-3 py-3">
                                    <label class="flex items-start justify-between gap-3 text-[13px] text-[#3A3550]">
                                        <span>
                                            <span class="block font-semibold text-[#1B1730]">Stick to top</span>
                                            <span class="mt-0.5 block text-[12px] leading-4 text-[#655F76]">Pin this {{ typeSingularLower }} above others on listing pages.</span>
                                        </span>
                                        <button
                                            type="button"
                                            class="relative mt-0.5 h-[22px] w-10 shrink-0 rounded-full transition"
                                            :class="sticky ? 'bg-[#7C3AED]' : 'bg-[#D9D5E5]'"
                                            role="switch"
                                            aria-label="Stick to top"
                                            :aria-checked="sticky"
                                            :disabled="saving"
                                            @click="toggleSticky"
                                        >
                                            <span class="absolute top-[2px] size-[18px] rounded-full bg-white shadow-sm transition-all" :class="sticky ? 'left-[20px]' : 'left-[2px]'" />
                                        </button>
                                    </label>
                                    <label class="flex items-start justify-between gap-3 border-t border-[#EEEBF4] pt-3 text-[13px] text-[#3A3550]">
                                        <span>
                                            <span class="block font-semibold text-[#1B1730]">Allow comments</span>
                                            <span class="mt-0.5 block text-[12px] leading-4 text-[#655F76]">Readers can leave comments on this {{ typeSingularLower }}.</span>
                                        </span>
                                        <button
                                            type="button"
                                            class="relative mt-0.5 h-[22px] w-10 shrink-0 rounded-full transition"
                                            :class="comments ? 'bg-[#7C3AED]' : 'bg-[#D9D5E5]'"
                                            role="switch"
                                            aria-label="Allow comments"
                                            :aria-checked="comments"
                                            :disabled="saving"
                                            @click="toggleComments"
                                        >
                                            <span class="absolute top-[2px] size-[18px] rounded-full bg-white shadow-sm transition-all" :class="comments ? 'left-[20px]' : 'left-[2px]'" />
                                        </button>
                                    </label>
                                </div>
                            </div>
                        </section>

                        <section>
                            <button class="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold" @click="toggleSection('categories')">
                                Categories
                                <ChevronDown class="ml-auto size-4 text-[#655F76] transition" :class="openSections.categories ? 'rotate-180' : ''" />
                            </button>
                            <div v-if="openSections.categories" class="px-4 pb-4">
                                <p class="mb-3 text-[12px] leading-4 text-[#655F76]">Organize this {{ typeSingularLower }} so readers can browse related content.</p>
                                <ContentTaxonomySection
                                    v-if="selectedType"
                                    v-model="form.terms"
                                    :content-type="selectedType"
                                    scope="hierarchical"
                                    variant="inspector"
                                    :disabled="saving"
                                    @update:model-value="markDirty"
                                />
                                <p v-else class="text-[12px] text-[#655F76]">Select a content type first.</p>
                            </div>
                        </section>

                        <section>
                            <button class="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold" @click="toggleSection('tags')">
                                Tags
                                <ChevronDown class="ml-auto size-4 text-[#655F76] transition" :class="openSections.tags ? 'rotate-180' : ''" />
                            </button>
                            <div v-if="openSections.tags" class="px-4 pb-4">
                                <p class="mb-3 text-[12px] leading-4 text-[#655F76]">Add keywords to help people find this {{ typeSingularLower }}.</p>
                                <ContentTaxonomySection
                                    v-if="selectedType"
                                    v-model="form.terms"
                                    :content-type="selectedType"
                                    scope="flat"
                                    variant="inspector"
                                    :disabled="saving"
                                    @update:model-value="markDirty"
                                />
                            </div>
                        </section>

                        <section>
                            <button class="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold" @click="toggleSection('featured')">
                                Featured Image
                                <ChevronDown class="ml-auto size-4 text-[#655F76] transition" :class="openSections.featured ? 'rotate-180' : ''" />
                            </button>
                            <div v-if="openSections.featured" class="px-4 pb-4">
                                <div v-if="featuredImage" class="overflow-hidden rounded-xl border border-[#E6E1EE] bg-[#F8F6FC]">
                                    <img
                                        :src="mediaFileUrl(featuredImage.id)"
                                        :alt="featuredImage.title || 'Featured image'"
                                        class="max-h-44 w-full object-cover"
                                    />
                                    <div class="flex items-center gap-2 px-3 py-2.5">
                                        <p class="min-w-0 flex-1 truncate text-[12px] font-medium text-[#1B1730]">{{ featuredImage.title || 'Featured image' }}</p>
                                        <button
                                            type="button"
                                            class="h-7 rounded-md border border-[#DDD6EE] bg-white px-2.5 text-[11px] font-semibold text-[#4B445F] hover:bg-[#F6F3FB]"
                                            @click="pickerOpen = true"
                                        >
                                            Replace
                                        </button>
                                        <button
                                            type="button"
                                            class="h-7 rounded-md px-2 text-[11px] font-semibold text-[#B42318] hover:bg-[#FDECEC]"
                                            @click="removeFeaturedImage"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                                <button
                                    v-else
                                    type="button"
                                    class="flex w-full flex-col items-center rounded-xl border border-dashed border-[#D9CBEF] bg-[#FBF9FF] px-4 py-7 text-center hover:border-[#C4B5FD]"
                                    @click="pickerOpen = true"
                                >
                                    <span class="mb-2 grid size-10 place-items-center text-[#A78BFA]">
                                        <ImageIcon class="size-7" />
                                    </span>
                                    <span class="text-[13px] font-semibold text-[#1B1730]">Set featured image</span>
                                    <span class="mt-3 inline-flex h-8 items-center rounded-lg border border-[#DDD6EE] bg-white px-3 text-[12px] font-semibold text-[#4B445F]">
                                        Choose Image
                                    </span>
                                </button>
                            </div>
                        </section>

                        <section>
                            <button class="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold" @click="toggleSection('excerpt')">
                                Excerpt
                                <ChevronDown class="ml-auto size-4 text-[#655F76] transition" :class="openSections.excerpt ? 'rotate-180' : ''" />
                            </button>
                            <div v-if="openSections.excerpt" class="px-4 pb-4">
                                <label class="mb-1.5 block text-[12px] font-semibold text-[#6F6A80]" for="content-excerpt">Write an excerpt (optional)</label>
                                <textarea
                                    id="content-excerpt"
                                    v-model="form.excerpt"
                                    rows="4"
                                    maxlength="500"
                                    class="w-full resize-none rounded-lg border border-[#E6E1EE] bg-white px-3 py-2 text-[13px] leading-5 text-[#1B1730] outline-none transition-colors placeholder:text-[#655F76] hover:border-[#c9c3da] focus:border-[#b5a4e8] focus:ring-0"
                                    placeholder="A short summary shown on archives and search results…"
                                    @update:model-value="markDirty"
                                />
                                <div class="mt-1.5 flex items-start justify-between gap-3">
                                    <p class="text-[11px] leading-4 text-[#655F76]">Excerpts are optional hand-crafted summaries of your content.</p>
                                    <span class="shrink-0 text-[11px] tabular-nums text-[#655F76]">{{ (form.excerpt || '').length }}/500</span>
                                </div>
                                <InputError :message="fieldErrors.excerpt" />
                            </div>
                        </section>

                        <section>
                            <button class="flex h-11 w-full items-center px-4 text-left text-[14px] font-bold" @click="toggleSection('discussion')">
                                Discussion
                                <ChevronDown class="ml-auto size-4 text-[#655F76] transition" :class="openSections.discussion ? 'rotate-180' : ''" />
                            </button>
                            <div v-if="openSections.discussion" class="px-4 pb-4">
                                <div class="rounded-xl border border-[#EEEBF4] bg-[#FBF9FF] px-3 py-3">
                                    <label class="flex items-start justify-between gap-3 text-[13px] text-[#3A3550]">
                                        <span>
                                            <span class="block font-semibold text-[#1B1730]">Allow comments</span>
                                            <span class="mt-0.5 block text-[12px] leading-4 text-[#655F76]">Readers can leave comments on this {{ typeSingularLower }}.</span>
                                        </span>
                                        <button
                                            type="button"
                                            class="relative mt-0.5 h-[22px] w-10 shrink-0 rounded-full transition"
                                            :class="comments ? 'bg-[#7C3AED]' : 'bg-[#D9D5E5]'"
                                            role="switch"
                                            aria-label="Allow comments"
                                            :aria-checked="comments"
                                            :disabled="saving"
                                            @click="toggleComments"
                                        >
                                            <span class="absolute top-[2px] size-[18px] rounded-full bg-white shadow-sm transition-all" :class="comments ? 'left-[20px]' : 'left-[2px]'" />
                                        </button>
                                    </label>
                                </div>
                            </div>
                        </section>
                    </div>
                    </div>
                </aside>
            </div>

            <MediaPicker :open="pickerOpen" :multiple="false" :selected="form.media" initial-category="image" @update:open="pickerOpen = $event" @confirm="onFeaturedConfirm" />
            <MediaPicker
                :open="imagePickerOpen"
                :multiple="false"
                :selected="imagePickerSelected"
                initial-category="image"
                @update:open="imagePickerOpen = $event"
                @confirm="onImageConfirm"
            />

            <div
                v-if="blockPickerOpen"
                class="fixed inset-0 z-50 flex items-center justify-center bg-[#1b1730]/25 px-4"
                @click.self="blockPickerOpen = false"
            >
                <div class="w-full max-w-[420px] rounded-2xl bg-white p-4 shadow-[0_24px_60px_rgba(20,16,40,0.22)]">
                    <div class="mb-3 flex items-center justify-between">
                        <h3 class="text-[16px] font-bold text-[#1B1730]">Add a block</h3>
                        <button type="button" class="grid size-8 place-items-center rounded-md text-[#655F76] hover:bg-[#F6F3FB]" aria-label="Close" @click="blockPickerOpen = false">
                            <X class="size-4" />
                        </button>
                    </div>
                    <label class="relative mb-4 block">
                        <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#757575]" />
                        <input
                            v-model="blockPickerSearch"
                            class="h-10 w-full rounded-lg border-0 bg-[#f0f0f0] pl-9 pr-3 text-[13px] outline-none ring-0 placeholder:text-[#757575] focus:bg-white focus:shadow-[0_0_0_1px_#7C3AED]"
                            placeholder="Search blocks"
                        />
                    </label>
                    <div class="grid max-h-[360px] grid-cols-3 gap-1 overflow-y-auto">
                        <button
                            v-for="item in pickerBlocks"
                            :key="item.id"
                            type="button"
                            class="flex h-[88px] flex-col items-center justify-center gap-2 rounded-lg text-[12px] text-[#1e1e1e] hover:bg-[#f6f3ff] hover:text-[#6D28D9]"
                            @click="pickBlockFromPicker(item.type)"
                        >
                            <component :is="item.icon" class="size-6 stroke-[1.5]" />
                            {{ item.label }}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </component>
</template>

<style>
.editor-pane-scroll {
    scrollbar-width: thin;
    scrollbar-color: rgb(24 24 24 / 22%) transparent;
}

.editor-pane-scroll::-webkit-scrollbar {
    width: 4px;
}

.editor-pane-scroll::-webkit-scrollbar-track {
    background: transparent;
}

.editor-pane-scroll::-webkit-scrollbar-thumb {
    border-radius: 999px;
    background: rgb(24 24 24 / 18%);
}

.editor-pane-scroll::-webkit-scrollbar-thumb:hover {
    background: rgb(24 24 24 / 32%);
}

.editor-pane-scroll::-webkit-scrollbar-corner {
    background: transparent;
}
</style>
