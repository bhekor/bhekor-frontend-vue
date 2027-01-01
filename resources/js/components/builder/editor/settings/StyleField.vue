<script setup lang="ts">
import FontFamilyPicker from '@/components/FontFamilyPicker.vue';
import { useDesignSystem } from '@/composables/useDesignSystem';
import type { BuilderStyleMap, BuilderViewport } from '@/types/builder-document';
import { tokenReference } from '@/types/design-system';
import {
    AlignCenter,
    AlignJustify,
    AlignLeft,
    AlignRight,
    Code2,
    Globe2,
    Link2,
    Monitor,
    RotateCcw,
    Smartphone,
    Tablet,
    Unlink2,
} from 'lucide-vue-next';
import { computed, ref, useId } from 'vue';

const props = defineProps<{
    label: string;
    videoSize?: boolean;
    group: keyof BuilderStyleMap;
    styleKey: string;
    value: unknown;
    inherited?: boolean;
    viewport: BuilderViewport;
    disabled?: boolean;
}>();
const emit = defineEmits<{
    change: [group: keyof BuilderStyleMap, key: string, value: string];
    clear: [group: keyof BuilderStyleMap, key: string];
}>();
const { colorOptions, spacingOptions, radiiOptions, isTokenRef, tokensFor } = useDesignSystem();
const id = useId();
const custom = ref(false);
const globals = ref(false);
const sides = ['Top', 'Right', 'Bottom', 'Left'];
const options: Record<string, string[]> = {
    aspectRatio: ['16 / 9', '4 / 3', '1 / 1', '9 / 16', '21 / 9'],
    fontWeight: ['100', '200', '300', '400', '500', '600', '700', '800', '900', 'normal', 'bold'],
    textTransform: ['none', 'uppercase', 'lowercase', 'capitalize'],
    display: ['block', 'flex', 'grid', 'inline', 'inline-flex', 'inline-block', 'none'],
    flexDirection: ['row', 'column', 'row-reverse', 'column-reverse'],
    justifyContent: ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'],
    alignItems: ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'],
    style: ['none', 'solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset'],
    size: ['cover', 'contain', 'auto'],
    repeat: ['no-repeat', 'repeat', 'repeat-x', 'repeat-y'],
    objectFit: ['cover', 'contain', 'fill', 'none', 'scale-down'],
    position: ['static', 'relative', 'absolute', 'fixed', 'sticky'],
    animation: ['none', 'bkr-fade 0.3s ease-out', 'bkr-fade 0.6s ease-out', 'bkr-fade 1.2s ease-out'],
    boxShadow: ['none', '0 2px 6px rgba(15,23,42,0.10)', '0 8px 24px rgba(15,23,42,0.15)', '0 16px 48px rgba(15,23,42,0.22)'],
};
const names: Record<string, string> = {
    '400': '400 · Regular',
    '500': '500 · Medium',
    '600': '600 · Semibold',
    '700': '700 · Bold',
    'flex-start': 'Start',
    'flex-end': 'End',
};
const positions = ['center', 'top', 'bottom', 'left', 'right', 'left top', 'right top', 'left bottom', 'right bottom'];
const choices = computed(() =>
    props.styleKey === 'objectPosition' || (props.group === 'background' && props.styleKey === 'position') ? positions : options[props.styleKey],
);
function title(value: string, index: number) {
    if (props.styleKey === 'animation') return ['None', 'Fade in · Fast', 'Fade in', 'Fade in · Slow'][index];
    if (props.styleKey === 'boxShadow') return ['None', 'Small', 'Medium', 'Large'][index];
    return names[value] ?? value.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase());
}
const tokens = computed(() => {
    if (props.styleKey === 'color') return colorOptions();
    if (props.styleKey === 'radius') return radiiOptions();
    if (props.group === 'spacing' || props.styleKey.toLowerCase().endsWith('gap')) return spacingOptions();
    if (props.styleKey === 'boxShadow')
        return Object.entries(tokensFor('shadows')).map(([key, item]) => ({
            path: 'shadows.' + key,
            label: item.label || key,
            value: String(item.value),
        }));
    return [];
});
const raw = computed(() => {
    if (props.value && typeof props.value === 'object')
        return sides.map((side) => String((props.value as Record<string, unknown>)[side.toLowerCase()] ?? 0)).join(' ');
    return String(props.value ?? '');
});
const token = computed(() => (isTokenRef(raw.value) ? tokens.value.find((t) => tokenReference(t.path) === raw.value) : undefined));
const literal = computed(() => token.value?.value ?? raw.value);
const ranges: Record<string, [number, number, number, string]> = {
    fontSize: [1, 128, 1, 'px'],
    letterSpacing: [-5, 20, 0.1, 'px'],
    lineHeight: [0, 3, 0.05, ''],
    opacity: [0, 1, 0.01, ''],
    radius: [0, 100, 1, 'px'],
    gap: [0, 100, 1, 'px'],
};
const range = computed<[number, number, number, string] | undefined>(() => {
    if (props.videoSize && (props.styleKey === 'width' || props.styleKey === 'height')) {
        const suffix = number.value?.[2] ?? preferredUnit.value ?? (props.styleKey === 'width' ? '%' : 'px');
        return [1, suffix === 'px' ? 1600 : 100, 1, suffix];
    }
    return ranges[props.styleKey];
});
const defaultSize = computed(() => {
    if (!props.videoSize) return undefined;
    if (props.styleKey === 'width') return unit.value === '%' ? '100' : undefined;
    return props.styleKey === 'height' ? 'Auto' : undefined;
});
const numeric = /^(-?(?:\d+\.?\d*|\.\d+))(px|em|rem|%|vh|vw|ch)?$/;
const number = computed(() => literal.value.match(numeric));
const preferredUnit = ref<string>();
const unit = computed(() => number.value?.[2] ?? preferredUnit.value ?? range.value?.[3] ?? '');
const fallback: Record<string, number> = { fontSize: 16, lineHeight: 1.2, letterSpacing: 0, opacity: 1 };
function changeUnit(next: string) {
    preferredUnit.value = next;
    if (number.value) change(number.value[1] + next);
}
const parts = computed(() => {
    const values = literal.value.trim().split(/\s+/);
    if (values.length > 4 || values.some((v) => v && !numeric.test(v) && v !== 'auto')) return null;
    const [a, b = a, c = a, d = b] = values;
    return [a, b, c, d];
});
const linked = ref(new Set(parts.value).size === 1);
function change(value: string) {
    if (props.disabled) return;
    if (!value.trim()) emit('clear', props.group, props.styleKey);
    else emit('change', props.group, props.styleKey, value);
}
function editSide(i: number, value: string) {
    const next = parts.value?.map((v) => v || '0') ?? [];
    const v = /^-?\d*\.?\d+$/.test(value) && value !== '0' ? value + 'px' : value;
    next[i] = v || '0';
    change(linked.value ? v : next.join(' '));
}
function input(ev: Event) {
    return (ev.target as HTMLInputElement).value;
}
const device = computed(() => ({ desktop: Monitor, tablet: Tablet, mobile: Smartphone })[props.viewport]);
const expanded = computed(
    () => !custom.value && !isTokenRef(raw.value) && ((props.group === 'spacing' && parts.value) || (range.value && (number.value || !raw.value))),
);
</script>

