<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { formatDateTime } from '@/lib/datetime';
import { Head, Link, router, useForm } from '@inertiajs/vue3';
import {
    Activity,
    CalendarDays,
    ChevronRight,
    Database,
    Download,
    ExternalLink,
    FileText,
    Fingerprint,
    Layers3,
    ListFilter,
    PanelRightOpen,
    Pencil,
    Puzzle,
    Search,
    Settings,
    ShieldCheck,
    UserRound,
    X,
} from 'lucide-vue-next';
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';

type Category = 'content' | 'users' | 'system' | 'security' | 'runtime';
interface ActivityEntry {
    id: number;
    category: Category;
    action: string;
    subject: string;
    details?: string;
    actor: string;
    actor_id: string;
    role?: string;
    timestamp: string | null;
    href?: string;
    ip?: string;
    object_type: string;
    object_id?: string;
}
const props = defineProps<{
    entries: ActivityEntry[];
    total: number;
    counts: Partial<Record<Category, number>>;
    actors: { actor_id: string; name: string }[];
    actions: string[];
    filters: Record<string, string>;
    preferences: { days: number; capture_ip: boolean };
    canManage: boolean;
}>();
const defaults = {
    category: '',
    actor: '',
    action: '',
    search: '',
    start: '',
    end: '',
    type: '',
    object: '',
    sort: 'created_at',
    direction: 'desc',
    perPage: 10,
};
const f = reactive({ ...defaults, ...props.filters, perPage: Number(props.filters.perPage || 10) });
const pageNo = computed(() => Number(props.filters.page || 1));
const pageCount = computed(() => Math.max(1, Math.ceil(props.total / f.perPage)));
const retentionOptions = [
    { value: 90, label: '90 days' },
    { value: 180, label: '180 days' },
    { value: 365, label: '1 year' },
    { value: 0, label: 'Forever' },
];
const pageSizes = [10, 25, 50].map((value) => ({ value, label: value + ' per page' }));
const actorOptions = computed(() => [
    { value: '', label: 'All Users' },
    ...props.actors.map((u) => ({ value: u.actor_id, label: u.name + ' (#' + u.actor_id + ')' })),
]);
const actionOptions = computed(() => [{ value: '', label: 'All Actions' }, ...props.actions.map((value) => ({ value, label: value }))]);
const confirmRetention = ref(false);
const selected = ref<number | null>(),
    selectedIds = ref<number[]>([]),
    bulk = ref(''),
    notice = ref(''),
    settingsOpen = ref('');
