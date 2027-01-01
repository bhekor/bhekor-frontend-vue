<script setup lang="ts">
import { googleFamilies, loadFonts } from '@/lib/google-fonts';
import FontFamilyPicker from '@/components/FontFamilyPicker.vue';
/**
 * Generated control for a theme-declared field (theme settings, content area fields, template part settings).
 * Page-local styling only; does not depend on shared ui/* overrides.
 */
import MediaPicker from '@/components/media/MediaPicker.vue';
import ThemeChoiceIllustration from '@/components/themes/ThemeChoiceIllustration.vue';
import { mediaFileUrl } from '@/lib/media-api';
import type { ContentMediaAssociation } from '@/types/media';
import type { ThemeFieldDefinition } from '@/types/themes';
import { Check } from 'lucide-vue-next';
import { computed, ref, useId } from 'vue';

const props = defineProps<{
    field: ThemeFieldDefinition;
    modelValue: unknown;
    disabled?: boolean;
    error?: string | null;
    viewport?: 'desktop' | 'tablet' | 'mobile';
    hideLabel?: boolean;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>();

const inputId = useId();
const label = computed(() => props.field.label || props.field.name || props.field.key);
const type = computed(() => {
    const raw = props.field.type;
    if (raw === 'toggle') return 'boolean';
    if (raw === 'image') return 'media';
    if (raw === 'dropdown') return 'select';
    return raw;
});

const inputClass =
    'h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-3 text-[13px] text-[#171628] outline-none ring-0 transition focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)] disabled:cursor-not-allowed disabled:opacity-60';

const FONT_OPTIONS = [
    { value: '"Libre Franklin", "Segoe UI", ui-sans-serif, system-ui, sans-serif', label: 'Libre Franklin' },
    { value: '"Newsreader", "Iowan Old Style", Palatino, Georgia, serif', label: 'Newsreader' },
    { value: 'Georgia, "Times New Roman", serif', label: 'Georgia' },
    { value: 'ui-sans-serif, system-ui, sans-serif', label: 'System Sans' },
    { value: 'ui-serif, Georgia, serif', label: 'System Serif' },
    { value: 'ui-monospace, SFMono-Regular, Menlo, monospace', label: 'Monospace' },
];

const options = computed(() => {
    const declared = (props.field.options ?? []).map((option) =>
        typeof option === 'object' && option !== null
            ? { value: String(option.value), label: option.label ?? String(option.value) }
            : { value: String(option), label: String(option) },
    );
    if (declared.length) return declared;
    if (type.value === 'font') return FONT_OPTIONS;
    return [];
});

const useChoiceCards = computed(
    () => (type.value === 'select' || type.value === 'layout_preset') && options.value.length > 1 && options.value.length <= 4,
);

const responsive = computed(() => Boolean(props.field.responsive));
const viewport = computed(() => props.viewport ?? 'desktop');

function isResponsiveMap(value: unknown): value is Record<'desktop' | 'tablet' | 'mobile', unknown> {
    return Boolean(value && typeof value === 'object' && !Array.isArray(value) && ('desktop' in (value as object) || 'tablet' in (value as object) || 'mobile' in (value as object)));
}

const resolvedValue = computed(() => {
    if (!responsive.value) return props.modelValue;
    if (isResponsiveMap(props.modelValue)) {
        return props.modelValue[viewport.value] ?? props.modelValue.desktop ?? props.field.default ?? '';
    }
    return props.modelValue;
});

const textValue = computed(() => (resolvedValue.value === null || resolvedValue.value === undefined ? '' : String(resolvedValue.value)));
const colorValue = computed(() => (/^#[0-9a-fA-F]{6}$/.test(textValue.value) ? textValue.value : '#000000'));
const mediaPickerOpen = ref(false);
const mediaSelected = computed<ContentMediaAssociation[]>(() =>
    textValue.value ? [{ id: textValue.value, role: 'attachment', sort_order: 0 }] : [],
);

const typographyValue = computed<Record<string, string>>(() =>
    resolvedValue.value && typeof resolvedValue.value === 'object' && !Array.isArray(resolvedValue.value)
        ? (resolvedValue.value as Record<string, string>)
        : {},
);

const spacingValue = computed<Record<string, string>>(() => {
    if (resolvedValue.value && typeof resolvedValue.value === 'object' && !Array.isArray(resolvedValue.value)) {
        return resolvedValue.value as Record<string, string>;
    }
    const raw = typeof resolvedValue.value === 'string' ? resolvedValue.value : '';
    return { top: raw, right: raw, bottom: raw, left: raw };
});

const repeaterRows = computed<Array<Record<string, unknown>>>(() => (Array.isArray(resolvedValue.value) ? (resolvedValue.value as Array<Record<string, unknown>>) : []));
const repeaterFields = computed(() => props.field.fields ?? props.field.item_fields ?? []);

const palette = computed(() => {
    if (options.value.length) return options.value;
    return (props.field.presets ?? []).map((preset) =>
        typeof preset === 'string' ? { value: preset, label: preset } : { value: String(preset.value), label: preset.label ?? String(preset.value) },
    );
});

const numberUnit = computed(() => {
    const key = `${props.field.key} ${label.value}`.toLowerCase();
    if (key.includes('width') || key.includes('padding') || key.includes('gap') || key.includes('size') || key.includes('spacing')) return 'px';
    return '';
});

function illustrationKind(value: string): string {
    const normalized = value.toLowerCase().replace(/[\s-]+/g, '_');
    const source = `${props.field.key} ${label.value}`.toLowerCase();
    if (normalized === 'ink' && source.includes('tone')) return 'tone_ink';
    if (normalized === 'alert') return 'alert';
    return normalized;
}

function cardLabel(option: { value: string; label: string }): string {
    const short = option.label.split('(')[0]?.trim();
    return short || option.label;
}

function emitValue(value: unknown) {
    if (!responsive.value) {
        emit('update:modelValue', value);
        return;
    }
    const current: Record<string, unknown> = isResponsiveMap(props.modelValue)
        ? { ...props.modelValue }
        : { desktop: props.modelValue ?? props.field.default ?? '' };
    current[viewport.value] = value;
    emit('update:modelValue', current);
}

function onMediaConfirm(items: ContentMediaAssociation[]) {
    emitValue(items[0]?.id ?? '');
    mediaPickerOpen.value = false;
}

function onNumber(event: Event) {
    const raw = (event.target as HTMLInputElement).value;
    emitValue(raw === '' ? null : Number(raw));
}

function onText(event: Event) {
    if (type.value === 'font') loadFonts((event.target as HTMLSelectElement).value);
    emitValue((event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value);
}

function updateTypography(prop: string, value: string) {
    emitValue({ ...typographyValue.value, [prop]: value });
}

function updateSpacing(side: string, value: string) {
    emitValue({ ...spacingValue.value, [side]: value });
}

function updateRepeater(index: number, key: string, value: unknown) {
    const rows = repeaterRows.value.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row));
    emitValue(rows);
}

function addRepeaterRow() {
    const row: Record<string, unknown> = {};
    for (const field of repeaterFields.value) {
        row[field.key] = field.default ?? (field.type === 'boolean' || field.type === 'toggle' ? false : '');
    }
    emitValue([...repeaterRows.value, row]);
}

function removeRepeaterRow(index: number) {
    emitValue(repeaterRows.value.filter((_, rowIndex) => rowIndex !== index));
}

function spacingNumber(side: string): string {
    return String(spacingValue.value[side] ?? '').replace(/px$/i, '');
}
</script>

<template>
    <div class="space-y-2">
        <div v-if="type === 'boolean'" class="flex items-start justify-between gap-3 py-1">
            <div class="min-w-0">
                <label :for="inputId" class="block text-[13px] font-semibold text-[#232136]">
                    {{ label }}<span v-if="field.required" class="text-red-600"> *</span>
                </label>
                <p v-if="field.description" class="mt-0.5 text-[11px] leading-4 text-[#8a84a0]">{{ field.description }}</p>
            </div>
            <button
                :id="inputId"
                type="button"
                role="switch"
                class="relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition"
                :class="resolvedValue ? 'bg-violet-600' : 'bg-[#ddd8ea]'"
                :aria-checked="Boolean(resolvedValue)"
                :disabled="disabled"
                @click="emitValue(!resolvedValue)"
            >
                <span class="absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition" :class="resolvedValue ? 'left-[22px]' : 'left-0.5'" />
            </button>
        </div>

        <template v-else>
            <label v-if="!hideLabel" :for="inputId" class="block text-[13px] font-semibold text-[#232136]">
                {{ label }}<span v-if="field.required" class="text-red-600"> *</span>
                <span v-if="responsive" class="ml-1 text-[10px] font-medium uppercase tracking-wide text-[#8a859f]">{{ viewport }}</span>
            </label>

            <textarea
                v-if="type === 'textarea' || type === 'richtext' || type === 'css'"
                :id="inputId"
                :rows="type === 'css' ? 8 : 4"
                class="w-full rounded-xl border-0 bg-[#f4f2f8] px-3 py-2.5 text-[13px] text-[#171628] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)] disabled:opacity-60"
                :class="type === 'css' ? 'font-mono text-[12px]' : ''"
                :value="textValue"
                :disabled="disabled"
                :placeholder="field.placeholder ?? undefined"
                @input="onText"
            />

            <div v-else-if="useChoiceCards" class="grid gap-2" :class="options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'">
                <button
                    v-for="option in options"
                    :key="option.value"
                    type="button"
                    class="relative rounded-2xl bg-[#f6f4fa] p-2 text-center transition"
                    :class="textValue === option.value ? 'bg-violet-50 shadow-[0_0_0_2px_#7c3aed]' : 'hover:bg-[#efeaf8]'"
                    :disabled="disabled"
                    :title="option.label"
                    @click="emitValue(option.value)"
                >
                    <span
                        v-if="textValue === option.value"
                        class="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-violet-600 text-white"
                    >
                        <Check class="size-2.5" />
                    </span>
                    <ThemeChoiceIllustration :kind="illustrationKind(option.value)" :active="textValue === option.value" />
                    <span class="mt-1 block text-[11px] font-semibold leading-3.5" :class="textValue === option.value ? 'text-violet-700' : 'text-[#5c5872]'">
                        {{ cardLabel(option) }}
                    </span>
                </button>
            </div>

            <FontFamilyPicker v-else-if="type === 'font' && !field.options?.length" :id="inputId" :class="inputClass" :options="options" :model-value="textValue" :disabled="disabled" @update:model-value="emitValue" />
            <select v-else-if="type === 'font'" :id="inputId" :class="inputClass" :value="textValue" :disabled="disabled" @change="onText">
                <option v-if="!field.required" value="">—</option>
                <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
                <optgroup label="Google Fonts">
                    <option v-for="family in googleFamilies" :key="family" :value="family">{{ family }}</option>
                </optgroup>
            </select>
            <select v-else-if="type === 'select' || type === 'layout_preset'" :id="inputId" :class="inputClass" :value="textValue" :disabled="disabled" @change="onText">
                <option v-if="!field.required" value="">—</option>
                <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>

            <div v-else-if="type === 'slider'" class="flex items-center gap-3">
                <input
                    :id="inputId"
                    type="range"
                    class="h-1.5 w-full accent-violet-600"
                    :min="field.min ?? 0"
                    :max="field.max ?? 100"
                    :step="field.step ?? 1"
                    :value="textValue || field.min || 0"
                    :disabled="disabled"
                    @input="onNumber"
                />
                <span class="min-w-10 rounded-lg bg-[#f4f2f8] px-2 py-1 text-center text-[11px] font-semibold text-[#4b465c]">{{ textValue || 0 }}</span>
            </div>

            <div v-else-if="type === 'number'" class="relative">
                <input
                    :id="inputId"
                    type="number"
                    :class="[inputClass, numberUnit ? 'pr-10' : '']"
                    :value="textValue"
                    :min="field.min"
                    :max="field.max"
                    :step="field.step"
                    :disabled="disabled"
                    @input="onNumber"
                />
                <span v-if="numberUnit" class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#8a84a0]">{{ numberUnit }}</span>
            </div>

            <div v-else-if="type === 'color'" class="flex items-center gap-2">
                <input
                    type="color"
                    class="h-10 w-12 shrink-0 cursor-pointer appearance-none rounded-xl border-0 bg-[#f4f2f8] p-1"
                    :value="colorValue"
                    :disabled="disabled"
                    :aria-label="`${label} color picker`"
                    @input="onText"
                />
                <input :id="inputId" type="text" :class="inputClass" :value="textValue" :disabled="disabled" placeholder="#000000" @input="onText" />
            </div>

            <div v-else-if="type === 'color_palette'" class="space-y-2">
                <div class="flex flex-wrap gap-2">
                    <button
                        v-for="swatch in palette"
                        :key="swatch.value"
                        type="button"
                        class="size-8 rounded-full shadow-[inset_0_0_0_1px_rgba(40,30,70,.08)]"
                        :class="textValue === swatch.value ? 'ring-2 ring-violet-500 ring-offset-2' : ''"
                        :style="{ background: swatch.value }"
                        :title="swatch.label"
                        :disabled="disabled"
                        @click="emitValue(swatch.value)"
                    />
                </div>
                <div class="flex items-center gap-2">
                    <input type="color" class="h-10 w-12 shrink-0 cursor-pointer appearance-none rounded-xl border-0 bg-[#f4f2f8] p-1" :value="colorValue" :disabled="disabled" @input="onText" />
                    <input :id="inputId" type="text" :class="inputClass" :value="textValue" :disabled="disabled" placeholder="#000000" @input="onText" />
                </div>
            </div>

            <div v-else-if="type === 'media'" class="space-y-2">
                <div v-if="textValue" class="flex items-center gap-3 rounded-2xl bg-[#f6f4fa] p-2">
                    <img :src="mediaFileUrl(textValue)" :alt="label" class="h-12 w-12 rounded-xl object-contain" />
                    <p class="min-w-0 flex-1 truncate font-mono text-[11px] text-[#5c5872]">{{ textValue }}</p>
                    <button type="button" class="text-[11px] font-semibold text-violet-700" :disabled="disabled" @click="mediaPickerOpen = true">Change</button>
                    <button type="button" class="text-[11px] font-semibold text-[#6b6784]" :disabled="disabled" @click="emitValue('')">Remove</button>
                </div>
                <button
                    v-else
                    type="button"
                    class="h-10 rounded-xl bg-[#f4f2f8] px-3 text-[12px] font-semibold text-[#232136]"
                    :disabled="disabled"
                    @click="mediaPickerOpen = true"
                >
                    Select media
                </button>
                <MediaPicker :open="mediaPickerOpen" :multiple="false" :selected="mediaSelected" @update:open="mediaPickerOpen = $event" @confirm="onMediaConfirm" />
            </div>

            <div v-else-if="type === 'typography'" class="space-y-2 rounded-2xl bg-[#f7f5fb] p-2.5">
                <FontFamilyPicker :class="inputClass" :options="FONT_OPTIONS" :model-value="typographyValue.fontFamily ?? ''" :disabled="disabled" @update:model-value="updateTypography('fontFamily', $event)" />
                <div class="grid grid-cols-2 gap-2">
                    <input :class="inputClass" :value="typographyValue.fontSize ?? ''" :disabled="disabled" placeholder="Size" @input="updateTypography('fontSize', ($event.target as HTMLInputElement).value)" />
                    <input :class="inputClass" :value="typographyValue.fontWeight ?? ''" :disabled="disabled" placeholder="Weight" @input="updateTypography('fontWeight', ($event.target as HTMLInputElement).value)" />
                    <input :class="inputClass" :value="typographyValue.lineHeight ?? ''" :disabled="disabled" placeholder="Line height" @input="updateTypography('lineHeight', ($event.target as HTMLInputElement).value)" />
                    <input :class="inputClass" :value="typographyValue.letterSpacing ?? ''" :disabled="disabled" placeholder="Tracking" @input="updateTypography('letterSpacing', ($event.target as HTMLInputElement).value)" />
                </div>
            </div>

            <div v-else-if="type === 'spacing'" class="grid grid-cols-4 gap-2">
                <label v-for="side in ['top', 'bottom', 'left', 'right']" :key="side" class="text-center">
                    <input
                        type="number"
                        class="h-10 w-full rounded-xl border-0 bg-[#f4f2f8] px-1 text-center text-[13px] outline-none focus:bg-white focus:shadow-[0_0_0_2px_rgba(124,58,237,.18)]"
                        :value="spacingNumber(side)"
                        :disabled="disabled"
                        @input="updateSpacing(side, `${($event.target as HTMLInputElement).value}px`)"
                    />
                    <span class="mt-1 block text-[10px] font-semibold capitalize text-[#8a84a0]">{{ side }}</span>
                </label>
            </div>

            <div v-else-if="type === 'repeater'" class="space-y-2">
                <div v-for="(row, index) in repeaterRows" :key="index" class="space-y-2 rounded-2xl bg-[#f7f5fb] p-2.5">
                    <ThemeFieldControl
                        v-for="item in repeaterFields"
                        :key="item.key"
                        :field="item"
                        :model-value="row[item.key]"
                        :disabled="disabled"
                        :viewport="viewport"
                        @update:model-value="updateRepeater(index, item.key, $event)"
                    />
                    <button type="button" class="text-[10px] font-semibold text-[#6d687c]" :disabled="disabled" @click="removeRepeaterRow(index)">Remove</button>
                </div>
                <button type="button" class="text-[11px] font-semibold text-violet-700" :disabled="disabled" @click="addRepeaterRow">Add item</button>
            </div>

            <input
                v-else
                :id="inputId"
                type="text"
                :inputmode="type === 'url' ? 'url' : undefined"
                :class="inputClass"
                :value="textValue"
                :disabled="disabled"
                :placeholder="field.placeholder ?? (type === 'url' ? 'https://' : undefined)"
                @input="onText"
            />
        </template>

        <p v-if="field.description && type !== 'boolean'" class="text-[11px] leading-4 text-[#8a84a0]">{{ field.description }}</p>
        <p v-if="error" class="text-[11.5px] font-medium text-red-600">{{ error }}</p>
    </div>
</template>
