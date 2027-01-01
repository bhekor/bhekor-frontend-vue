<script setup lang="ts">
/**
 * A single toast card: icon, optional title/message, optional action button,
 * accessible close button and optional progress indicator.
 *
 * All user-provided copy is rendered through text interpolation (never v-html)
 * so notification content is treated as plain text.
 */
import { X } from 'lucide-vue-next';
import { computed } from 'vue';
import type { Notification } from '../types';
import { actionColorClasses } from '../ui/classes';
import ToastIcon from './ToastIcon.vue';
import ToastProgress from './ToastProgress.vue';

const props = withDefaults(
    defineProps<{
        notification: Notification;
        pauseOnHover?: boolean;
        animations?: boolean;
    }>(),
    {
        pauseOnHover: true,
        animations: true,
    },
);

const emit = defineEmits<{
    dismiss: [id: string];
    pause: [id: string];
    resume: [id: string];
}>();

const role = computed(() => (props.notification.type === 'error' ? 'alert' : 'status'));
const ariaLive = computed(() => (props.notification.type === 'error' ? 'assertive' : 'polite'));
const actionClass = computed(() => actionColorClasses[props.notification.type]);

function onPointerEnter(): void {
    if (props.pauseOnHover && !props.notification.exiting) {
        emit('pause', props.notification.id);
    }
}

function onPointerLeave(): void {
    if (props.pauseOnHover && !props.notification.exiting) {
        emit('resume', props.notification.id);
    }
}

function onFocusIn(): void {
    if (props.pauseOnHover && !props.notification.exiting) {
        emit('pause', props.notification.id);
    }
}

function onFocusOut(event: FocusEvent): void {
    if (!props.pauseOnHover || props.notification.exiting) {
        return;
    }
    const next = event.relatedTarget as Node | null;
    const current = event.currentTarget as HTMLElement | null;
    if (!next || !current || !current.contains(next)) {
        emit('resume', props.notification.id);
    }
}

function dismiss(): void {
    emit('dismiss', props.notification.id);
}

/**
 * Run the action callback safely. User callbacks that throw or reject must
 * never break the toast lifecycle, so errors are swallowed here.
 */
function runAction(): void {
    const action = props.notification.action;
    if (!action) {
        return;
    }

    try {
        const result = action.onClick();
        if (result instanceof Promise) {
            void result.catch(() => undefined);
        }
    } catch {
        // Action callbacks are application code; keep the toast usable.
    }

    if (action.dismissOnClick !== false) {
        emit('dismiss', props.notification.id);
    }
}
</script>

<template>
    <li
        class="bkr-toast pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-xl border border-border bg-card p-3.5 pr-3 text-card-foreground shadow-lg shadow-black/5 transition-colors dark:shadow-black/30 sm:w-[380px]"
        :class="[
            animations ? 'bkr-toast--animated' : '',
            notification.exiting ? 'bkr-toast--exiting' : '',
            notification.paused ? 'bkr-toast--paused' : '',
        ]"
        :role="role"
        :aria-live="ariaLive"
        aria-atomic="true"
        :data-type="notification.type"
        :data-toast-id="notification.id"
        @mouseenter="onPointerEnter"
        @mouseleave="onPointerLeave"
        @focusin="onFocusIn"
        @focusout="onFocusOut"
        @keydown.esc="dismiss"
    >
        <ToastIcon :type="notification.type" />

        <div class="min-w-0 flex-1">
            <p v-if="notification.title" class="text-sm font-semibold leading-5 text-foreground">
                {{ notification.title }}
            </p>
            <p v-if="notification.message" class="text-sm leading-5 text-muted-foreground" :class="notification.title ? 'mt-0.5' : ''">
                {{ notification.message }}
            </p>
            <button
                v-if="notification.action"
                type="button"
                class="mt-1.5 inline-flex items-center rounded-md text-sm font-semibold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                :class="actionClass"
                @click="runAction"
            >
                {{ notification.action.label }}
            </button>
        </div>

        <button
            v-if="notification.dismissible"
            type="button"
            class="-mr-1 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Dismiss notification"
            @click="dismiss"
        >
            <X class="size-4" aria-hidden="true" />
        </button>

        <ToastProgress
            v-if="notification.showProgress && notification.duration > 0"
            :type="notification.type"
            :duration="notification.duration"
            :paused="notification.paused"
        />
    </li>
</template>
