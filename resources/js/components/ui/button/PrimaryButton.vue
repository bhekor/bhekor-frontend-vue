<script setup lang="ts">
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-vue-next';
import { Primitive, type PrimitiveProps } from 'radix-vue';
import { computed, type Component, type HTMLAttributes } from 'vue';
import { buttonVariants, type ButtonVariants } from '.';

export type PrimaryButtonDisplayVariant = 'text-only' | 'icon-with-text' | 'icon-only';

interface Props extends PrimitiveProps {
    /** Optional Lucide or custom outline icon rendered before the label (or alone for icon-only). */
    icon?: Component;
    /** Explicit layout mode; inferred automatically when omitted. */
    displayVariant?: PrimaryButtonDisplayVariant;
    size?: ButtonVariants['size'];
    loading?: boolean;
    disabled?: boolean;
    type?: 'button' | 'submit' | 'reset';
    class?: HTMLAttributes['class'];
}

const props = withDefaults(defineProps<Props>(), {
    as: 'button',
    size: 'default',
    loading: false,
    disabled: false,
    type: 'button',
});

const slots = defineSlots<{
    default?: () => unknown;
    icon?: () => unknown;
}>();

const resolvedSize = computed<ButtonVariants['size']>(() => {
    if (props.displayVariant === 'icon-only') {
        return 'icon';
    }
    return props.size;
});

const showIcon = computed(() => props.displayVariant !== 'text-only' && (Boolean(props.icon) || Boolean(slots.icon) || props.loading));
const showLabel = computed(() => props.displayVariant !== 'icon-only' && Boolean(slots.default));
</script>

<template>
    <Primitive
        :as="as"
        :as-child="asChild"
        :type="as === 'button' && !asChild ? type : undefined"
        :disabled="as === 'button' && !asChild ? disabled || loading : undefined"
        :aria-busy="loading || undefined"
        :aria-disabled="disabled || loading || undefined"
        :class="
            cn(
                buttonVariants({ variant: 'primary', size: resolvedSize }),
                (disabled || loading) && 'pointer-events-none opacity-50',
                props.class,
            )
        "
    >
        <template v-if="asChild">
            <slot />
        </template>
        <template v-else>
            <Loader2 v-if="loading" class="size-4 animate-spin text-white" aria-hidden="true" />
            <slot v-else-if="showIcon && slots.icon" name="icon" />
            <component :is="icon" v-else-if="showIcon && icon" class="size-4 text-white" :stroke-width="1.85" aria-hidden="true" />
            <slot v-if="showLabel" />
        </template>
    </Primitive>
</template>
