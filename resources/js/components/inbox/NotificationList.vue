<script setup lang="ts">
import type { Notice } from '@/composables/useInbox';
import { formatTimeAgo } from '@vueuse/core';
import { ArrowUpRight, Bell, FileText, Shield, Trash2, User } from 'lucide-vue-next';
function relative(date: string) {
    return formatTimeAgo(new Date(date));
}
defineProps<{ items: Notice[]; loading: boolean; error: string; saving: boolean; full?: boolean }>();
defineEmits<{ open: [Notice]; change: [string, string?]; retry: [] }>();
const icons = new Map([
    ['content', FileText],
    ['security', Shield],
    ['users', User],
]);
</script>
<template>
    <div :aria-busy="loading" class="text-sm">
        <div v-if="error" role="alert" :class="full ? 'p-5 text-center' : 'p-4 text-left'">{{ error }} <button class="underline" @click="$emit('retry')">Retry</button></div>
        <div v-else-if="!items.length" class="text-muted-foreground" :class="full ? 'py-10 text-center' : 'flex items-center gap-3 p-4 text-left'" role="status">
            <Bell :class="full ? 'mx-auto mb-3 size-6' : 'size-4 shrink-0'" />{{ loading ? 'Loading notifications…' : 'No notifications here' }}
        </div>
        <ul v-else class="divide-y">
            <li v-for="item in items" :key="item.id" :class="[!item.read_at && 'bg-violet-500/5', full && 'lg:flex lg:items-center']">
                <button
                    class="flex w-full min-w-0 gap-3 p-4 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset"
                    :disabled="saving"
                    @click="$emit('open', item)"
                >
                    <img v-if="item.image" :src="item.image" alt="" class="size-9 rounded-full object-cover" />
                    <span v-else class="grid size-9 shrink-0 place-items-center rounded-full bg-violet-500/10 text-violet-600"
                        ><component :is="icons.get(item.icon || item.category) || Bell" class="size-4"
                    /></span>
                    <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        <span class="block font-medium" :class="!item.read_at && 'font-semibold'"
                            >{{ item.title }} <ArrowUpRight v-if="item.action_url" class="inline size-3"
                        /></span>
                        <span class="mt-1 text-muted-foreground" :class="full ? 'block' : 'line-clamp-2'">{{ item.message }}</span>
                        <span
                            v-if="full"
                            class="mr-2 mt-2 inline-block rounded-md bg-[#f0eef6] px-2 py-0.5 text-[11px] font-medium capitalize text-[#57536c]"
                            >{{ item.category }}</span
                        ><time
                            :datetime="item.created_at"
                            :title="new Date(item.created_at).toLocaleString()"
                            :class="full ? 'inline-block' : 'block'"
                            class="mt-2 text-xs text-muted-foreground"
                            >{{ relative(item.created_at) }}</time
                        >
                    </span>
                    <span v-if="!item.read_at" class="mt-1.5 size-2 shrink-0 rounded-full bg-violet-600"><span class="sr-only">Unread</span></span>
                </button>
                <div v-if="full" class="flex shrink-0 items-center gap-4 pb-4 pl-16 text-xs font-medium lg:p-5">
                    <button
                        :disabled="saving"
                        class="text-violet-700 hover:underline"
                        @click="$emit('change', '/' + item.id + (item.read_at ? '/unread' : '/read'))"
                    >
                        Mark as {{ item.read_at ? 'unread' : 'read' }}
                    </button>
                    <button :disabled="saving" class="flex items-center gap-1 text-red-600" @click="$emit('change', '/' + item.id, 'DELETE')">
                        <Trash2 class="size-3.5" />Delete
                    </button>
                </div>
            </li>
        </ul>
    </div>
</template>
