<script setup lang="ts">
import { fontLinks } from '@/lib/google-fonts';
import type { DragPayload } from '@/composables/useBuilderEditor';
import { canAcceptChild, findElement, findParent } from '@/lib/builder-document';
import type { BuilderWidget } from '@/types/builder';
import type { BuilderElement } from '@/types/builder-document';
import { Copy, GripVertical, Trash2 } from 'lucide-vue-next';
import { computed, onMounted, onScopeDispose, ref, watch } from 'vue';

const props = defineProps<{
    root: BuilderElement;
    selectedId: string | null;
    widgets: BuilderWidget[];
    width: number | null;
    disabled: boolean;
    html: string;
    css: string;
    preview: boolean;
    error: string | null;
    warnings: string[];
    loading: boolean;
}>();
const emit = defineEmits<{
    select: [id: string];
    drop: [payload: DragPayload, parent: string, index: number];
    duplicate: [];
    remove: [];
    imageSettings: [];
}>();
const host = ref<HTMLElement>(),
    frame = ref<HTMLIFrameElement>();
const available = ref(0);
const width = computed(() => props.width ?? Math.max(1100, available.value));
const scale = computed(() => Math.min(1, (available.value || width.value) / width.value));
const observer = new ResizeObserver(([entry]) => (available.value = entry.contentRect.width));
onMounted(() => observer.observe(host.value!));
const edges = ref<{ id: string; index: number; top: number; left: number }[]>([]);
const renderWarnings = computed(() => props.warnings.filter((message) => message !== 'Image URL is not allowed.'));
const hovered = ref<{ id: string; label: string; top: number; left: number }>();
const offset = computed(() => Math.max(0, (available.value - width.value * scale.value) / 2));
const reordering = ref<string>();
function startReorder(ev: DragEvent) {
    const id = hovered.value?.id;
    if (!id || !ev.dataTransfer || props.disabled || props.preview) return ev.preventDefault();
    ev.dataTransfer.effectAllowed = 'move';
    ev.dataTransfer.setData('application/x-bhekor', JSON.stringify({ kind: 'move', id }));
    reordering.value = id;
}
function endReorder() {
    reordering.value = undefined;
    doc()?.querySelector('[data-target]')?.removeAttribute('data-target');
    hideTools();
}
function hideTools() {
    if (reordering.value) return;
    hovered.value = undefined;
}
function showTools(target: HTMLElement) {
    if (props.disabled || props.preview || reordering.value) return;
    const node = target.closest<HTMLElement>('[data-layout]:not([data-root])') ?? target.closest<HTMLElement>('[data-edit]:not([data-root])');
    const id = node?.dataset.edit;
    if (!node || !id) return hideTools();
    const rect = node.getBoundingClientRect();
    const label = node.matches('section')
        ? 'Section'
        : node.hasAttribute('data-layout')
          ? node.dataset.bkrType === 'core.grid'
              ? 'Grid'
              : 'Container'
          : 'Widget';
    hovered.value = { id, label, top: rect.top, left: rect.left };
}
function act(action: 'duplicate' | 'remove') {
    const id = hovered.value?.id;
    if (!id || props.disabled || props.preview || !findElement(props.root, id)) return;
    emit('select', id);
    if (action === 'duplicate') emit('duplicate');
    else emit('remove');
    hideTools();
}
watch(() => props.disabled, endReorder);
let edgeObserver: ResizeObserver | undefined;
function clearEdges() {
    reordering.value = undefined;
    edgeObserver?.disconnect();
    edges.value = [];
    hideTools();
}
watch(() => props.preview, clearEdges);
onScopeDispose(() => {
    observer.disconnect();
    clearEdges();
});
// The editor iframe intentionally blocks scripts, including scripts in nested players.
// Replace provider frames before loading srcdoc, and play only approved embeds outside it.
const player = ref<{ src: string; title: string }>();
const dialog = ref<HTMLDialogElement>();
function providerUrl(src: string) {
    return /^https:\/\/(?:www\.youtube-nocookie\.com\/embed|player\.vimeo\.com\/video)\/[\w-]{6,64}$/.test(src);
}
const canvasHtml = computed(() => {
    if (props.preview || !props.html.includes('core.video')) return props.html;
    const template = document.createElement('template');
    template.innerHTML = props.html;
    for (const iframe of template.content.querySelectorAll<HTMLIFrameElement>('[data-bkr-type="core.video"] > iframe')) {
        const src = iframe.getAttribute('src') ?? '';
        if (!providerUrl(src)) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.player = src;
        button.title = iframe.title || 'Video';
        button.setAttribute('aria-label', 'Play ' + button.title);
        if (src.startsWith('https://www.youtube-nocookie.com/')) {
            button.style.backgroundImage = 'url(https://i.ytimg.com/vi/' + src.split('/').pop() + '/hqdefault.jpg)';
        }
        button.textContent = '▶  Play video';
        iframe.replaceWith(button);
    }
    return template.innerHTML;
});
const source = computed(
    () => `<!doctype html><meta charset="utf-8">${fontLinks(props.css)}<style>
*{box-sizing:border-box}body{margin:0;background:white;color:#18181b;font-family:system-ui,sans-serif}img,video{max-width:100%}
${props.css}
${
    props.preview
        ? ''
        : `
body{padding-bottom:36px}
[data-root]:empty{min-height:calc(100vh - 36px)}
.bkr-image-missing[data-edit]{display:grid;place-items:center;min-height:140px;border:1px dashed #c4b5fd;background:#faf8ff;color:#6d28d9;font:500 15px system-ui}
.bkr-image-missing[data-edit]:before{content:attr(data-prompt)}
[data-edit]{cursor:pointer;min-height:20px}
[data-edit]:hover{outline:1px dashed #8b5cf6}
[data-edit][data-selected]{outline:2px solid #7c3aed;outline-offset:-2px}
[data-layout]:not([data-root]):empty{min-height:110px;display:grid;place-items:center;border:1px dashed #b79ce7;background:#faf8ff}
[data-layout]:not([data-root]):empty:before{content:"＋  Drop widgets here";font:500 15px system-ui;color:#6d28d9}
[data-edit][data-target=inside]{outline:3px dashed #7c3aed;background-color:#ede9fe}
[data-target=before]{box-shadow:inset 0 4px #7c3aed!important}
[data-target=after]{box-shadow:inset 0 -4px #7c3aed!important}
[data-target=left]{box-shadow:inset 4px 0 #7c3aed!important}
[data-target=right]{box-shadow:inset -4px 0 #7c3aed!important}
[data-edit] iframe,[data-edit] audio,[data-edit] video{pointer-events:none}
[data-edit]:is(iframe,audio,video){pointer-events:auto}
[data-media]{display:block;position:relative}
[data-media]>:is(iframe,audio,video){pointer-events:none}
[data-media]:after{content:"";position:absolute;inset:0}
[data-player]{display:block;width:100%;height:100%;min-width:0;min-height:0;border:0;background:#17132b center/cover;box-shadow:inset 0 0 0 100vmax #09051d66;color:white;font:600 18px system-ui;cursor:pointer;text-shadow:0 1px 6px #000}
[data-player]:hover{box-shadow:inset 0 0 0 100vmax #24134a88}
`
}</style><body>${canvasHtml.value}</body>`,
);
// Keep controls out of the rendered document so they cannot affect flex/grid layout.
function trackEdges(d: Document) {
    clearEdges();
    const root = d.getElementsByClassName('bkr-e-' + props.root.id)[0];
    if (!root) return;
    root.setAttribute('data-root', '');
    const children = props.root.children ?? [];
    const anchors = children.flatMap((child, index) => {
        const node = d.getElementsByClassName('bkr-e-' + child.id)[0]?.closest('[data-edit]');
        if (!node || (child.settings?.tag !== 'section' && index !== children.length - 1)) return [];
        return [{ node, id: child.id, index: index + 1 }];
    });
    function position() {
        if (d !== doc()) return;
        edges.value = anchors.flatMap(({ node, id, index }) => {
            const rect = node.getBoundingClientRect();
            if (!rect.width && !rect.height) return [];
            return [{ id, index, top: rect.bottom, left: rect.left + rect.width / 2 }];
        });
    }
    edgeObserver = new ResizeObserver(position);
    edgeObserver.observe(root);
    for (const node of root.children) edgeObserver.observe(node);
    d.addEventListener('scroll', position, { passive: true });
    d.defaultView?.addEventListener('resize', position);
    position();
}

let scroll = 0;
const doc = () => frame.value?.contentDocument;
function highlight() {
    const d = doc();
    d?.querySelector('[data-selected]')?.removeAttribute('data-selected');
    if (!props.preview && props.selectedId)
        d
            ?.getElementsByClassName('bkr-e-' + props.selectedId)[0]
            ?.closest('[data-edit]')
            ?.setAttribute('data-selected', '');
}
watch(() => props.selectedId, highlight);
let activeDocument: Document | undefined;
function ready() {
    if (props.preview) return;
    const d = doc();
    if (!d) return;
    if (!props.root.children?.length) scroll = 0;
    d.defaultView?.scrollTo(0, scroll);

    function attach(el: BuilderElement) {
        let node = d?.getElementsByClassName('bkr-e-' + el.id)[0] as HTMLElement | undefined;
        if (node) {
            if (node.parentElement?.hasAttribute('data-media')) node = node.parentElement;
            else if (node.matches('iframe,audio,video')) {
                const wrapper = node.ownerDocument.createElement('div');
                wrapper.dataset.media = '';
                node.replaceWith(wrapper);
                wrapper.append(node);
                node = wrapper;
            }
            node.dataset.edit = el.id;
            if (node.classList.contains('bkr-image-missing')) {
                node.dataset.prompt = el.settings?.src
                    ? 'Image URL is not allowed. Choose another image.'
                    : el.settings?.media_id
                      ? 'Image unavailable. Choose another image.'
                      : '＋ Choose image';
            }
            if (canAcceptChild(el.type, props.widgets)) node.dataset.layout = '';
            node.draggable = !props.disabled && el.id !== props.root.id;
        }
        el.children?.forEach(attach);
    }
    attach(props.root);
    trackEdges(d);
    highlight();
    if (activeDocument === d) return;
    activeDocument = d;
    d.addEventListener('scroll', () => (scroll = d.defaultView?.scrollY ?? 0));
    d.addEventListener('click', (ev) => ev.preventDefault());
    d.addEventListener('submit', (ev) => ev.preventDefault());
    const closest = (ev: Event) => (ev.target as HTMLElement).closest<HTMLElement>('[data-edit]');
    d.addEventListener('pointerover', (ev) => showTools(ev.target as HTMLElement));
    d.addEventListener('scroll', hideTools);
    d.addEventListener('click', (ev) => {
        const node = closest(ev);
        emit('select', node?.dataset.edit ?? props.root.id);
        if (node?.classList.contains('bkr-image-missing')) emit('imageSettings');
        const button = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-player]');
        const src = button?.dataset.player;
        if (button && src && providerUrl(src)) {
            player.value = { src: src + '?autoplay=1', title: button.title };
            dialog.value?.showModal();
        }
    });

    d.addEventListener('dragstart', (ev) => {
        hideTools();
        if (props.disabled) {
            ev.preventDefault();
            return;
        }
        const id = closest(ev)?.dataset.edit;
        if (!id || id === props.root.id) {
            ev.preventDefault();
            return;
        }
        ev.dataTransfer?.setData('application/x-bhekor', JSON.stringify({ kind: 'move', id }));
    });
    function clear() {
        d?.querySelector('[data-target]')?.removeAttribute('data-target');
    }
    function destination(ev: DragEvent) {
        clear();
        // The grip moves between siblings, even when hovering content nested inside one.
        if (reordering.value) {
            const parent = findParent(props.root, reordering.value);
            if (!parent?.children) return null;
            // Use rendered geometry so responsive grids and stacked columns follow the active viewport.
            const siblings = parent.children.flatMap((child, index) => {
                const node = d?.getElementsByClassName('bkr-e-' + child.id)[0];
                if (!node) return [];
                const rect = node.getBoundingClientRect();
                if (!rect.height || !rect.width) return [];
                const dx = Math.max(rect.left - ev.clientX, ev.clientX - rect.right, 0);
                const dy = Math.max(rect.top - ev.clientY, ev.clientY - rect.bottom, 0);
                return [{ node, rect, index, distance: dx * dx + dy * dy }];
            });
            if (!siblings.length) return null;
            const anchor = siblings.reduce((a, b) => (a.distance <= b.distance ? a : b));
            const { rect, index } = anchor;
            const neighbor = siblings.find((s) => s !== anchor && s.rect.top < rect.bottom && s.rect.bottom > rect.top);
            const trailing = neighbor ? ev.clientX > rect.left + rect.width / 2 : ev.clientY > rect.top + rect.height / 2;
            const reversed = neighbor && (neighbor.index > index) !== (neighbor.rect.left > rect.left);
            const after = reversed ? !trailing : trailing;
            anchor.node.setAttribute('data-target', neighbor ? (trailing ? 'right' : 'left') : trailing ? 'after' : 'before');
            return { parent: parent.id, index: index + Number(after) };
        }
        const node = closest(ev);
        const el = findElement(props.root, node?.dataset.edit ?? '') ?? props.root;
        const rect = node?.getBoundingClientRect();
        const y = rect ? (ev.clientY - rect.top) / rect.height : 0.5;
        if (el === props.root || (node?.hasAttribute('data-layout') && y > 0.15 && y < 0.85)) {
            node?.setAttribute('data-target', 'inside');
            return { parent: el.id, index: el.children?.length ?? 0 };
        }
        const parent = findParent(props.root, el.id) ?? props.root;
        const horizontal = parent.type === 'core.grid' || parent.styles?.layout?.flexDirection === 'row';
        const after = horizontal && rect ? ev.clientX > rect.left + rect.width / 2 : y > 0.5;
        node?.setAttribute('data-target', after ? 'after' : 'before');
        return { parent: parent.id, index: (parent.children?.findIndex((c) => c.id === el.id) ?? 0) + Number(after) };
    }
    d.addEventListener('dragover', (ev) => {
        ev.preventDefault();
        if (!props.disabled) destination(ev);
    });
    d.addEventListener('dragleave', clear);
    d.addEventListener('dragend', clear);
    d.addEventListener('drop', (ev) => {
        ev.preventDefault();
        if (props.disabled) return;
        const target = destination(ev);
        clear();
        if (!target) return;
        const { parent, index } = target;
        if (reordering.value) {
            const id = reordering.value;
            endReorder();
            const from = findElement(props.root, parent)?.children?.findIndex((child) => child.id === id);
            if (from !== undefined && from >= 0 && index !== from && index !== from + 1) emit('drop', { kind: 'move', id }, parent, index);
            return;
        }
        const raw = ev.dataTransfer?.getData('application/x-bhekor');
        if (!raw) return;
        try {
            const data = JSON.parse(raw);
            if ((data.kind === 'new' && typeof data.type === 'string') || (data.kind === 'move' && typeof data.id === 'string'))
                emit('drop', data, parent, index);
        } catch {
            return;
        }
    });
}
</script>
<template>
    <div class="flex h-full flex-col gap-2 p-3">
        <div v-if="error" class="text-xs text-red-700">{{ error }}</div>
        <details v-if="renderWarnings.length" class="max-h-24 overflow-auto text-xs text-amber-800">
            <summary>{{ renderWarnings.length }} render {{ renderWarnings.length === 1 ? 'warning' : 'warnings' }}</summary>
            {{ renderWarnings.join(' ') }}
        </details>
        <div ref="host" @pointerleave="hideTools" class="relative min-h-0 flex-1 overflow-hidden" :class="{ reordering }">
            <iframe
                ref="frame"
                :key="String(preview)"
                :sandbox="preview ? 'allow-scripts' : 'allow-same-origin'"
                :title="preview ? 'Page preview' : 'Page canvas'"
                class="absolute top-0 origin-top-left rounded-lg border-0 bg-white shadow-sm"
                :style="{
                    width: width + 'px',
                    left: offset + 'px',
                    height: 100 / scale + '%',
                    transform: 'scale(' + scale + ')',
                }"
                :srcdoc="source"
                @load="ready"
            />
            <template v-if="!preview && !disabled">
                <div
                    v-if="hovered"
                    role="group"
                    :aria-label="hovered.label + ' tools'"
                    class="absolute z-10 flex items-center rounded-md bg-violet-700 text-xs text-white shadow-md"
                    :style="{ left: offset + hovered.left * scale + 'px', top: hovered.top * scale + 'px' }"
                    @keydown.esc="hideTools"
                >
                    <button
                        v-if="hovered.label === 'Section' || hovered.label === 'Container'"
                        draggable="true"
                        :aria-label="'Drag to reorder ' + hovered.label.toLowerCase()"
                        :title="'Drag to reorder ' + hovered.label.toLowerCase()"
                        class="grid size-7 cursor-grab place-items-center rounded-l-md hover:bg-white/15 active:cursor-grabbing"
                        @dragstart="startReorder"
                        @dragend="endReorder"
                    >
                        <GripVertical class="pointer-events-none size-4" />
                    </button>
                    <button class="h-7 px-2 font-medium hover:bg-white/15" @click="emit('select', hovered.id)">{{ hovered.label }}</button>
                    <button
                        class="grid size-7 place-items-center border-l border-white/20 hover:bg-white/15"
                        :aria-label="'Duplicate ' + hovered.label"
                        title="Duplicate"
                        @click="act('duplicate')"
                    >
                        <Copy class="size-3.5" />
                    </button>
                    <button
                        class="grid size-7 place-items-center rounded-r-md hover:bg-red-600"
                        :aria-label="'Delete ' + hovered.label"
                        title="Delete"
                        @click="act('remove')"
                    >
                        <Trash2 class="size-3.5" />
                    </button>
                </div>
                <button
                    v-if="!root.children?.length"
                    class="add-section left-1/2 top-1/2"
                    @click="emit('drop', { kind: 'new', type: 'section' }, root.id, 0)"
                >
                    ＋ Add Section
                </button>
                <button
                    v-for="edge in edges"
                    v-else
                    :key="edge.id"
                    class="add-section"
                    :style="{
                        left: offset + edge.left * scale + 'px',
                        top: edge.top * scale + 'px',
                    }"
                    @click="emit('drop', { kind: 'new', type: 'section' }, root.id, edge.index)"
                >
                    ＋ Add Section
                </button>
            </template>
            <div v-if="loading" class="pointer-events-none absolute inset-x-0 top-0 h-0.5 animate-pulse bg-violet-500" />
            <dialog
                ref="dialog"
                aria-label="Video playback"
                class="m-auto w-[min(90vw,900px)] overflow-hidden rounded-xl bg-black p-0 text-white backdrop:bg-black/70"
                @close="player = undefined"
                @click.self="dialog?.close()"
            >
                <template v-if="player">
                    <div class="flex items-center justify-between gap-4 px-4 py-2">
                        <span class="truncate text-sm">{{ player.title }}</span>
                        <button class="size-8 rounded hover:bg-white/20" aria-label="Close video" @click="dialog?.close()">✕</button>
                    </div>
                    <iframe
                        class="aspect-video w-full border-0"
                        :src="player.src"
                        :title="player.title"
                        referrerpolicy="strict-origin-when-cross-origin"
                        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                        allowfullscreen
                    />
                </template>
            </dialog>
        </div>
    </div>
</template>

<style scoped>
.reordering > [role='group'],
.reordering > .add-section {
    pointer-events: none;
    opacity: 0;
}
.add-section {
    position: absolute;
    transform: translate(-50%, -50%);
    border: 1px solid white;
    border-radius: 999px;
    background: linear-gradient(#9145f6, #641ddb);
    padding: 5px 14px;
    color: white;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    box-shadow: 0 2px 6px #46149130;
}
.add-section:hover {
    background: #641ddb;
}
</style>
