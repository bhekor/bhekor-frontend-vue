<script setup lang="ts">
import BackgroundImage from '@/components/builder/editor/settings/BackgroundImage.vue';
import BackgroundLayer from '@/components/builder/editor/settings/BackgroundLayer.vue';
import SchemaDrivenSettings from '@/components/builder/editor/settings/SchemaDrivenSettings.vue';
import StyleField from '@/components/builder/editor/settings/StyleField.vue';
import MediaPicker from '@/components/media/MediaPicker.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { useDesignSystem } from '@/composables/useDesignSystem';
import { apiData } from '@/lib/api';
import { mediaFileUrl } from '@/lib/media-api';
import { listMenuLocations, listMenus } from '@/lib/navigation-api';
import { notifyApiError } from '@/shared/notifications';
import type { BuilderWidget } from '@/types/builder';
import type { BuilderBinding, BuilderElement, BuilderStyleMap, BuilderViewport } from '@/types/builder-document';
import type { MenuLocationAssignment, NavigationMenu } from '@/types/navigation';
import {
    AlignLeft,
    BookmarkPlus,
    Box,
    ChevronDown,
    Code2,
    Columns2,
    Copy,
    Eye,
    EyeOff,
    GalleryHorizontal,
    Grid2X2,
    Image as ImageIcon,
    Info,
    Layers,
    List,
    MapPin,
    Minus,
    Monitor,
    MousePointer2,
    MoveVertical,
    Music,
    Navigation,
    PanelTop,
    Puzzle,
    Quote,
    Search,
    Smartphone,
    Star,
    Tablet,
    Trash2,
    Type,
    Video,
} from 'lucide-vue-next';
import InlineText from './settings/InlineText.vue';

import type { ContentMediaAssociation } from '@/types/media';
import { computed, ref } from 'vue';

const props = defineProps<{
    isRoot: boolean;
    canSave: boolean;
    tab: 'content' | 'style' | 'advanced';
    element: BuilderElement | null;
    viewport: BuilderViewport;
    disabled?: boolean;
    widgets?: BuilderWidget[];
    resolveStyle: (
        element: BuilderElement,
        group: keyof BuilderStyleMap,
        key: string,
        breakpoint: BuilderViewport,
    ) => { value: unknown; inherited: boolean };
}>();

const emit = defineEmits<{
    saveComponent: [];
    binding: [key: string, binding?: BuilderBinding];
    updateSettings: [patch: Record<string, unknown>];
    updateStyle: [group: keyof BuilderStyleMap, patch: Record<string, unknown>];
    clearStyle: [group: keyof BuilderStyleMap, key: string];
    duplicate: [];
    remove: [];
}>();

const pickerOpen = ref(false);
const galleryPickerOpen = ref(false);
const { typographyOptions, refresh } = useDesignSystem();
void refresh();

const mediaSelected = computed<ContentMediaAssociation[]>(() => {
    const id = props.element?.settings?.media_id;
    if (typeof id !== 'string' || !id) {
        return [];
    }
    return [{ id, role: 'attachment', sort_order: 0 }];
});

const gallerySelected = computed<ContentMediaAssociation[]>(() => {
    const ids = props.element?.settings?.media_ids;
    if (!Array.isArray(ids)) {
        return [];
    }
    return ids.filter((id): id is string => typeof id === 'string' && id !== '').map((id, index) => ({ id, role: 'attachment', sort_order: index }));
});

const listItemsText = computed(() => {
    const items = props.element?.settings?.items;
    if (!Array.isArray(items)) {
        return '';
    }
    return items.map((item) => String(item)).join('\n');
});

function styleValue(group: keyof BuilderStyleMap, key: string) {
    if (!props.element) {
        return { value: undefined, inherited: false };
    }
    return props.resolveStyle(props.element, group, key, props.viewport);
}

function onStyleChange(group: keyof BuilderStyleMap, key: string, value: string) {
    emit('updateStyle', group, { [key]: value });
}

function onMediaConfirm(items: ContentMediaAssociation[]) {
    const item = items[0];
    if (!item) {
        emit('updateSettings', { media_id: null, src: '' });
        return;
    }
    emit('updateSettings', {
        media_id: item.id,
        src: '',
        alt: props.element?.settings?.alt || item.title || '',
    });
}

function onGalleryConfirm(items: ContentMediaAssociation[]) {
    emit('updateSettings', {
        media_ids: items.map((item) => item.id),
    });
}

function applyTypographyPreset(preset: string) {
    emit('updateSettings', { typography_preset: preset || null });
}
function updateListItems(value: string | number) {
    const items = String(value)
        .split('\n')
        .map((line) => line.trimEnd())
        .filter((line, index, all) => !(line === '' && index === all.length - 1));
    emit('updateSettings', { items });
}

const selectedWidget = computed(() => {
    if (!props.element || !props.widgets) {
        return null;
    }
    return props.widgets.find((widget) => widget.type === props.element?.type) ?? null;
});

const schemaDrivenSchema = computed(() => {
    const schema = selectedWidget.value?.settings_schema;
    return schema && typeof schema === 'object' ? (schema as Record<string, unknown>) : {};
});

const { canDevelopThemes } = useCmsPermissions();
const fields: Record<keyof BuilderStyleMap, string[]> = {
    typography: ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'letterSpacing', 'textAlign', 'textTransform', 'color'],
    background: ['color', 'image', 'size', 'position', 'repeat'],
    spacing: ['margin', 'padding'],
    border: ['color', 'width', 'style', 'radius'],
    sizing: ['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'objectFit', 'objectPosition', 'aspectRatio'],
    layout: ['display', 'flexDirection', 'justifyContent', 'alignItems', 'gap', 'columnGap', 'rowGap', 'gridTemplateColumns'],
    effects: ['boxShadow', 'opacity', 'transform', 'animation'],
    position: ['position', 'top', 'right', 'bottom', 'left', 'zIndex'],
};

