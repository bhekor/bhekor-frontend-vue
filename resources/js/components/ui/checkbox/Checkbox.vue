<script setup lang="ts">
/**
 * Themed checkbox for admin surfaces.
 * Default look matches Posts/Dashboard violet accents.
 */
import { cn } from '@/lib/utils';
import { Check, Minus } from 'lucide-vue-next'
import {
    CheckboxIndicator,
    CheckboxRoot,
    useForwardPropsEmits,
    type CheckboxRootEmits,
    type CheckboxRootProps,
} from 'radix-vue'
import { computed, type HTMLAttributes } from 'vue'

const props = withDefaults(
    defineProps<
        CheckboxRootProps & {
            class?: HTMLAttributes['class']
            size?: 'sm' | 'default'
        }
    >(),
    {
        size: 'default',
    },
)

const emits = defineEmits<CheckboxRootEmits>()

const delegatedProps = computed(() => {
    const { class: _, size: __, ...delegated } = props
    return delegated
})

const forwarded = useForwardPropsEmits(delegatedProps, emits)

const rootClass = computed(() =>
    cn(
        'peer shrink-0 rounded-[6px] border border-[#a7a3b8] bg-white text-white shadow-none transition-colors',
        'hover:border-violet-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200 focus-visible:ring-offset-0',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'data-[state=checked]:border-[#7c3aed] data-[state=checked]:bg-gradient-to-b data-[state=checked]:from-[#8b35f2] data-[state=checked]:to-[#641ddb]',
        'data-[state=indeterminate]:border-[#7c3aed] data-[state=indeterminate]:bg-gradient-to-b data-[state=indeterminate]:from-[#8b35f2] data-[state=indeterminate]:to-[#641ddb]',
        props.size === 'sm' ? 'size-4 rounded-[5px]' : 'size-[18px]',
        props.class,
    ),
)

const iconClass = computed(() => (props.size === 'sm' ? 'size-2.5 stroke-[3]' : 'size-3 stroke-[3]'))
</script>

<template>
    <CheckboxRoot v-bind="forwarded" :class="rootClass">
        <CheckboxIndicator class="flex h-full w-full items-center justify-center text-current">
            <slot>
                <Minus v-if="checked === 'indeterminate'" :class="iconClass" />
                <Check v-else :class="iconClass" />
            </slot>
        </CheckboxIndicator>
    </CheckboxRoot>
</template>