<template>
    <div class="property" :class="{ wide: expanded }">
        <div class="caption">
            <label :for="id">{{ label }}</label>
            <component
                v-if="expanded || inherited"
                :is="device"
                class="size-3 shrink-0"
                :class="inherited ? 'text-violet-600' : 'text-slate-400'"
                :title="inherited ? 'Inherited on ' + viewport : viewport"
            />
            <span class="flex-1" />
            <button
                v-if="raw && !inherited"
                :disabled="disabled"
                :aria-label="'Reset ' + label"
                title="Reset to default"
                @click="
                    change('');
                    custom = false;
                "
            >
                <RotateCcw />
            </button>
            <button
                v-if="tokens.length"
                :disabled="disabled"
                :class="{ active: globals || isTokenRef(raw) }"
                :aria-label="'Global ' + label"
                title="Global styles"
                @click="globals = !globals"
            >
                <Globe2 />
            </button>
            <button
                v-if="choices || range || group === 'spacing'"
                :disabled="disabled"
                :class="{ active: custom }"
                :aria-label="'Custom ' + label"
                title="Edit CSS value"
                @click="custom = !custom"
            >
                <Code2 />
            </button>
        </div>
        <div v-if="globals" class="global-options">
            <button
                v-for="item in tokens"
                :key="item.path"
                :disabled="disabled"
                @click="
                    change(tokenReference(item.path));
                    globals = false;
                    custom = false;
                "
            >
                <i v-if="styleKey === 'color'" :style="{ backgroundColor: item.value }" />{{ item.label }}<small>{{ item.value }}</small>
            </button>
        </div>
        <div v-if="!custom && isTokenRef(raw)" class="token-row">
            <button
                :disabled="disabled"
                @click="
                    globals = tokens.length ? !globals : false;
                    custom = !tokens.length;
                "
                :title="raw"
            >
                <i v-if="styleKey === 'color'" :style="{ backgroundColor: literal }" />{{ token?.label ?? raw.split('.').at(-1) }}
            </button>
            <button :disabled="disabled" :aria-label="'Unlink ' + label" title="Unlink global style" @click="token ? change(literal) : change('')">
                <Unlink2 />
            </button>
        </div>
        <div v-else-if="expanded && group === 'spacing' && parts" class="box">
            <label v-for="(side, i) in sides" :key="side"
                ><input
                    :id="i === 0 ? id : undefined"
                    :disabled="disabled"
                    :aria-label="label + ' ' + side"
                    :value="parts[i]"
                    placeholder="0"
                    @change="editSide(i, input($event))"
                />{{ side }}</label
            >
            <button
                :disabled="disabled"
                :aria-label="'Link ' + label + ' sides'"
                :aria-pressed="linked"
                :class="{ active: linked }"
                @click="linked = !linked"
            >
                <Link2 v-if="linked" /><Unlink2 v-else />
            </button>
        </div>
        <div v-else-if="expanded && range" class="slider">
            <input
                type="range"
                :disabled="disabled"
                :min="range[0]"
                :max="Math.max(range[1], Number(number?.[1] ?? 0))"
                :step="range[2]"
                :value="number?.[1] ?? (defaultSize === '100' ? 100 : fallback[styleKey] ?? range[0])"
                :aria-label="label + ' slider'"
                @input="change(input($event) + unit)"
            />
            <div>
                <input
                    :id="id"
                    type="number"
                    :step="range[2]"
                    :disabled="disabled"
                    :value="number?.[1] ?? ''"
                    :placeholder="defaultSize ?? (styleKey === 'opacity' ? '1' : '—')"
                    @change="change(input($event) ? input($event) + unit : '')"
                /><select
                    v-if="unit"
                    :aria-label="label + ' unit'"
                    class="unit"
                    :value="unit"
                    :disabled="disabled"
                    @change="changeUnit(input($event))"
                >
                    <option v-for="u in ['px', 'em', 'rem', '%', 'vh', 'vw', 'ch']" :key="u">{{ u }}</option>
                </select>
            </div>
        </div>
        <div v-else-if="styleKey === 'textAlign'" class="segments">
            <button
                v-for="(icon, k) in { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify }"
                :key="k"
                :disabled="disabled"
                :aria-label="'Align ' + k"
                :class="{ active: raw === k }"
                @click="change(k)"
            >
                <component :is="icon" />
            </button>
        </div>
        <select v-else-if="choices && !custom" :id="id" :disabled="disabled" :value="raw" @change="change(input($event))">
            <option value="">Default</option>
            <option v-if="raw && !choices.includes(raw)" :value="raw">{{ raw }}</option>
            <option v-for="(choice, i) in choices" :key="choice" :value="choice">{{ title(choice, i) }}</option>
        </select>
        <div v-else-if="styleKey === 'color'" class="color">
            <input
                type="color"
                :disabled="disabled"
                :aria-label="'Pick ' + label"
                :value="/^#[a-f0-9]{6}$/i.test(raw) ? raw : '#17152b'"
                @input="change(input($event))"
            />
            <input :id="id" :disabled="disabled" :value="raw" placeholder="Default" @change="change(input($event))" />
        </div>
        <FontFamilyPicker v-else-if="styleKey === 'fontFamily'" :id="id" :disabled="disabled" :model-value="raw" @update:model-value="change" />
        <div v-else>
            <input
                :id="id"
                :disabled="disabled"
                :value="raw"
                :placeholder="styleKey === 'image' ? 'Image URL' : styleKey === 'gridTemplateColumns' ? '1fr 1fr' : 'Default'"
                @change="change(input($event))"
            />
        </div>
    </div>