const widgetIcons: Record<string, typeof Type> = {
    heading: Type,
    text: AlignLeft,
    button: MousePointer2,
    container: Box,
    grid: Grid2X2,
    icon: Star,
    image: ImageIcon,
    video: Video,
    audio: Music,
    map: MapPin,
    gallery: GalleryHorizontal,
    alert: Info,
    list: List,
    quote: Quote,
    search: Search,
    embed: Code2,
    template_part: PanelTop,
    navigation: Navigation,
    divider: Minus,
    spacer: MoveVertical,
};
const kind = computed(() => props.element?.type.replace(/^core\./, '') ?? '');
const section = computed(() => kind.value === 'container' && props.element?.settings?.tag === 'section');
const name = computed(() => (props.isRoot ? 'Page' : section.value ? 'Section' : (selectedWidget.value?.name ?? kind.value)));
const layout = computed(() => ['container', 'grid', 'gallery'].includes(kind.value));
const showText = computed(() => !['image', 'video', 'audio', 'map', 'gallery', 'embed', 'divider', 'spacer', 'icon'].includes(kind.value));
const labels: Record<string, string> = {
    fontFamily: 'Font family',
    fontWeight: 'Weight',
    fontSize: 'Size',
    textAlign: 'Alignment',
    textTransform: 'Case',
    color: 'Text color',
    gridTemplateColumns: 'Tracks',
    justifyContent: 'Justify',
    alignItems: 'Align',
    flexDirection: 'Direction',
    objectPosition: 'Position',
    objectFit: 'Fit',
    boxShadow: 'Shadow',
    zIndex: 'Z-index',
};
function fieldLabel(group: string, key: string) {
    if (key === 'color' && group !== 'typography') return 'Color';
    if (key === 'color' && kind.value === 'icon') return 'Icon color';
    return labels[key] ?? key.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase()).replace(/^./, (c) => c.toUpperCase());
}
type Group = keyof BuilderStyleMap;
const panels = computed(() => {
    const list: { title: string; group: Group; keys: string[]; expanded: boolean }[] = [];
    function add(title: string, group: Group, keys = fields[group], expanded = false) {
        list.push({ title, group, keys, expanded });
    }
    if (props.tab === 'advanced') {
        const mode = styleValue('position', 'position').value;
        add('Positioning', 'position', mode && mode !== 'static' ? fields.position : ['position', 'zIndex'], true);
        add('Motion & effects', 'effects', ['animation', 'opacity', 'transform'], true);
        return list;
    }
    if (layout.value) {
        const display = styleValue('layout', 'display').value ?? (kind.value === 'container' ? 'block' : 'grid');
        const keys = ['display'];
        if (String(display).includes('flex')) keys.push('flexDirection');
        if (String(display).includes('grid')) keys.push('gridTemplateColumns');
        if (/grid|flex/.test(String(display))) keys.push('justifyContent', 'alignItems', 'gap', 'columnGap', 'rowGap');
        add('Layout', 'layout', keys, true);
    }
    if (showText.value)
        add(
            'Typography',
            'typography',
            ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'letterSpacing', 'textAlign', 'textTransform'],
            !layout.value,
        );
    if (showText.value || kind.value === 'icon') add('Color', 'typography', ['color'], !layout.value);
    const media = kind.value === 'image' || (kind.value === 'video' && props.element?.settings?.provider === 'self');
    add(
        'Dimensions',
        'sizing',
        fields.sizing.filter(
            (k) => media || (kind.value === 'video' && k === 'aspectRatio') || !['objectFit', 'objectPosition', 'aspectRatio'].includes(k),
        ),
        !showText.value && !layout.value,
    );
    const image = styleValue('background', 'image').value;
    add('Background', 'background', image && image !== 'none' ? fields.background : ['color', 'image']);
    add('Spacing', 'spacing', fields.spacing, true);
    add('Border', 'border', ['style', 'width', 'color', 'radius']);
    add('Shadow', 'effects', ['boxShadow']);
    return list;
});
const menus = ref<NavigationMenu[]>([]);
const locations = ref<MenuLocationAssignment[]>([]);
if (props.element?.type === 'core.navigation') {
    void listMenus({ per_page: 100 })
        .then((r) => (menus.value = r.items))
        .catch(() => {});
    void listMenuLocations()
        .then((r) => (locations.value = r))
        .catch(() => {});
}
const posterOpen = ref(false);
const posterSelected = computed<ContentMediaAssociation[]>(() =>
    props.element?.settings?.poster_media_id ? [{ id: String(props.element.settings.poster_media_id), role: 'attachment', sort_order: 0 }] : [],
);
const styleGroups = Object.keys(fields) as (keyof BuilderStyleMap)[];
const hidden = computed(() => styleValue('layout', 'display').value === 'none');
const beforeHide = ref<Partial<Record<BuilderViewport, string>>>({});
function toggleVisibility() {
    const display = styleValue('layout', 'display');
    if (!hidden.value) {
        beforeHide.value[props.viewport] = display.inherited ? undefined : (display.value as string | undefined);
        onStyleChange('layout', 'display', 'none');
    } else {
        const previous = beforeHide.value[props.viewport];
        if (previous || display.inherited)
            onStyleChange('layout', 'display', previous ?? (kind.value === 'grid' || kind.value === 'gallery' ? 'grid' : 'block'));
        else emit('clearStyle', 'layout', 'display');
    }
}
const css = ref('');
const cssError = ref('');
function applyCss() {
    const changes = [];
    for (const entry of css.value.split(';').filter((line) => line.trim())) {
        const split = entry.indexOf(':');
        const name = entry.slice(0, split).trim();
        const value = entry.slice(split + 1).trim();
        let found = false;
        for (const group of styleGroups) {
            const key = fields[group].find((k) => {
                const prefix = ['background', 'border'].includes(group) ? group + '-' : '';
                return prefix + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) === name;
            });
            if (key && split > 0 && value) {
                changes.push({ group, key, value });
                found = true;
                break;
            }
        }
        if (!found) {
            cssError.value = 'Unsupported declaration: ' + entry;
            return;
        }
    }
    for (const change of changes) onStyleChange(change.group, change.key, change.value);
    cssError.value = '';
    css.value = '';
}
const source = ref('content.current');
const path = ref('');
const target = ref('');
const bindable = computed(() =>
    Object.keys(props.element?.settings ?? {}).filter(
        (key) =>
            typeof props.element?.settings?.[key] === 'string' &&
            !['markup', 'approval', 'media_id', 'menu_id', 'content_id', 'poster_media_id', 'typography_preset', 'tag'].includes(key),
    ),
);
function bind() {
    if (!target.value || !path.value) return;
    emit('binding', target.value, { source: source.value, path: path.value, fallback: String(props.element?.settings?.[target.value] ?? '') });
    path.value = '';
}
const markup = ref(String(props.element?.settings?.markup ?? ''));
async function approve() {
    const id = props.element?.id;
    const value = markup.value.trim();
    try {
        const { data } = await apiData<{ approval: string }>('/api/v1/builder/approve-embed', {
            method: 'POST',
            body: JSON.stringify({ markup: value }),
        });
        if (props.element?.id === id && !props.disabled) emit('updateSettings', { markup: value, approval: data.approval });
    } catch (err) {
        notifyApiError(err, { fallback: 'Could not approve embed.' });
    }
}
</script>