const form = useForm({ ...props.preferences });
const detail = computed(() => (selected.value === null ? null : (props.entries.find((e) => e.id === selected.value) ?? props.entries[0])));
const categories = computed(() => [
    { id: '', label: 'All Activity', count: Object.values(props.counts).reduce((a, b) => a + Number(b), 0) },
    ...(['content', 'users', 'system', 'security', 'runtime'] as const).map((id) => ({
        id,
        label: id[0].toUpperCase() + id.slice(1),
        count: Number(props.counts[id] || 0),
    })),
]);
const sourceOptions = computed(() => categories.value.map(({ id, label }) => ({ value: id, label: id ? label : 'All Sources' })));
const pageSelection = computed(() => {
    const count = props.entries.filter((e) => selectedIds.value.includes(e.id)).length;
    return count === 0 ? false : count === props.entries.length ? true : ('indeterminate' as const);
});
const invalid = computed(() => Boolean(f.start && f.end && f.start > f.end));
let timer: ReturnType<typeof setTimeout>;
function params() {
    return Object.fromEntries(
        Object.entries(f)
            .filter(([key, value]) => key !== 'page' && key !== 'ids' && value !== '' && value != null)
            .map(([key, value]) => [key, String(value)]),
    );
}
function visit(page: number) {
    clearTimeout(timer);
    if (invalid.value) return;
    router.get(
        adminUrl('/activity'),
        { ...params(), page },
        {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onSuccess: () => {
                selected.value = undefined;
            },
        },
    );
}
watch(f, () => {
    clearTimeout(timer);
    selectedIds.value = [];
    timer = setTimeout(() => visit(1), 250);
});
onBeforeUnmount(() => clearTimeout(timer));
function reset(values: Partial<typeof defaults> = {}) {
    Object.assign(f, defaults, values);
}
function sortBy(key: string) {
    f.direction = f.sort === key && f.direction === 'asc' ? 'desc' : 'asc';
    f.sort = key;
}
function togglePage(checked: boolean | 'indeterminate') {
    const ids = props.entries.map((e) => e.id);
    selectedIds.value = checked === true ? [...new Set([...selectedIds.value, ...ids])] : selectedIds.value.filter((id) => !ids.includes(id));
}
function exportLogs(ids: number[] = []) {
    const query = new URLSearchParams(params());
    ids.forEach((id) => query.append('ids[]', String(id)));
    window.location.assign(adminUrl('/activity/export') + '?' + query);
}
function openSettings(mode: string) {
    form.clearErrors();
    Object.assign(form, props.preferences);
    settingsOpen.value = mode;
}
function save() {
    if (settingsOpen.value === 'retention' && form.days && (!props.preferences.days || form.days < props.preferences.days)) {
        confirmRetention.value = true;
        return;
    }
    submitSettings();
}
function submitSettings() {
    confirmRetention.value = false;
    const retention = settingsOpen.value === 'retention';
    form.transform((data) => (retention ? { days: data.days } : { capture_ip: data.capture_ip })).put(adminUrl('/activity/settings'), {
        preserveState: true,
        onSuccess: () => {
            settingsOpen.value = '';
            notice.value = 'Settings saved.';
            reset();
            selectedIds.value = [];
            selected.value = undefined;
        },
        onError: () => {
            notice.value = 'Unable to save settings.';
        },
    });
}
function iconFor(entry: ActivityEntry) {
    if (entry.category === 'security') return ShieldCheck;
    if (entry.category === 'users') return UserRound;
    if (entry.category === 'runtime') return Layers3;
    if (entry.category === 'system')
        return entry.action.toLowerCase().includes('backup') ? Database : entry.action.toLowerCase().includes('plugin') ? Puzzle : Settings;
    return entry.action.toLowerCase().includes('updated') ? Pencil : FileText;
}
function badgeClass(category: Category) {
    return category === 'security'
        ? 'bg-[#fee5e6] text-[#c52630]'
        : category === 'users'
          ? 'bg-[#e4edff] text-[#2858bd]'
          : category === 'system'
            ? 'bg-[#dcf7e5] text-[#12783d]'
            : category === 'runtime'
              ? 'bg-[#efe2ff] text-[#6924c9]'
              : 'bg-[#eee1ff] text-[#6823c7]';
}
</script>

