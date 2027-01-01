<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next';
import { nextTick, ref, useId, type Component } from 'vue';

const props = defineProps<{ title: string; icon: Component; expanded: boolean; keepMounted?: boolean }>();
const emit = defineEmits<{ toggle: [] }>();
const id = useId();
const trigger = ref<HTMLButtonElement>();

async function toggle() {
    emit('toggle');
    await nextTick();
    // Closing a long section above this one can move the new heading offscreen.
    if (props.expanded) trigger.value?.scrollIntoView({ block: 'nearest' });
}
</script>

<template>
    <section class="rounded-xl" :class="expanded && 'bg-[#faf9fd] shadow-[0_3px_10px_rgba(40,26,72,0.06)]'">
        <h3>
            <button
                ref="trigger"
                type="button"
                class="flex min-h-11 w-full scroll-mt-3 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600"
                :class="expanded ? 'rounded-b-none bg-[#eee6ff] text-[#4c1d95]' : 'bg-[#f5f5f9] text-[#29243c] hover:bg-[#efedf6]'"
                :aria-expanded="expanded"
                :aria-controls="id"
                @click="toggle"
            >
                <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-white" :class="expanded ? 'text-violet-700' : 'text-[#645e78]'">
                    <component :is="icon" class="size-4" aria-hidden="true" />
                </span>
                <span class="min-w-0 flex-1 break-words">{{ title }}</span>
                <ChevronDown class="size-4 shrink-0 motion-safe:transition-transform" :class="expanded && 'rotate-180'" aria-hidden="true" />
            </button>
        </h3>
        <div v-show="expanded" :id="id" class="px-1 pb-4 pt-3">
            <slot v-if="expanded || keepMounted" />
        </div>
    </section>
</template>