<template>
    <div class="inspector">
        <div v-if="!element" class="p-6 text-center text-xs text-slate-500">Select an element on the canvas to edit it.</div>
        <template v-else>
            <header class="selection">
                <span class="widget-icon"><component :is="isRoot ? Layers : section ? Columns2 : (widgetIcons[kind] ?? Puzzle)" /></span>
                <strong class="min-w-0 flex-1 truncate" :title="name">{{ name }}</strong>
                <span v-if="tab !== 'content'" class="device" :title="'Editing ' + viewport"
                    ><component :is="{ desktop: Monitor, tablet: Tablet, mobile: Smartphone }[viewport]"
                /></span>
                <template v-if="!disabled">
                    <button v-if="canSave" title="Save as reusable component" aria-label="Save as reusable component" @click="emit('saveComponent')">
                        <BookmarkPlus />
                    </button>
                    <template v-if="!isRoot"
                        ><button title="Duplicate" aria-label="Duplicate" @click="emit('duplicate')"><Copy /></button
                        ><button class="delete" title="Delete" aria-label="Delete" @click="emit('remove')"><Trash2 /></button
                    ></template>
                </template>
            </header>
            <div :key="tab" class="panel-body">
                <template v-if="tab !== 'content'">
                    <details v-for="panel in panels" :key="panel.title" :open="panel.expanded">
                        <summary><ChevronDown />{{ panel.title }}</summary>
                        <div class="controls">
                            <template v-for="key in panel.keys" :key="viewport + key">
                                <BackgroundImage
                                    v-if="panel.group === 'background' && key === 'image'"
                                    v-bind="styleValue('background', 'image')"
                                    :viewport="viewport"
                                    :disabled="disabled"
                                    @change="(image) => emit('updateStyle', 'background', { image })"
                                    @clear="emit('clearStyle', 'background', 'image')"
                                />
                                <StyleField
                                    v-else
                                    :group="panel.group"
                                    :style-key="key"
                                    :label="fieldLabel(panel.group, key)"
                                    :video-size="kind === 'video' && panel.group === 'sizing'"
                                    v-bind="styleValue(panel.group, key)"
                                    :viewport="viewport"
                                    :disabled="disabled"
                                    @change="onStyleChange"
                                    @clear="(g, k) => emit('clearStyle', g, k)"
                                />
                            </template>
                            <template v-if="panel.group === 'background'">
                                <BackgroundLayer
                                    v-for="layer in ['gradient', 'overlay'] as const"
                                    :key="viewport + layer"
                                    :layer="layer"
                                    v-bind="styleValue('background', layer)"
                                    :viewport="viewport"
                                    :disabled="disabled"
                                    @change="value => emit('updateStyle', 'background', { [layer]: value })"
                                    @clear="emit('clearStyle', 'background', layer)"
                                />
                            </template>
                            <p v-if="kind === 'video' && panel.group === 'sizing'" class="help">
                                100% fills the parent container. Reset height to let the aspect ratio determine it.
                            </p>
                        </div>
                    </details>
                    <template v-if="tab === 'advanced'">
                        <details open>
                            <summary><ChevronDown />Responsive visibility</summary>
                            <div class="controls">
                                <StyleField
                                    group="layout"
                                    style-key="display"
                                    label="Display"
                                    v-bind="styleValue('layout', 'display')"
                                    :viewport="viewport"
                                    :disabled="disabled"
                                    @change="onStyleChange"
                                    @clear="(g, k) => emit('clearStyle', g, k)"
                                />
                                <button class="visibility" :disabled="disabled" @click="toggleVisibility">
                                    <component :is="hidden ? Eye : EyeOff" class="size-4" /> {{ hidden ? 'Show' : 'Hide' }} on {{ viewport }}
                                </button>
                                <p class="help">
                                    {{
                                        viewport === 'mobile'
                                            ? 'Changes apply to mobile only.'
                                            : 'Smaller screens inherit this setting unless overridden.'
                                    }}
                                </p>
                            </div>
                        </details>
                        <details>
                            <summary><ChevronDown />Custom CSS</summary>
                            <div class="controls">
                                <Textarea
                                    v-model="css"
                                    aria-label="CSS declarations"
                                    class="min-h-28 font-mono"
                                    placeholder="color: #6438dd; padding: 20px;"
                                    :disabled="disabled"
                                />
                                <p class="help">Enter supported CSS declarations for this element on {{ viewport }}.</p>
                                <p v-if="cssError" class="text-xs text-red-600">{{ cssError }}</p>
                                <Button :disabled="disabled || !css.trim()" size="sm" @click="applyCss">Apply CSS</Button>
                            </div>
                        </details>
                    </template>
                </template>
                <template v-else>
                    <details open>
                        <summary>
                            <ChevronDown />{{ layout ? 'Structure' : kind === 'image' || kind === 'video' || kind === 'audio' ? 'Media' : 'Content' }}
                        </summary>
                        <div class="controls content">
                            <section v-if="element.type === 'core.embed'" class="space-y-2">
                                <template v-if="canDevelopThemes"
                                    ><Label>Sandboxed HTML and JavaScript</Label
                                    ><Textarea v-model="markup" class="min-h-48 font-mono" :disabled="disabled" /><Button
                                        :disabled="disabled || !markup.trim()"
                                        @click="approve"
                                        >Approve and apply</Button
                                    ></template
                                >
                                <p v-else>Theme developer access required.</p>
                            </section>
                            <section v-else-if="element.type === 'core.audio' || element.type === 'core.map'">
                                <Label>{{ element.type === 'core.map' ? 'Map address' : 'Audio URL' }}</Label>
                                <Input
                                    :disabled="disabled"
                                    :model-value="String(element.settings?.[element.type === 'core.map' ? 'address' : 'src'] ?? '')"
                                    @update:model-value="emit('updateSettings', { [element.type === 'core.map' ? 'address' : 'src']: $event })"
                                />
                            </section>
                            <section v-else-if="element.type === 'core.container'" class="space-y-3">
                                <div class="space-y-1">
                                    <Label class="text-xs">HTML tag</Label>
                                    <select
                                        aria-label="HTML tag"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.tag ?? 'div')"
                                        @change="emit('updateSettings', { tag: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option
                                            v-for="tag in ['div', 'section', 'article', 'aside', 'header', 'footer', 'main', 'nav']"
                                            :key="tag"
                                            :value="tag"
                                        >
                                            {{ tag }}
                                        </option>
                                    </select>
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.grid'" class="space-y-3">
                                <div class="space-y-1">
                                    <Label class="text-xs">Columns</Label>
                                    <Input
                                        aria-label="Columns"
                                        class="h-8"
                                        type="number"
                                        min="1"
                                        max="12"
                                        :model-value="Number(element.settings?.columns ?? 3)"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { columns: Number($event) || 1 })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Tablet columns</Label>
                                    <Input
                                        aria-label="Tablet columns"
                                        class="h-8"
                                        type="number"
                                        min="1"
                                        max="12"
                                        :model-value="Number(element.settings?.tablet_columns ?? 2)"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { tablet_columns: Number($event) || 1 })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Mobile columns</Label>
                                    <Input
                                        aria-label="Mobile columns"
                                        class="h-8"
                                        type="number"
                                        min="1"
                                        max="12"
                                        :model-value="Number(element.settings?.mobile_columns ?? 1)"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { mobile_columns: Number($event) || 1 })"
                                    />
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.spacer'">
                                <StyleField
                                    label="Height"
                                    group="sizing"
                                    style-key="height"
                                    :value="styleValue('sizing', 'height').value ?? element.settings?.height ?? '32px'"
                                    :disabled="disabled"
                                    :viewport="viewport"
                                    @change="onStyleChange"
                                    @clear="(g, k) => emit('clearStyle', g, k)"
                                />
                            </section>

                            <section v-else-if="element.type === 'core.divider'" class="space-y-3">
                                <StyleField
                                    v-for="key in ['style', 'width', 'color']"
                                    :key="key"
                                    group="border"
                                    :style-key="key"
                                    :label="key === 'width' ? 'Thickness' : key === 'style' ? 'Line style' : 'Color'"
                                    :value="styleValue('border', key).value ?? element.settings?.[key === 'width' ? 'thickness' : key]"
                                    :viewport="viewport"
                                    :disabled="disabled"
                                    @change="onStyleChange"
                                    @clear="(g, k) => emit('clearStyle', g, k)"
                                />
                            </section>

                            <section v-else-if="element.type === 'core.heading'" class="space-y-3">
                                <div class="space-y-1">
                                    <Label class="text-xs">Text</Label>
                                    <Input
                                        aria-label="Text"
                                        class="h-8"
                                        :model-value="String(element.settings?.text ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { text: String($event) })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Heading level</Label>
                                    <select
                                        aria-label="Heading level"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="Number(element.settings?.level ?? 2)"
                                        @change="emit('updateSettings', { level: Number(($event.target as HTMLSelectElement).value) })"
                                    >
                                        <option v-for="level in [1, 2, 3, 4, 5, 6]" :key="level" :value="level">H{{ level }}</option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Typography preset</Label>
                                    <select
                                        aria-label="Typography preset"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.typography_preset ?? '')"
                                        @change="applyTypographyPreset(($event.target as HTMLSelectElement).value)"
                                    >
                                        <option value="">None</option>
                                        <option
                                            v-for="opt in typographyOptions().filter((o) => /^typography\.(h[1-6]|body|small)$/.test(o.path))"
                                            :key="opt.path"
                                            :value="opt.path.replace('typography.', '')"
                                        >
                                            {{ opt.label }}
                                        </option>
                                    </select>
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.text'" class="space-y-3">
                                <div class="space-y-1">
                                    <InlineText
                                        :text="String(element.settings?.text ?? '')"
                                        :inlines="element.settings?.inlines"
                                        :disabled="disabled"
                                        @update="emit('updateSettings', $event)"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Typography preset</Label>
                                    <select
                                        aria-label="Typography preset"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.typography_preset ?? '')"
                                        @change="applyTypographyPreset(($event.target as HTMLSelectElement).value)"
                                    >
                                        <option value="">None</option>
                                        <option value="body">Body</option>
                                        <option value="small">Small</option>
                                    </select>
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.image'" class="space-y-3">
                                <div class="space-y-2">
                                    <Label class="text-xs">Media</Label>
                                    <button class="media-tile" :disabled="disabled" @click="pickerOpen = true" aria-label="Choose image">
                                        <img
                                            v-if="element.settings?.media_id"
                                            :src="mediaFileUrl(String(element.settings.media_id))"
                                            alt="Selected image"
                                        />
                                        <template v-else><ImageIcon class="size-6" />Choose from library</template>
                                    </button>
                                    <Button
                                        size="sm"
                                        v-if="element.settings?.media_id"
                                        variant="outline"
                                        :disabled="disabled"
                                        @click="pickerOpen = true"
                                        >{{ element.settings?.media_id ? 'Replace image' : 'Choose image' }}</Button
                                    ><button
                                        v-if="element.settings?.media_id"
                                        :disabled="disabled"
                                        class="ml-3 text-xs text-red-600"
                                        @click="onMediaConfirm([])"
                                    >
                                        Remove
                                    </button>
                                    <MediaPicker
                                        :open="pickerOpen"
                                        :multiple="false"
                                        :selected="mediaSelected"
                                        @update:open="pickerOpen = $event"
                                        @confirm="onMediaConfirm"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Source URL (optional)</Label>
                                    <Input
                                        aria-label="Source URL (optional)"
                                        class="h-8"
                                        :model-value="String(element.settings?.src ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { src: String($event), media_id: null })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Alt text</Label>
                                    <Input
                                        aria-label="Alt text"
                                        class="h-8"
                                        :model-value="String(element.settings?.alt ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { alt: String($event) })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Caption</Label>
                                    <Input
                                        aria-label="Caption"
                                        class="h-8"
                                        :model-value="String(element.settings?.caption ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { caption: String($event) })"
                                    />
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.navigation'" class="space-y-3">
                                <div class="space-y-1">
                                    <Label class="text-xs">Menu location</Label>
                                    <select
                                        aria-label="Menu location"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.location ?? 'primary')"
                                        @change="emit('updateSettings', { location: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option
                                            v-for="location in locations.filter((l) => !['primary', 'footer', 'mobile', 'secondary'].includes(l.key))"
                                            :key="location.key"
                                            :value="location.key"
                                        >
                                            {{ location.label }}
                                        </option>
                                        <option value="primary">Primary</option>
                                        <option value="footer">Footer</option>
                                        <option value="mobile">Mobile</option>
                                        <option value="secondary">Secondary</option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label>Menu override</Label>
                                    <select
                                        aria-label="Menu override"
                                        :disabled="disabled"
                                        :value="element.settings?.menu_id ?? ''"
                                        @change="emit('updateSettings', { menu_id: ($event.target as HTMLSelectElement).value || null })"
                                    >
                                        <option value="">Use assigned menu</option>
                                        <option
                                            v-if="element.settings?.menu_id && !menus.some((menu) => menu.id === element?.settings?.menu_id)"
                                            :value="element.settings.menu_id"
                                        >
                                            Current menu
                                        </option>
                                        <option v-for="menu in menus" :key="menu.id" :value="menu.id">{{ menu.name }}</option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Orientation</Label>
                                    <select
                                        aria-label="Orientation"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.orientation ?? 'horizontal')"
                                        @change="emit('updateSettings', { orientation: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option value="horizontal">Horizontal</option>
                                        <option value="vertical">Vertical</option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Alignment</Label>
                                    <select
                                        aria-label="Alignment"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.align ?? 'start')"
                                        @change="emit('updateSettings', { align: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option value="start">Start</option>
                                        <option value="center">Center</option>
                                        <option value="end">End</option>
                                    </select>
                                </div>
                                <label class="flex items-center gap-2 text-xs">
                                    <input
                                        type="checkbox"
                                        class="size-4 rounded border"
                                        :checked="element.settings?.show_dropdowns !== false"
                                        :disabled="disabled"
                                        @change="emit('updateSettings', { show_dropdowns: ($event.target as HTMLInputElement).checked })"
                                    />
                                    Show nested submenus
                                </label>
                                <div class="space-y-1">
                                    <Label class="text-xs">Accessible label</Label>
                                    <Input
                                        aria-label="Accessible label"
                                        class="h-8"
                                        :model-value="String(element.settings?.aria_label ?? '')"
                                        :disabled="disabled"
                                        placeholder="Primary navigation"
                                        @update:model-value="emit('updateSettings', { aria_label: String($event) })"
                                    />
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.button'" class="space-y-3">
                                <div class="space-y-1">
                                    <Label class="text-xs">Label</Label>
                                    <Input
                                        aria-label="Label"
                                        class="h-8"
                                        :model-value="String(element.settings?.label ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { label: String($event) })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">URL</Label>
                                    <Input
                                        aria-label="URL"
                                        class="h-8"
                                        :model-value="String(element.settings?.href ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { href: String($event) })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Open link in</Label>
                                    <select
                                        aria-label="Open link in"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.target ?? '_self')"
                                        @change="emit('updateSettings', { target: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option value="_self">Same tab</option>
                                        <option value="_blank">New tab</option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Variant</Label>
                                    <select
                                        aria-label="Variant"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.variant ?? 'primary')"
                                        @change="emit('updateSettings', { variant: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option v-for="variant in ['primary', 'secondary', 'outline', 'text']" :key="variant" :value="variant">
                                            {{ variant.charAt(0).toUpperCase() + variant.slice(1) }}
                                        </option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Size</Label>
                                    <select
                                        aria-label="Size"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.size ?? 'md')"
                                        @change="emit('updateSettings', { size: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option v-for="size in ['sm', 'md', 'lg']" :key="size" :value="size">
                                            {{ size === 'sm' ? 'Small' : size === 'md' ? 'Medium' : 'Large' }}
                                        </option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Alignment</Label>
                                    <select
                                        aria-label="Alignment"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.align ?? 'left')"
                                        @change="emit('updateSettings', { align: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option v-for="align in ['left', 'center', 'right']" :key="align" :value="align">
                                            {{ align.charAt(0).toUpperCase() + align.slice(1) }}
                                        </option>
                                    </select>
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.icon'" class="space-y-3">
                                <div class="space-y-1">
                                    <Label class="text-xs">Icon</Label>
                                    <select
                                        aria-label="Icon"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.name ?? 'star')"
                                        @change="emit('updateSettings', { name: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option
                                            v-for="name in [
                                                'check',
                                                'close',
                                                'info',
                                                'warning',
                                                'star',
                                                'heart',
                                                'mail',
                                                'phone',
                                                'map',
                                                'arrow-right',
                                            ]"
                                            :key="name"
                                            :value="name"
                                        >
                                            {{ name }}
                                        </option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Accessible label</Label>
                                    <Input
                                        aria-label="Accessible label"
                                        class="h-8"
                                        :model-value="String(element.settings?.label ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { label: String($event) })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Size</Label>
                                    <Input
                                        aria-label="Size"
                                        class="h-8"
                                        :model-value="String(element.settings?.size ?? '24px')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { size: String($event) })"
                                    />
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.gallery'" class="space-y-3">
                                <div class="space-y-2">
                                    <Label class="text-xs">Images</Label>
                                    <div class="grid grid-cols-3 gap-1">
                                        <img
                                            v-for="item in gallerySelected"
                                            :key="item.id"
                                            class="aspect-square w-full rounded-md object-cover"
                                            :src="mediaFileUrl(item.id)"
                                            alt="Gallery image"
                                            loading="lazy"
                                        />
                                    </div>
                                    <p class="help">{{ gallerySelected.length }} selected</p>
                                    <Button size="sm" variant="outline" :disabled="disabled" @click="galleryPickerOpen = true">{{
                                        gallerySelected.length ? 'Edit gallery' : 'Choose images'
                                    }}</Button>
                                    <MediaPicker
                                        :open="galleryPickerOpen"
                                        :multiple="true"
                                        :selected="gallerySelected"
                                        @update:open="galleryPickerOpen = $event"
                                        @confirm="onGalleryConfirm"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Columns</Label>
                                    <Input
                                        aria-label="Columns"
                                        class="h-8"
                                        type="number"
                                        min="1"
                                        max="6"
                                        :model-value="Number(element.settings?.columns ?? 3)"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { columns: Number($event) || 1 })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label>Tablet columns</Label
                                    ><Input
                                        type="number"
                                        min="1"
                                        max="12"
                                        :disabled="disabled"
                                        :model-value="Number(element.settings?.tablet_columns ?? 2)"
                                        @update:model-value="emit('updateSettings', { tablet_columns: Number($event) || 1 })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label>Mobile columns</Label
                                    ><Input
                                        type="number"
                                        min="1"
                                        max="12"
                                        :disabled="disabled"
                                        :model-value="Number(element.settings?.mobile_columns ?? 1)"
                                        @update:model-value="emit('updateSettings', { mobile_columns: Number($event) || 1 })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label>Object fit</Label>
                                    <select
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.object_fit ?? 'cover')"
                                        @change="emit('updateSettings', { object_fit: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option v-for="fit in ['cover', 'contain', 'fill', 'none']" :key="fit" :value="fit">{{ fit }}</option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Aspect ratio</Label>
                                    <Input
                                        aria-label="Aspect ratio"
                                        class="h-8"
                                        :model-value="String(element.settings?.aspect_ratio ?? '1 / 1')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { aspect_ratio: String($event) })"
                                    />
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.video'" class="space-y-3">
                                <div class="space-y-1">
                                    <Label class="text-xs">Provider</Label>
                                    <select
                                        aria-label="Provider"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.provider ?? 'youtube')"
                                        @change="emit('updateSettings', { provider: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option value="youtube">YouTube</option>
                                        <option value="vimeo">Vimeo</option>
                                        <option value="self">Self-hosted URL</option>
                                    </select>
                                </div>
                                <div v-if="element.settings?.provider === 'self'" class="space-y-1">
                                    <Label>Poster image</Label>
                                    <Button size="sm" variant="outline" :disabled="disabled" @click="posterOpen = true">{{
                                        posterSelected.length ? 'Replace poster' : 'Choose poster'
                                    }}</Button>
                                    <button
                                        v-if="posterSelected.length"
                                        class="ml-2 text-xs text-red-600"
                                        :disabled="disabled"
                                        @click="emit('updateSettings', { poster_media_id: null })"
                                    >
                                        Remove
                                    </button>
                                    <MediaPicker
                                        :open="posterOpen"
                                        :multiple="false"
                                        :selected="posterSelected"
                                        @update:open="posterOpen = $event"
                                        @confirm="(items) => emit('updateSettings', { poster_media_id: items[0]?.id ?? null })"
                                    />
                                    <Label>Video URL</Label>
                                    <Input
                                        class="h-8"
                                        :model-value="String(element.settings?.src ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { src: String($event) })"
                                    />
                                </div>
                                <div v-else class="space-y-1">
                                    <Label class="text-xs">Video ID</Label>
                                    <Input
                                        aria-label="Video ID"
                                        class="h-8"
                                        :model-value="String(element.settings?.video_id ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { video_id: String($event) })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Title</Label>
                                    <Input
                                        aria-label="Title"
                                        class="h-8"
                                        :model-value="String(element.settings?.title ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { title: String($event) })"
                                    />
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.alert'" class="space-y-3">
                                <div class="space-y-1">
                                    <Label class="text-xs">Type</Label>
                                    <select
                                        aria-label="Type"
                                        class="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                                        :disabled="disabled"
                                        :value="String(element.settings?.type ?? 'info')"
                                        @change="emit('updateSettings', { type: ($event.target as HTMLSelectElement).value })"
                                    >
                                        <option v-for="t in ['info', 'success', 'warning', 'danger']" :key="t" :value="t">{{ t }}</option>
                                    </select>
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Title</Label>
                                    <Input
                                        aria-label="Title"
                                        class="h-8"
                                        :model-value="String(element.settings?.title ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { title: String($event) })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Message</Label>
                                    <Textarea
                                        aria-label="Message"
                                        :rows="3"
                                        :model-value="String(element.settings?.message ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { message: String($event) })"
                                    />
                                </div>
                                <label class="flex items-center gap-2 text-xs">
                                    <input
                                        type="checkbox"
                                        :checked="Boolean(element.settings?.dismissible)"
                                        :disabled="disabled"
                                        @change="
                                            emit('updateSettings', {
                                                dismissible: ($event.target as HTMLInputElement).checked,
                                            })
                                        "
                                    />
                                    Show close icon
                                </label>
                            </section>

                            <section v-else-if="element.type === 'core.list'" class="space-y-3">
                                <label class="flex items-center gap-2 text-xs">
                                    <input
                                        type="checkbox"
                                        :checked="Boolean(element.settings?.ordered)"
                                        :disabled="disabled"
                                        @change="emit('updateSettings', { ordered: ($event.target as HTMLInputElement).checked })"
                                    />
                                    Ordered list
                                </label>
                                <div class="space-y-1">
                                    <Label class="text-xs">Items (one per line)</Label>
                                    <Textarea
                                        aria-label="Items (one per line)"
                                        :rows="6"
                                        :model-value="listItemsText"
                                        :disabled="disabled"
                                        @update:model-value="updateListItems"
                                    />
                                </div>
                            </section>

                            <section v-else-if="element.type === 'core.quote'" class="space-y-3">
                                <div class="space-y-1">
                                    <Label class="text-xs">Quote</Label>
                                    <Textarea
                                        aria-label="Quote"
                                        :rows="4"
                                        :model-value="String(element.settings?.text ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { text: String($event) })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Attribution</Label>
                                    <Input
                                        aria-label="Attribution"
                                        class="h-8"
                                        :model-value="String(element.settings?.attribution ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { attribution: String($event) })"
                                    />
                                </div>
                                <div class="space-y-1">
                                    <Label class="text-xs">Citation URL</Label>
                                    <Input
                                        aria-label="Citation URL"
                                        class="h-8"
                                        :model-value="String(element.settings?.cite ?? '')"
                                        :disabled="disabled"
                                        @update:model-value="emit('updateSettings', { cite: String($event) })"
                                    />
                                </div>
                            </section>

                            <section v-else-if="kind === 'template_part'" class="space-y-2">
                                <Label>Template part key</Label
                                ><Input
                                    aria-label="Template part key"
                                    :disabled="disabled"
                                    placeholder="e.g. site_header"
                                    :model-value="String(element.settings?.key ?? '')"
                                    @update:model-value="emit('updateSettings', { key: String($event) })"
                                />
                                <p class="help">Use the key of a Builder template part declared by your theme.</p>
                            </section>
                            <section v-else-if="selectedWidget" class="space-y-3">
                                <p v-if="selectedWidget.package_key" class="text-[11px] text-muted-foreground">
                                    Package {{ selectedWidget.package_key }}
                                    <span v-if="selectedWidget.package_version"> · v{{ selectedWidget.package_version }}</span>
                                </p>
                                <SchemaDrivenSettings
                                    :schema="schemaDrivenSchema"
                                    :settings="(element.settings as Record<string, unknown>) || {}"
                                    :disabled="disabled"
                                    @update-settings="(patch) => emit('updateSettings', patch)"
                                />
                            </section>

                            <section v-else class="space-y-2 text-sm text-muted-foreground">
                                <p
                                    v-if="!selectedWidget"
                                    class="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1.5 text-amber-900 dark:text-amber-100"
                                >
                                    Widget type <strong>{{ element.type }}</strong> is not registered. The document is preserved; publish/render will
                                    use the unavailable-widget fallback.
                                </p>
                                <p v-else>No dedicated settings UI for {{ element.type }}. Structure editing is still available.</p>
                            </section>
                        </div>
                    </details>
                    <details v-if="bindable.length || Object.keys(element.bindings ?? {}).length">
                        <summary><ChevronDown />Dynamic content</summary>
                        <div class="controls content">
                            <div v-for="(binding, key) in element.bindings" :key="key">
                                {{ key }} ← {{ binding.source }}.{{ binding.path }}
                                <button :disabled="disabled" @click="emit('binding', String(key))">Remove</button>
                            </div>
                            <select v-model="target" class="w-full rounded border p-2">
                                <option value="">Choose field</option>
                                <option v-for="key in bindable" :key="key">{{ key }}</option>
                            </select>
                            <select v-model="source" class="w-full rounded border p-2">
                                <option
                                    v-for="item in [
                                        'content.current',
                                        'content.field',
                                        'content.taxonomy',
                                        'website.setting',
                                        'media.item',
                                        'navigation.menu',
                                    ]"
                                    :key="item"
                                >
                                    {{ item }}
                                </option>
                            </select>
                            <Input v-model="path" placeholder="Path, e.g. title" />
                            <Button size="sm" :disabled="disabled || !target || !path" @click="bind">Bind field</Button>
                        </div>
                    </details>
                </template>
            </div>
        </template>
    </div>
