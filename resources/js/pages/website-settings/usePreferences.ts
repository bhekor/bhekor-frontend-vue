import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import { apiFieldErrorsToMap } from '@/lib/api';
import { getSettingsGroup, updateSettingsGroup } from '@/lib/settings-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { SettingsGroup } from '@/types/settings';
import { computed, onMounted, ref, type Ref } from 'vue';

export function usePreferences<T extends Record<string, unknown>>(group: string, initial: T, aliases: Record<string, string> = {}) {
    const { canUpdateSettings } = useCmsPermissions();
    const clone = (value: T): T => JSON.parse(JSON.stringify(value));
    const form = ref(clone(initial)) as Ref<T>;
    const baseline = ref(clone(initial)) as Ref<T>;
    let defaults = clone(initial);
    const loading = ref(true);
    const saving = ref(false);
    const ready = ref(false);
    const error = ref('');
    const writable = new Set<string>();
    const disabled = computed(() => !ready.value || saving.value || !canUpdateSettings.value);
    const dirty = computed(() => JSON.stringify(form.value) !== JSON.stringify(baseline.value));
    useUnsavedChanges(dirty);
    const key = (field: string) => aliases[field] ?? group + '.' + field.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
    function apply(data: SettingsGroup) {
        const settings = new Map(data.settings.map((item) => [item.key, item]));
        const next: Record<string, unknown> = {};
        const resetValues: Record<string, unknown> = {};
        writable.clear();
        for (const field of Object.keys(initial)) {
            const item = settings.get(key(field));
            if (!item) throw new Error('Missing setting ' + key(field));
            if (!item.read_only) writable.add(item.key);
            const decode = (value: unknown) =>
                field === 'enabled' && Array.isArray(value) ? {} : field === 'staticPage' ? value === 'static_page' : (value ?? initial[field]);
            next[field] = decode(item.value);
            resetValues[field] = decode(item.default);
        }
        defaults = resetValues as T;
        baseline.value = next as T;
        form.value = clone(baseline.value);
        ready.value = true;
    }
    async function load() {
        loading.value = true;
        error.value = '';
        try {
            apply(await getSettingsGroup(group));
        } catch (e) {
            error.value = 'Unable to load settings.';
            notifyApiError(e, { fallback: error.value });
        } finally {
            loading.value = false;
        }
    }
    onMounted(load);
    async function save() {
        if (disabled.value) return;
        const values: Record<string, unknown> = {};
        for (const [field, value] of Object.entries(form.value)) {
            if (writable.has(key(field)) && JSON.stringify(value) !== JSON.stringify(baseline.value[field]))
                values[key(field)] = field === 'staticPage' ? (value ? 'static_page' : 'latest_posts') : value;
        }
        if (!Object.keys(values).length) {
            toast.info('No changes to save.');
            return;
        }
        if (group === 'seo' && values['seo.social_image_media_id'] && !window.confirm('Make this social sharing image publicly accessible?')) return;
        if (
            group === 'email' &&
            !values['email.password'] &&
            ['host', 'port', 'username', 'method', 'encryption'].some((k) => 'email.' + k in values) &&
            !window.confirm('Changing the mail transport without a new password clears saved credentials. Continue?')
        )
            return;
        if (
            group === 'writing' &&
            values['writing.expiration'] &&
            values['writing.expiration'] !== 'Do not expire' &&
            !window.confirm('This hides existing posts older than the selected period from public listings. Continue?')
        )
            return;
        if (group === 'runtime' && values['runtime.maintenance'] && !window.confirm('Put the public site into maintenance mode?')) return;
        if (
            group === 'integrations' &&
            values['integrations.rest'] === false &&
            !window.confirm('Blocking anonymous reads can interrupt site themes and external clients. Continue?')
        )
            return;
        saving.value = true;
        error.value = '';
        try {
            apply((await updateSettingsGroup(group, values)).group);
            toast.success('Settings saved.');
        } catch (e) {
            error.value =
                Object.entries(apiFieldErrorsToMap(e))
                    .map(([field, msg]) => field + ' — ' + msg)
                    .join(' ') || 'Unable to save settings.';
            notifyApiError(e, { fallback: error.value });
        } finally {
            saving.value = false;
        }
    }
    function discard() {
        form.value = clone(baseline.value);
        error.value = '';
    }
    function reset() {
        if (window.confirm('Replace this form with defaults? Save changes to apply them.')) form.value = clone(defaults);
    }
    return { form, loading, saving, disabled, save, discard, reset, writable, error, load, ready, dirty };
}
