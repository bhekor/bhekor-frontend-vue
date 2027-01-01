<script setup lang="ts">
import { useInbox } from '@/composables/useInbox';
import { adminUrl } from '@/lib/admin-url';
import { Link } from '@inertiajs/vue3';
import { Bell } from 'lucide-vue-next';
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'radix-vue';
import NotificationList from './NotificationList.vue';
const { visible, count, items, loading, error, saving, change, refresh, open } = useInbox(true);
function toggle(value: boolean) {
    visible.value = value;
    if (value) refresh();
}
</script>
<template>
    <PopoverRoot :open="visible" @update:open="toggle">
        <PopoverTrigger class="relative rounded-lg p-2 hover:bg-white" :aria-label="'Notifications, ' + count + ' unread'"
            ><Bell class="size-[19px]" /><span
                v-if="count"
                class="absolute -right-1 -top-1 min-w-4 rounded-full bg-violet-600 px-1 text-[10px] font-semibold leading-4 text-white"
                >{{ count > 99 ? '99+' : count }}</span
            ></PopoverTrigger
        >
        <PopoverPortal>
            <PopoverContent
                align="end"
                :side-offset="10"
                :collision-padding="12"
                aria-label="Notifications"
                class="z-50 flex max-h-[min(80dvh,var(--radix-popover-content-available-height))] w-[min(24rem,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border bg-popover text-sm text-popover-foreground shadow-lg"
            >
                <div class="flex flex-wrap items-center justify-between gap-2 border-b p-4">
                    <h2 class="font-semibold">
                        Notifications <span class="text-xs text-muted-foreground">{{ count }} unread</span>
                    </h2>
                    <button :disabled="!count || saving" class="text-xs text-violet-600 disabled:opacity-50" @click="change('/read-all')">
                        Mark all as read
                    </button>
                </div>
                <NotificationList class="overflow-y-auto" v-bind="{ items, loading, error, saving }" @retry="refresh" @open="open" />
                <Link :href="adminUrl('/notifications')" class="border-t px-4 py-3 text-left font-medium text-violet-600 hover:bg-muted"
                    >View all notifications</Link
                >
            </PopoverContent>
        </PopoverPortal>
    </PopoverRoot>
</template>