</template>

<style scoped>
.inspector {
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1;
    background: #faf9fc;
    color: #211f35;
    font-size: 13px;
}
.selection {
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 11px 14px;
    border-bottom: 1px solid #e9e7f0;
    background: white;
}
.selection strong {
    font-size: 14px;
    letter-spacing: -0.02em;
    margin-left: 6px;
}
.selection button,
.widget-icon,
.device {
    display: grid;
    place-items: center;
    width: 27px;
    height: 27px;
    border-radius: 7px;
    color: #68647d;
}
.selection :deep(svg) {
    width: 15px;
    height: 15px;
}
.widget-icon,
.selection button:hover,
.device {
    background: #f3eeff;
    color: #7027de;
}
.selection .delete:hover {
    background: #fff1f2;
    color: #be123c;
}
.device {
    margin-right: 3px;
}
.panel-body {
    overflow: auto;
    min-height: 0;
    padding-bottom: 28px;
    scrollbar-width: thin;
    scrollbar-color: #d8d4e7 transparent;
}
details {
    background: white;
    border-bottom: 1px solid #e7e5ee;
}
summary {
    list-style: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 45px;
    font-size: 13px;
    font-weight: 650;
    letter-spacing: -0.01em;
    padding: 0 16px;
}
summary::-webkit-details-marker {
    display: none;
}
summary:hover {
    background: #faf8ff;
    color: #6924ce;
}
summary svg {
    height: 15px;
    width: 15px;
    transform: rotate(-90deg);
    transition: transform 0.16s;
}
details[open] > summary svg {
    transform: none;
    color: #7131cf;
}
.controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 13px;
    padding: 2px 16px 17px;
}
.content section {
    min-width: 0;
}
.content :deep(label) {
    font-size: 12px;
    font-weight: 550;
    color: #454058;
}
.content :deep(select),
.content :deep(input:not([type='checkbox'], [type='range'], [type='color'])),
.controls :deep(textarea) {
    border: 1px solid #dfdde9;
    border-radius: 7px;
    font-size: 12px;
    background-color: white;
    box-shadow: none;
    color: #242038;
    width: 100%;
    padding: 8px 10px;
    min-height: 34px;
}
.content :deep(select) {
    padding: 0 26px 0 10px;
}
.controls :deep(textarea) {
    line-height: 1.6;
    resize: vertical;
}
.inspector :deep(:is(input, textarea, select, button, summary):focus-visible) {
    outline: 2px solid #9560ed;
    outline-offset: 1px;
}
.inspector :deep(:disabled) {
    opacity: 0.55;
    cursor: not-allowed;
}
.content :deep(input[type='checkbox']) {
    border-radius: 4px;
    color: #7126dc;
    accent-color: #7126dc;
}
.content :deep(button) {
    font-size: 12px;
}
.visibility {
    display: flex;
    gap: 7px;
    align-items: center;
    justify-content: center;
    color: #6626be;
    background: #f4efff;
    border-radius: 7px;
    padding: 9px;
    font-size: 12px;
    font-weight: 600;
}
.help {
    font-size: 11px;
    line-height: 1.5;
    color: #696581;
}
.media-tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 108px;
    background: #f8f6ff;
    border: 1px dashed #c8b8ed;
    border-radius: 8px;
    color: #6930c2;
    font-weight: 600;
    overflow: hidden;
}
.media-tile img {
    width: 100%;
    height: 140px;
    object-fit: contain;
}
.media-tile:hover {
    background: #f0eaff;
}
</style>
