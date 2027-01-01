<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import SettingMediaField from '@/components/website-settings/SettingMediaField.vue';
import SettingsSelect from '@/components/website-settings/SettingsSelect.vue';
import SettingsSkeleton from '@/components/website-settings/SettingsSkeleton.vue';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { useUnsavedChanges } from '@/composables/useUnsavedChanges';
import { setAdminPath } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { getSettingsGroup, resetSetting, updateSettingsGroup } from '@/lib/settings-api';
import { listTerms } from '@/lib/taxonomy-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { SettingDefinition, SettingMediaSummary, SettingsGroup } from '@/types/settings';
import type { TermItem } from '@/types/taxonomy';
import { computed, onMounted, ref, watch } from 'vue';

const props = defineProps<{
    group: string;
    intro?: string;
    /** Extra confirm copy when saving (e.g. security admin path). */
    confirmOnSave?: string;
    confirmOnReset?: string;
}>();

const { canViewSettings, canUpdateSettings, canManageSettings } = useCmsPermissions();

const loading = ref(true);
const saving = ref(false);
const resettingKey = ref<string | null>(null);
const forbidden = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const groupData = ref<SettingsGroup | null>(null);
const values = ref<Record<string, unknown>>({});
const mediaMeta = ref<Record<string, SettingMediaSummary | null>>({});
const termOptions = ref<TermItem[]>([]);
const snapshot = ref('');

const isDirty = computed(() => snapshot.value !== '' && JSON.stringify(values.value) !== snapshot.value);
useUnsavedChanges(isDirty);

const canEdit = computed(() => canUpdateSettings.value && !saving.value && !resettingKey.value);

function valueFor(setting: SettingDefinition): unknown {
    return values.value[setting.key];
}

function setValue(key: string, value: unknown) {
    values.value = { ...values.value, [key]: value };
    delete fieldErrors.value[key];
    error.value = null;
    flash.value = null;
}

function discard() {
    if (!groupData.value || saving.value || resettingKey.value) return;
    applyGroup(groupData.value);
    fieldErrors.value = {};
    error.value = null;
    flash.value = null;
}

function applyGroup(group: SettingsGroup) {
    groupData.value = group;
    const next: Record<string, unknown> = {};
    const nextMedia: Record<string, SettingMediaSummary | null> = {};
    for (const setting of group.settings) {
        next[setting.key] = setting.value ?? null;
        if (setting.type === 'media_uuid') {
            nextMedia[setting.key] = setting.media ?? null;
        }
    }
    values.value = next;
    mediaMeta.value = nextMedia;
    snapshot.value = JSON.stringify(next);
}

async function load() {
    if (!canViewSettings.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;

    try {
        const group = await getSettingsGroup(props.group);
        applyGroup(group);

        const termSetting = group.settings.find((s) => s.type === 'term_uuid');
        const taxonomy = termSetting?.ui?.taxonomy;
        if (taxonomy) {
            try {
                const result = await listTerms(taxonomy, { per_page: 100, sort: 'name' });
                termOptions.value = result.items;
            } catch {
                termOptions.value = [];
            }
        }
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load settings.';
        }
    } finally {
        loading.value = false;
    }
}

function handleAdminPathMeta(meta: { admin_path_changed?: boolean; admin_path?: string; admin_redirect_url?: string }): boolean {
    if (meta?.admin_path_changed !== true) {
        return false;
    }

    const redirectUrl = typeof meta.admin_redirect_url === 'string' ? meta.admin_redirect_url : null;
    const newPath = typeof meta.admin_path === 'string' ? meta.admin_path : null;
    if (newPath) {
        setAdminPath(newPath);
    }

    if (redirectUrl) {
        window.location.assign(redirectUrl);
        return true;
    }

    return false;
}