</template>
<style scoped>
.property {
    display: grid;
    grid-template-columns: minmax(104px, auto) minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    font-size: 12px;
}
.property.wide {
    grid-template-columns: 1fr;
}
.caption,
.slider,
.segments,
.token-row,
.color,
.slider > div,
.box {
    display: flex;
    align-items: center;
}
.caption {
    gap: 3px;
    font-weight: 500;
    white-space: nowrap;
}
.property button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 28px;
    color: #68647d;
}
.caption button {
    height: 18px;
    width: 16px;
}
button :deep(svg) {
    height: 13px;
    width: 13px;
    flex-shrink: 0;
}
.property button:hover,
.property .active,
.token-row button {
    color: #6d28d9;
    background: #f3edff;
}
:deep(input:not([type='range'])),
select,
.segments,
.slider > div,
.color,
.token-row {
    width: 100%;
    height: 31px;
    min-width: 0;
    border: 1px solid #dedde9;
    border-radius: 6px;
    background: #fff;
    padding: 0 8px;
    font-size: 12px;
}
select {
    padding-right: 24px;
}
input[type='range'] {
    flex: 1;
    min-width: 0;
    height: 4px;
    accent-color: #7c3aed;
    cursor: pointer;
}
.slider {
    gap: 14px;
}
.slider > div {
    width: 88px;
    padding: 0 6px;
    color: #69657c;
}
.property .slider input,
.property .color input {
    border: 0;
    padding: 0;
    background: none;
    height: 26px;
    min-width: 0;
}
.property .slider input[type='range'] {
    height: 5px;
}
.slider input[type='number'] {
    appearance: textfield;
    color: #17152b;
}
.slider input::-webkit-inner-spin-button {
    appearance: none;
}
.property .color input[type='color'],
i {
    width: 20px;
    height: 20px;
    flex: none;
    border-radius: 4px;
    cursor: pointer;
}
.color,
.token-row {
    gap: 8px;
}
.token-row,
.segments {
    padding: 0;
    overflow: hidden;
}
.token-row button,
.segments button {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
}
.token-row button:last-child {
    flex: 0 0 26px;
}
.global-options {
    grid-column: 1/-1;
    grid-row: 2;
    border-radius: 7px;
    border: 1px solid #e7e2f2;
    padding: 4px;
    max-height: 158px;
    overflow: auto;
}
.wide .global-options {
    grid-row: 3;
}
.global-options button {
    width: 100%;
    padding: 0 6px;
    justify-content: flex-start;
}
small {
    margin-left: auto;
    max-width: 50%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.box {
    align-items: start;
}
.box label {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 4px;
    font-size: 10px;
    color: #767388;
    text-align: center;
}
.box input {
    padding: 0 2px;
    text-align: center;
    border-radius: 0;
    color: #25213b;
}
.box label:first-child input {
    border-radius: 6px 0 0 6px;
}
.box button {
    width: 30px;
    height: 31px;
    border: 1px solid #dedde9;
    border-radius: 0 6px 6px 0;
}
.property select.unit {
    width: 34px;
    flex: none;
    height: 24px;
    appearance: none;
    font-size: 11px;
    border: 0;
    border-left: 1px solid #ebe8f1;
    border-radius: 0;
    padding: 0 0 0 5px;
    color: #69657c;
    background: none;
    cursor: pointer;
}
.caption button:not(.active) {
    opacity: 0.65;
}
.property:hover .caption button,
.caption button:focus-visible {
    opacity: 1;
}
</style>
