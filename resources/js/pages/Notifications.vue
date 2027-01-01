<script setup lang="ts">
import NotificationList from '@/components/inbox/NotificationList.vue';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { inboxApi, useInbox } from '@/composables/useInbox';
import AppLayout from '@/layouts/AppLayout.vue';
import { apiData } from '@/lib/api';
import { Head } from '@inertiajs/vue3';
import { Bell, CheckCheck, Inbox, LockKeyhole, SlidersHorizontal, Trash2 } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';
const { items, count, page, last, category, categories, status, loading, saving, error, refresh, change, open, go } = useInbox();
type Preference = { in_app: boolean; email: boolean; mandatory: boolean };
const preferences = ref<Record<string, Preference>>({}),
    busy = ref(false),
    failed = ref(false);
async function settings(key?: string, field?: 'email' | 'in_app') {
    busy.value = true;
    failed.value = false;
    try {
        const body = key && field ? { category: key, ...preferences.value[key], [field]: !preferences.value[key][field] } : null;
        preferences.value = (
            await apiData<Record<string, Preference>>(inboxApi + '/preferences', body ? { method: 'PUT', body: JSON.stringify(body) } : {})
        ).data;
    } catch {
        failed.value = true;
    } finally {
        busy.value = false;
    }
}
const confirmClear = ref(false);
const tabs = [
    { value: '', label: 'All' },
    { value: 'unread', label: 'Unread' },
    { value: 'read', label: 'Read' },
];
const options = computed(() => [
    { value: '', label: 'All categories' },
    ...categories.value.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) })),
]);
function filter(value: string) {
    status.value = value;
    go(1);
}
async function clearHistory() {
    await change('', 'DELETE');
    confirmClear.value = false;
}
onMounted(() => settings());
</script>
<template>
    <Head title="Notifications" />
    <AppLayout>
        <main class="mx-auto w-full max-w-[1700px] space-y-5 px-5 pb-8 pt-5 text-sm text-[#171626] md:px-7">
            <header class="flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-4">
                    <span class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                        ><Bell class="size-[22px]"
                    /></span>
                    <div>
                        <h1 class="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">Notifications</h1>
                        <p class="mt-1 text-[15px] text-[#25243e]">Review updates from your website and choose how you receive alerts.</p>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-3">
                    <Button
                        variant="outline"
                        class="h-11 rounded-[10px] border-[#d9d5e7] bg-white text-[13px] hover:text-red-600"
                        :disabled="saving || (!items.length && !category && !status)"
                        @click="confirmClear = true"
                        ><Trash2 class="size-4" />Clear history</Button
                    >
                    <Button
                        class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] text-white"
                        :disabled="!count || saving"
                        @click="change('/read-all')"
                        ><CheckCheck class="size-4" />Mark all as read</Button
                    >
                </div>
            </header>
            <div class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
                <section class="min-w-0 space-y-5" aria-label="Notification history">
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <div
                            role="group"
                            aria-label="Read status"
                            class="flex max-w-full gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec]/80 bg-white/80 p-1"
                        >
                            <button
                                v-for="tab in tabs"
                                :key="tab.value"
                                :aria-pressed="status === tab.value"
                                :disabled="saving"
                                class="flex h-[38px] shrink-0 items-center gap-2 rounded-[10px] px-3 font-semibold sm:px-4"
                                :class="status === tab.value ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'hover:bg-violet-50'"
                                @click="filter(tab.value)"
                            >
                                {{ tab.label
                                }}<span
                                    v-if="tab.value === 'unread'"
                                    class="rounded-full px-2 py-0.5 text-[11px]"
                                    :class="status === 'unread' ? 'bg-white/20' : 'bg-[#f0e7ff] text-violet-700'"
                                    >{{ count }}</span
                                >
                            </button>
                        </div>
                        <Select v-model="category" :options="options" :disabled="saving" aria-label="Category" class="sm:w-48" @change="go(1)" />
                    </div>
                    <div class="overflow-hidden rounded-[14px] border border-[#e2dfed]/80 bg-white shadow-[0_2px_8px_rgba(32,24,64,.035)]">
                        <div
                            v-if="!items.length && !loading && !error"
                            class="flex min-h-80 flex-col items-center justify-center px-6 py-12 text-center"
                            role="status"
                        >
                            <span class="mb-4 grid size-14 place-items-center rounded-2xl bg-[#f3edff] text-violet-700"
                                ><Inbox class="size-7"
                            /></span>
                            <h2 class="text-lg font-bold">
                                {{ status || category ? 'No notifications match your filters' : 'No notifications yet' }}
                            </h2>
                            <p class="mt-1.5 text-[#67657b]">
                                {{
                                    status || category
                                        ? 'Try a different category or read status.'
                                        : 'New updates from your website will appear here.'
                                }}
                            </p>
                            <Button
                                v-if="status || category"
                                variant="outline"
                                class="mt-5 rounded-[10px]"
                                @click="
                                    category = '';
                                    filter('');
                                "
                                >Reset filters</Button
                            >
                        </div>
                        <NotificationList v-else full v-bind="{ items, loading, error, saving }" @change="change" @open="open" @retry="refresh" />
                        <footer
                            v-if="last > 1"
                            class="flex flex-wrap items-center justify-between gap-3 border-t border-[#efedf3] p-4 text-[13px] text-[#67657b]"
                        >
                            Page {{ page }} of {{ last }}<Pagination :page="page" :total-pages="last" :disabled="loading || saving" @change="go" />
                        </footer>
                    </div>
                </section>
                <aside class="rounded-[14px] border border-[#e2dfed]/80 bg-white p-4 shadow-[0_2px_8px_rgba(32,24,64,.035)]">
                    <header class="mb-4 flex items-center gap-3">
                        <span class="grid size-10 place-items-center rounded-[10px] bg-[#f0e5ff] text-violet-700"
                            ><SlidersHorizontal class="size-5"
                        /></span>
                        <h2 class="text-[18px] font-extrabold tracking-tight">Delivery preferences</h2>
                    </header>
                    <p v-if="failed" class="mb-3 text-red-700" role="alert">
                        Could not load or save preferences. <button class="underline" @click="settings()">Reload</button>
                    </p>
                    <p v-if="busy && !Object.keys(preferences).length" role="status">Loading preferences…</p>
                    <table v-else class="w-full text-left text-[13px]" :aria-busy="busy">
                        <thead class="text-xs text-[#67657b]">
                            <tr>
                                <th class="pb-3 font-medium">Category</th>
                                <th class="w-16 pb-3 text-center font-medium">In-app</th>
                                <th class="w-16 pb-3 text-center font-medium">Email</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(pref, key) in preferences" :key="key" class="h-11 border-t border-[#efedf3]">
                                <th scope="row" class="font-medium capitalize [overflow-wrap:anywhere]">
                                    {{ key }} <LockKeyhole v-if="pref.mandatory" class="ml-1 inline size-3 text-[#77748a]" aria-label="Required" />
                                </th>
                                <td v-for="field in ['in_app', 'email'] as const" :key="field" class="text-center">
                                    <label class="inline-flex size-10 items-center justify-center">
                                        <input
                                            type="checkbox"
                                            role="switch"
                                            class="peer sr-only"
                                            :aria-label="key + ' ' + field"
                                            :checked="pref[field]"
                                            :disabled="busy || (field === 'in_app' ? pref.mandatory : !pref.in_app)"
                                            @click.prevent="settings(String(key), field)"
                                        />
                                        <span
                                            class="h-5 w-9 cursor-pointer rounded-full bg-[#dcd9e6] p-[3px] transition-colors after:block after:size-3.5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:bg-violet-600 peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-400 peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
                                        />
                                    </label>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <p class="mt-3 rounded-[10px] bg-[#f8f6fc] p-3 text-xs leading-5 text-[#615e76]">
                        Security and system alerts always appear in your inbox. Email alerts require a verified address and in-app delivery.
                    </p>
                </aside>
            </div>
            <ConfirmDialog
                v-model:open="confirmClear"
                title="Clear notification history?"
                description="This permanently deletes all your notifications, including those hidden by filters."
                confirm-label="Clear history"
                variant="destructive"
                :loading="saving"
                @confirm="clearHistory"
            />
        </main>
    </AppLayout>
</template>
