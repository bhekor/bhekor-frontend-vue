import { apiData } from '@/lib/api';
import { onMounted, onUnmounted, ref } from 'vue';

export interface Notice {
    id: string;
    title: string;
    message: string;
    category: string;
    type: string;
    icon: string | null;
    image: string | null;
    action_url: string | null;
    created_at: string;
    read_at: string | null;
}
export const inboxApi = '/api/v1/notifications';
const changed = 'branble:inbox-changed';

// Keep list requests local to each surface and discard stale responses after mutations.
export function useInbox(recent = false) {
    const items = ref<Notice[]>([]),
        count = ref(0),
        page = ref(1),
        last = ref(1);
    const category = ref(''),
        status = ref(''),
        categories = ref<string[]>([]);
    const loading = ref(false),
        error = ref(''),
        saving = ref(false),
        visible = ref(!recent);
    let version = 0,
        timer: number;
    async function load() {
        const ticket = ++version;
        loading.value = true;
        error.value = '';
        try {
            if (!visible.value) {
                const { data } = await apiData<{ unread_count: number }>(inboxApi + '/unread-count');
                if (ticket === version) count.value = data.unread_count;
                return;
            }
            const query = new URLSearchParams({ page: String(page.value), per_page: recent ? '6' : '20' });
            if (category.value) query.set('category', category.value);
            if (status.value) query.set('status', status.value);
            const { data, meta } = await apiData<Notice[]>(inboxApi + '?' + query);
            if (ticket !== version) return;
            count.value = Number(meta.unread_count);
            categories.value = meta.categories as string[];
            last.value = Number(meta.last_page);
            if (page.value > last.value) {
                page.value = last.value;
                void load();
                return;
            }
            items.value = data;
        } catch {
            if (ticket === version) error.value = 'Could not load notifications.';
        } finally {
            if (ticket === version) loading.value = false;
        }
    }
    function refresh() {
        if (!saving.value) void load();
    }
    function poll() {
        if (!document.hidden && !loading.value) refresh();
    }
    onMounted(() => {
        refresh();
        timer = window.setInterval(poll, 30000);
        document.addEventListener('visibilitychange', poll);
        window.addEventListener(changed, refresh);
    });
    onUnmounted(() => {
        version++;
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', poll);
        window.removeEventListener(changed, refresh);
    });
    async function change(path: string, method = 'PATCH', destination?: string | null) {
        if (saving.value) return;
        saving.value = true;
        version++;
        loading.value = false;
        try {
            const { data } = await apiData<{ unread_count: number }>(inboxApi + path, { method });
            count.value = data.unread_count;
            saving.value = false;
            window.dispatchEvent(new Event(changed));
            if (destination && /^\/(?!\/)[a-zA-Z0-9_/-]*$/.test(destination)) window.location.assign(destination);
        } catch {
            error.value = 'Could not update notifications.';
        } finally {
            saving.value = false;
        }
    }
    function open(item: Notice) {
        return change('/' + item.id + '/read', 'PATCH', item.action_url);
    }
    function go(next: number) {
        page.value = next;
        items.value = [];
        refresh();
    }
    return { items, count, page, last, category, categories, status, loading, saving, error, visible, refresh, change, open, go };
}
