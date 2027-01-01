<script setup lang="ts">
import type { BuilderViewport } from '@/types/builder-document';
import { computed } from 'vue';

const props = defineProps<{
    layer: 'gradient' | 'overlay';
    value: unknown;
    disabled?: boolean;
    inherited: boolean;
    viewport: BuilderViewport;
}>();
const emit = defineEmits<{ change: [value: Record<string, unknown> | 'none']; clear: [] }>();
const gradient = computed(() => props.layer === 'gradient');
const enabled = computed(() => !!props.value && typeof props.value === 'object');
const settings = computed<Record<string, unknown>>(() => {
    const defaults = gradient.value
        ? { type: 'linear', from: '#7935ed', to: '#2563eb', angle: 135, opacity: 100 }
        : { color: '#10142a', opacity: 40 };
    return { ...defaults, ...(enabled.value ? (props.value as object) : {}) };
});
const preview = computed(() => {
    const { type, from, to, angle, color } = settings.value;
    if (!gradient.value) return String(color);
    return type === 'radial' ? `radial-gradient(circle, ${from}, ${to})` : `linear-gradient(${angle}deg, ${from}, ${to})`;
});
function toggle() {
    if (!enabled.value) emit('change', settings.value);
    else if (props.viewport === 'desktop') emit('clear');
    else emit('change', 'none');
}
function update(key: string, event: Event) {
    const input = event.target as HTMLInputElement;
    emit('change', { ...settings.value, [key]: input.type === 'range' ? input.valueAsNumber : input.value });
}
</script>

<template>
    <fieldset :disabled="disabled" class="min-w-0 space-y-3 border-t border-slate-100 pt-3 text-xs">
        <div class="flex items-center gap-2">
            <span class="flex-1 font-semibold">{{ gradient ? 'Gradient' : 'Color overlay' }}</span>
            <span v-if="inherited" class="text-violet-700">Inherited</span>
            <button v-else-if="viewport !== 'desktop' && value" type="button" class="text-violet-700" @click="emit('clear')">Reset</button>
            <button
                type="button"
                role="switch"
                :aria-label="'Background ' + layer"
                :aria-checked="enabled"
                class="w-9 rounded-full p-0.5 transition-colors"
                :class="enabled ? 'bg-violet-600' : 'bg-slate-300'"
                @click="toggle"
            >
                <span class="block size-4 rounded-full bg-white shadow transition-transform" :class="enabled ? 'translate-x-4' : ''" />
            </button>
        </div>
        <template v-if="enabled">
            <div
                class="h-9 rounded-md border"
                :style="{
                    backgroundImage: gradient ? preview : undefined,
                    backgroundColor: gradient ? undefined : preview,
                    opacity: Number(settings.opacity) / 100,
                }"
            />
            <label v-if="gradient" class="flex items-center justify-between"
                >Type
                <select class="h-8 w-36 rounded-md border px-2" :value="settings.type" @change="update('type', $event)">
                    <option value="linear">Linear</option>
                    <option value="radial">Radial</option>
                </select>
            </label>
            <div class="flex gap-3">
                <label v-for="key in gradient ? ['from', 'to'] : ['color']" :key="key" class="flex-1 capitalize">
                    {{ key }}
                    <span class="mt-1 flex items-center gap-2 rounded-md border px-2 py-1 uppercase">
                        <input
                            type="color"
                            :aria-label="layer + ' ' + key"
                            class="size-6 cursor-pointer"
                            :value="settings[key]"
                            @input="update(key, $event)"
                        />
                        {{ settings[key] }}
                    </span>
                </label>
            </div>
            <label
                v-for="key in gradient && settings.type === 'linear' ? ['angle', 'opacity'] : ['opacity']"
                :key="key"
                class="flex items-center gap-3 capitalize"
            >
                {{ key }}
                <input
                    type="range"
                    class="min-w-0 flex-1 accent-violet-600"
                    :aria-label="layer + ' ' + key"
                    min="0"
                    :max="key === 'angle' ? 360 : 100"
                    :value="settings[key]"
                    @input="update(key, $event)"
                />
                <span class="w-10 text-right tabular-nums">{{ settings[key] }}{{ key === 'angle' ? '°' : '%' }}</span>
            </label>
            <p v-if="gradient" class="text-[11px] text-slate-500">Lower opacity to reveal the image underneath.</p>
        </template>
    </fieldset>
</template>