<template>
    <Head title="Activity & Logs" /><AppLayout
        ><div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-5 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <span class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                            ><Activity class="size-[22px]"
                        /></span>
                        <div>
                            <h1 class="text-[22px] font-extrabold leading-tight tracking-[-.03em]">Activity &amp; Logs</h1>
                            <p class="mt-1 text-[14px]">Monitor website activity, user actions, content changes, and system events.</p>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-3">
                        <Button
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#d9d5e7] bg-white px-5"
                            :disabled="invalid || !total"
                            @click="exportLogs()"
                            ><Download class="mr-2 size-4" />Export Logs</Button
                        ><Button
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#d9d5e7] bg-white px-5"
                            v-if="canManage"
                            @click="openSettings('retention')"
                            ><Database class="mr-2 size-5" />Retention Settings</Button
                        ><Button
                            class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5"
                            v-if="canManage"
                            @click="openSettings('logging')"
                            ><Settings class="mr-2 size-4" />Log Settings</Button
                        >
                    </div>
                </section>
                <p v-if="selectedIds.length > 200" role="alert">
                    Select at most 200 entries per CSV. <Button variant="ghost" @click="selectedIds = []">Clear selection</Button>
                </p>
                <p v-if="notice" class="rounded-lg bg-violet-50 p-3 text-sm text-violet-800">
                    {{ notice }}<Button variant="ghost" size="icon" aria-label="Dismiss" class="ml-2 font-bold" @click="notice = ''">×</Button>
                </p>
                <section v-if="settingsOpen" class="flex flex-wrap items-end gap-3 rounded-xl border border-violet-200 bg-white p-4">
                    <template v-if="settingsOpen === 'retention'"
                        ><div>
                            <h2 class="font-bold">Log retention</h2>
                            <p class="text-xs text-slate-600">
                                Daily cleanup removes expired activity copies only. Original audit and workflow records are preserved.
                            </p>
                        </div>
                        <Select
                            size="sm"
                            class="w-auto max-w-full sm:max-w-[260px]"
                            aria-label="Log retention"
                            :model-value="form.days"
                            :options="retentionOptions"
                            @update:model-value="form.days = Number($event)" /></template
                    ><label v-else><Checkbox v-model:checked="form.capture_ip" /> Record IP addresses for future web activity</label
                    ><Button :disabled="form.processing" class="bg-violet-700" @click="save">Save Settings</Button
                    ><Button variant="ghost" size="icon" class="ml-auto p-2" aria-label="Close settings" @click="settingsOpen = ''"
                        ><X class="size-4"
                    /></Button>
                </section>
                <div class="grid items-start gap-5" :class="{ 'xl:grid-cols-[minmax(0,1fr)_310px]': detail }">
                    <section class="min-w-0">
                        <nav class="mb-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec] bg-white p-1">
                            <Button
                                variant="ghost"
                                v-for="item in categories"
                                :key="item.id"
                                class="flex h-10 shrink-0 items-center gap-2 rounded-[10px] px-4 text-[13px] font-semibold"
                                :class="f.category === item.id ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'hover:bg-violet-50'"
                                @click="f.category = item.id"
                            >
                                {{ item.label
                                }}<span
                                    class="rounded-full px-2 py-0.5 text-[10px]"
                                    :class="f.category === item.id ? 'bg-white/20' : 'bg-[#f0eef6]'"
                                    >{{ item.count.toLocaleString() }}</span
                                >
                            </Button>
                        </nav>
                        <div class="mb-4 flex flex-wrap items-center gap-2.5">
                            <label class="relative w-full max-w-[278px]"
                                ><Search class="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2" /><Input
                                    v-model="f.search"
                                    maxlength="255"
                                    class="h-10 w-full rounded-[9px] border border-[#dfdbea] bg-white pl-10 pr-3 text-[12px] shadow-sm outline-none"
                                    placeholder="Search logs..." /></label
                            ><Select
                                size="sm"
                                class="w-auto max-w-full sm:max-w-[260px]"
                                aria-label="Filter by user"
                                v-model="f.actor"
                                :options="actorOptions"
                            /><Select
                                size="sm"
                                class="w-auto max-w-full sm:max-w-[260px]"
                                aria-label="Filter by action"
                                v-model="f.action"
                                :options="actionOptions"
                            /><Select
                                size="sm"
                                class="w-auto max-w-full sm:max-w-[260px]"
                                aria-label="Filter by source"
                                v-model="f.category"
                                :options="sourceOptions"
                            />
                            <div
                                role="group"
                                aria-label="Date range"
                                class="flex h-10 max-w-full items-center gap-2 rounded-[9px] border border-[#dfdbea] bg-white px-3 text-[12px]"
                            >
                                <CalendarDays class="size-4" /><Input
                                    type="date"
                                    class="h-8 w-[120px] border-0 p-0 shadow-none md:text-xs"
                                    v-model="f.start"
                                    aria-label="Start date"
                                /><span>–</span
                                ><Input type="date" class="h-8 w-[120px] border-0 p-0 shadow-none md:text-xs" v-model="f.end" aria-label="End date" />
                            </div>
                            <Button variant="outline" @click="reset()">Clear filters</Button
                            ><span v-if="invalid" role="alert">End date must follow start date.</span
                            ><span v-if="f.object">History for {{ f.type }} #{{ f.object }}</span>
                        </div>
                        <div class="overflow-hidden rounded-[13px] border border-[#e5e2ed] bg-white shadow-[0_2px_8px_rgba(42,33,72,.04)]">
                            <div class="overflow-x-auto">
                                <table class="w-full min-w-[890px] border-collapse text-left">
                                    <thead class="h-[42px] border-b border-[#eeeaf4] text-[11px] font-bold">
                                        <tr>
                                            <th class="w-12 px-4">
                                                <Checkbox
                                                    aria-label="Select all visible logs"
                                                    :disabled="!entries.length"
                                                    :checked="pageSelection"
                                                    @update:checked="togglePage"
                                                />
                                            </th>
                                            <th class="px-2">
                                                <Button variant="ghost" class="h-auto p-0 font-bold text-inherit" @click="sortBy('action')">
                                                    Activity {{ f.sort === 'action' ? (f.direction === 'asc' ? '↑' : '↓') : '↕' }}
                                                </Button>
                                            </th>
                                            <th class="px-2">User</th>
                                            <th class="px-2">Source</th>
                                            <th class="px-2">IP Address</th>
                                            <th class="px-2">
                                                <Button variant="ghost" class="h-auto p-0 font-bold text-inherit" @click="sortBy('created_at')">
                                                    Date &amp; Time {{ f.sort === 'created_at' ? (f.direction === 'asc' ? '↑' : '↓') : '↕' }}
                                                </Button>
                                            </th>
                                            <th class="w-9" />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr
                                            v-for="entry in entries"
                                            :key="entry.id"
                                            class="h-[54px] cursor-pointer border-b border-[#f0edf5] last:border-0 hover:bg-[#faf8ff]"
                                            :class="detail?.id === entry.id ? 'bg-[#f2eaff]' : ''"
                                            @click="selected = entry.id"
                                        >
                                            <td class="px-4">
                                                <Checkbox
                                                    :checked="selectedIds.includes(entry.id)"
                                                    :aria-label="`Select ${entry.action}`"
                                                    @click.stop
                                                    @update:checked="
                                                        !$event
                                                            ? (selectedIds = selectedIds.filter((id) => id !== entry.id))
                                                            : (selectedIds = [...selectedIds, entry.id])
                                                    "
                                                />
                                            </td>
                                            <td class="px-2">
                                                <div class="flex min-w-[300px] items-center gap-2.5">
                                                    <span
                                                        class="grid size-10 shrink-0 place-items-center rounded-[10px]"
                                                        :class="badgeClass(entry.category)"
                                                        ><component :is="iconFor(entry)" class="size-5"
                                                    /></span>
                                                    <div class="min-w-0">
                                                        <b class="block truncate text-[12px] leading-4">{{ entry.action }}</b
                                                        ><span class="block max-w-[300px] truncate text-[11px] text-[#37344a]">{{
                                                            entry.subject
                                                        }}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td class="px-2">
                                                <div class="flex items-center gap-2">
                                                    <span
                                                        class="grid size-9 shrink-0 place-items-center rounded-full bg-[#e8ddff] text-[12px] font-bold text-violet-800"
                                                        >{{
                                                            entry.actor === 'System'
                                                                ? '⚙'
                                                                : entry.actor
                                                                      .split(' ')
                                                                      .map((v) => v[0])
                                                                      .join('')
                                                        }}</span
                                                    >
                                                    <div class="min-w-[120px]">
                                                        <b class="block whitespace-nowrap text-[11px]">{{ entry.actor }}</b
                                                        ><span class="text-[10px]">{{ entry.role || '—' }}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td class="px-2">
                                                <span
                                                    class="rounded-full px-3 py-1 text-[10px] font-bold capitalize"
                                                    :class="badgeClass(entry.category)"
                                                    >{{ entry.category }}</span
                                                >
                                            </td>
                                            <td class="px-2 text-[11px]">{{ entry.ip || '—' }}</td>
                                            <td class="px-2 text-[11px] leading-4">
                                                <span class="block whitespace-nowrap">{{
                                                    entry.timestamp
                                                        ? new Date(entry.timestamp).toLocaleDateString('en-US', {
                                                              month: 'short',
                                                              day: 'numeric',
                                                              year: 'numeric',
                                                          })
                                                        : '—'
                                                }}</span
                                                >{{
                                                    entry.timestamp
                                                        ? new Date(entry.timestamp).toLocaleTimeString('en-US', {
                                                              hour: '2-digit',
                                                              minute: '2-digit',
                                                          })
                                                        : ''
                                                }}
                                            </td>
                                            <td class="px-2">
                                                <Button
                                                    variant="ghost"
                                                    class="rounded p-1 hover:bg-violet-100"
                                                    aria-label="View activity details"
                                                    @click.stop="selected = entry.id"
                                                >
                                                    <PanelRightOpen class="size-4" />
                                                </Button>
                                            </td>
                                        </tr>
                                        <tr v-if="!entries.length">
                                            <td colspan="7" class="p-10 text-center text-sm text-slate-500">No activity matches your filters.</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        <footer class="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12px]">
                            <div class="flex gap-2">
                                <Select
                                    size="sm"
                                    class="w-auto max-w-full sm:max-w-[260px]"
                                    aria-label="Bulk actions"
                                    v-model="bulk"
                                    :options="[
                                        { value: '', label: 'Bulk Actions' },
                                        { value: 'export', label: 'Export selected' },
                                    ]"
                                /><Button
                                    variant="outline"
                                    class="h-10 rounded-[9px] border-violet-400 text-violet-800"
                                    :disabled="!bulk || !selectedIds.length || selectedIds.length > 200 || invalid"
                                    @click="exportLogs(selectedIds)"
                                    >Apply ({{ selectedIds.length }})</Button
                                >
                            </div>
                            <span
                                >Showing {{ entries.length ? (pageNo - 1) * f.perPage + 1 : 0 }}–{{ Math.min(pageNo * f.perPage, total) }} of
                                {{ total.toLocaleString() }} logs</span
                            ><Select
                                size="sm"
                                class="w-auto max-w-full sm:max-w-[260px]"
                                aria-label="Logs per page"
                                :model-value="f.perPage"
                                :options="pageSizes"
                                @update:model-value="f.perPage = Number($event)"
                            />
                            <Pagination :page="pageNo" :total-pages="pageCount" :disabled="invalid" @change="visit" />
                        </footer>
                    </section>
                    <aside v-if="detail" class="rounded-[14px] border border-[#e5e2ed] bg-white p-4 shadow-[0_2px_8px_rgba(42,33,72,.04)]">
                        <div class="flex items-center justify-between">
                            <h2 class="text-[17px] font-extrabold">Activity Details</h2>
                            <Button variant="ghost" class="rounded p-1 hover:bg-slate-100" aria-label="Close details" @click="selected = null">
                                <X class="size-4" />
                            </Button>
                        </div>
                        <div class="mt-5 flex items-center gap-3">
                            <span class="grid size-12 place-items-center rounded-[11px]" :class="badgeClass(detail.category)"
                                ><component :is="iconFor(detail)" class="size-6"
                            /></span>
                            <h3 class="text-[15px] font-extrabold">{{ detail.action }}</h3>
                        </div>
                        <p class="mt-3 border-b border-[#efedf3] pb-3 text-[13px] leading-5">{{ detail.subject }}</p>
                        <p class="break-words text-sm">{{ detail.details }}</p>
                        <div class="space-y-3 py-3 text-[12px]">
                            <div class="flex items-center gap-3">
                                <span class="grid size-8 place-items-center rounded-full bg-violet-100 font-bold text-violet-800">{{
                                    detail.actor === 'System'
                                        ? '⚙'
                                        : detail.actor
                                              .split(' ')
                                              .map((v) => v[0])
                                              .join('')
                                }}</span>
                                <div>
                                    <b class="block">{{ detail.actor }}</b
                                    ><span>{{ detail.role || '—' }}</span>
                                </div>
                            </div>
                            <div class="flex items-center gap-3">
                                <CalendarDays class="size-5" />{{ detail.timestamp ? formatDateTime(detail.timestamp) : 'Date unavailable' }}
                            </div>
                            <div class="flex items-center gap-3">
                                <Fingerprint class="size-5" />IP Address: <b>{{ detail.ip || '—' }}</b>
                            </div>
                            <div class="flex items-center gap-3">
                                <ListFilter class="size-5" />Source:
                                <span class="rounded-full px-2 py-0.5 capitalize" :class="badgeClass(detail.category)">{{ detail.category }}</span>
                            </div>
                            <div class="flex items-center gap-3">
                                <Database class="size-5" />Object Type: <b>{{ detail.object_type || 'Content' }}</b>
                            </div>
                            <div class="flex items-center gap-3">
                                <span class="text-lg font-bold">#</span>Object ID: <b>{{ detail.object_id || '—' }}</b>
                            </div>
                            <Link
                                v-if="detail.href"
                                :href="adminUrl(detail.href)"
                                class="flex items-center gap-2 font-bold text-violet-700 hover:underline"
                                >View related item <ExternalLink class="size-4"
                            /></Link>
                        </div>
                        <div class="border-t border-[#efedf3] pt-3">
                            <h3 class="mb-2 text-[14px] font-extrabold">Related Actions</h3>
                            <Button
                                variant="ghost"
                                class="flex h-9 w-full items-center gap-2 px-1 text-left text-[12px] hover:text-violet-700"
                                @click="reset({ actor: detail.actor_id })"
                            >
                                <Pencil class="size-4" />View all actions by this user<ChevronRight class="ml-auto size-4" /></Button
                            ><Button
                                variant="ghost"
                                class="flex h-9 w-full items-center gap-2 px-1 text-left text-[12px] hover:text-violet-700"
                                v-if="detail.object_id"
                                @click="reset({ type: detail.object_type, object: detail.object_id })"
                            >
                                <FileText class="size-4" />View this item's history<ChevronRight class="ml-auto size-4" /></Button
                            ><Button
                                variant="ghost"
                                class="flex h-9 w-full items-center gap-2 px-1 text-left text-[12px] hover:text-violet-700"
                                @click="reset({ category: detail.category })"
                            >
                                <Activity class="size-4" />View related activity<ChevronRight class="ml-auto size-4" />
                            </Button>
                        </div>
                    </aside>
                </div>
                <ConfirmDialog
                    v-model:open="confirmRetention"
                    title="Shorten log retention?"
                    description="Daily cleanup will permanently remove older activity entries. Original audit and workflow records will be preserved."
                    variant="destructive"
                    confirm-label="Shorten retention"
                    @confirm="submitSettings"
                />
            </main></div
    ></AppLayout>
</template>