async function save() {
    if (!canEdit.value || !groupData.value) {
        return;
    }

    if (props.confirmOnSave && !window.confirm(props.confirmOnSave)) {
        return;
    }

    saving.value = true;
    error.value = null;
    flash.value = null;
    fieldErrors.value = {};

    try {
        const result = await updateSettingsGroup(props.group, values.value);
        if (result.meta?.admin_path_changed) snapshot.value = JSON.stringify(values.value);
        if (handleAdminPathMeta(result.meta)) {
            return;
        }
        applyGroup(result.group);
        flash.value = 'Settings saved.';
        toast.success(flash.value);
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to save settings.';
        }
        notifyApiError(err, { fallback: 'Unable to save settings.', dedupeKey: `settings-group-save:${props.group}` });
    } finally {
        saving.value = false;
    }
}

async function resetOne(key: string) {
    if (!canManageSettings.value || saving.value || resettingKey.value) {
        return;
    }
    if (!window.confirm(props.confirmOnReset ?? 'Reset this setting to its default value?')) {
        return;
    }

    resettingKey.value = key;
    fieldErrors.value = {};
    error.value = null;
    flash.value = null;

    try {
        const result = await resetSetting(key);
        if (result.meta?.admin_path_changed) snapshot.value = JSON.stringify(values.value);
        if (handleAdminPathMeta(result.meta)) {
            return;
        }
        await load();
        flash.value = 'Setting reset to default.';
        toast.success(flash.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to reset setting.';
        notifyApiError(err, { fallback: 'Unable to reset setting.', dedupeKey: `setting-reset:${key}` });
    } finally {
        resettingKey.value = null;
    }
}

watch(
    () => props.group,
    () => {
        void load();
    },
);

onMounted(() => {
    void load();
});
</script>

<template>
    <slot
        v-if="$slots.editor"
        name="editor"
        :groupData="groupData"
        :values="values"
        :setValue="setValue"
        :loading="loading"
        :forbidden="forbidden"
        :saving="saving"
        :resetting="!!resettingKey"
        :canEdit="canEdit"
        :canManage="canManageSettings"
        :dirty="isDirty"
        :error="error"
        :fieldErrors="fieldErrors"
        :load="load"
        :save="save"
        :discard="discard"
        :reset="resetOne"
    />
    <div v-else class="space-y-6">
        <p v-if="intro" class="text-sm text-muted-foreground">{{ intro }}</p>

        <div v-if="forbidden" class="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            You do not have permission to view website settings.
        </div>

        <SettingsSkeleton v-else-if="loading" layout="form" />

        <template v-else-if="groupData">
            <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
            <p v-if="flash" class="text-sm text-emerald-700 dark:text-emerald-400">{{ flash }}</p>

            <form class="space-y-6" @submit.prevent="save">
                <div v-for="setting in groupData.settings" :key="setting.key" class="space-y-2">
                    <template v-if="setting.type === 'media_uuid'">
                        <SettingMediaField
                            :label="setting.label"
                            :description="setting.description"
                            :model-value="(valueFor(setting) as string | null) ?? null"
                            :media="mediaMeta[setting.key] ?? null"
                            :disabled="!canEdit || setting.read_only"
                            @update:model-value="setValue(setting.key, $event)"
                            @update:media="mediaMeta[setting.key] = $event"
                        />
                    </template>

                    <template v-else-if="setting.type === 'boolean'">
                        <div class="flex items-start gap-3">
                            <Checkbox
                                :checked="Boolean(valueFor(setting))"
                                :disabled="!canEdit || setting.read_only"
                                @update:checked="(value) => setValue(setting.key, value === true)"
                            />
                            <div>
                                <Label>{{ setting.label }}</Label>
                                <p v-if="setting.description" class="text-sm text-muted-foreground">{{ setting.description }}</p>
                            </div>
                        </div>
                    </template>

                    <template v-else-if="setting.type === 'text'">
                        <Label :for="setting.key">{{ setting.label }}</Label>
                        <p v-if="setting.description" class="text-sm text-muted-foreground">{{ setting.description }}</p>
                        <Textarea
                            :id="setting.key"
                            :model-value="String(valueFor(setting) ?? '')"
                            :rows="setting.ui.rows ?? 3"
                            :disabled="!canEdit || setting.read_only"
                            @update:model-value="setValue(setting.key, $event)"
                        />
                    </template>

                    <template v-else-if="setting.type === 'enum' || setting.ui.component === 'select'">
                        <Label :for="setting.key">{{ setting.label }}</Label>
                        <p v-if="setting.description" class="text-sm text-muted-foreground">{{ setting.description }}</p>
                        <SettingsSelect
                            :id="setting.key"
                            :label="setting.label"
                            :model-value="String(valueFor(setting) ?? '')"
                            :options="setting.ui.options ?? []"
                            :disabled="!canEdit || setting.read_only"
                            @update:model-value="setValue(setting.key, $event)"
                        />
                    </template>

                    <template v-else-if="setting.type === 'term_uuid'">
                        <Label :for="setting.key">{{ setting.label }}</Label>
                        <p v-if="setting.description" class="text-sm text-muted-foreground">{{ setting.description }}</p>
                        <SettingsSelect
                            :id="setting.key"
                            :label="setting.label"
                            :model-value="String(valueFor(setting) ?? '')"
                            :options="[{ label: 'None', value: '' }, ...termOptions.map((term) => ({ label: term.name, value: term.id }))]"
                            :disabled="!canEdit || setting.read_only"
                            @update:model-value="setValue(setting.key, $event || null)"
                        />
                    </template>

                    <template v-else-if="setting.ui.component === 'admin_path'">
                        <Label :for="setting.key">{{ setting.label }}</Label>
                        <p v-if="setting.description" class="text-sm text-muted-foreground">{{ setting.description }}</p>
                        <div class="flex items-center gap-2">
                            <span class="text-sm text-muted-foreground">{{ setting.ui.prefix ?? '/' }}</span>
                            <Input
                                :id="setting.key"
                                class="max-w-xs"
                                type="text"
                                :model-value="valueFor(setting) == null ? '' : String(valueFor(setting))"
                                :placeholder="setting.ui.placeholder"
                                :disabled="!canEdit || setting.read_only"
                                autocomplete="off"
                                spellcheck="false"
                                @update:model-value="setValue(setting.key, $event)"
                            />
                            <span class="text-sm text-muted-foreground">{{ setting.ui.suffix ?? '/dashboard' }}</span>
                        </div>
                        <p class="text-xs text-muted-foreground">
                            Preview:
                            <code class="rounded bg-muted px-1 py-0.5"
                                >/{{ String(valueFor(setting) || setting.default || 'console') }}/dashboard</code
                            >
                        </p>
                    </template>

                    <template v-else>
                        <Label :for="setting.key">{{ setting.label }}</Label>
                        <p v-if="setting.description" class="text-sm text-muted-foreground">{{ setting.description }}</p>
                        <Input
                            :id="setting.key"
                            :type="
                                setting.type === 'integer' ? 'number' : setting.type === 'email' ? 'email' : setting.type === 'url' ? 'url' : 'text'
                            "
                            :model-value="valueFor(setting) == null ? '' : String(valueFor(setting))"
                            :placeholder="setting.ui.placeholder"
                            :min="setting.ui.min"
                            :max="setting.ui.max"
                            :disabled="!canEdit || setting.read_only"
                            @update:model-value="setValue(setting.key, setting.type === 'integer' ? Number($event) : $event)"
                        />
                    </template>

                    <InputError :message="fieldErrors[setting.key]" />

                    <div v-if="canManageSettings && setting.is_set && !setting.read_only" class="pt-1">
                        <Button type="button" variant="ghost" size="sm" :disabled="resettingKey === setting.key" @click="resetOne(setting.key)">
                            Reset to default
                        </Button>
                    </div>
                </div>

                <div class="flex items-center gap-3">
                    <Button type="submit" :disabled="!canEdit || saving || !isDirty">
                        {{ saving ? 'Saving…' : 'Save changes' }}
                    </Button>
                    <span v-if="isDirty" class="text-xs text-muted-foreground">Unsaved changes</span>
                </div>
            </form>
        </template>
    </div>
</template>
