<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, type SelectOption } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { createFieldDefinition, deleteFieldDefinition, getContentType, listFieldDefinitions, updateFieldDefinition } from '@/lib/content-api';
import type { BreadcrumbItem } from '@/types';
import type { FieldDataType, FieldDefinition } from '@/types/content';
import { Head, Link } from '@inertiajs/vue3';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{
    typeKey: string;
}>();

const { canManageContentFields, canViewContent } = useCmsPermissions();

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Content types', href: adminUrl('/content-types') },
    { title: typeName.value || props.typeKey, href: adminUrl(`/content-types/${props.typeKey}`) },
    { title: 'Custom fields', href: adminUrl(`/content-types/${props.typeKey}/fields`) },
]);

const typeName = ref('');
const fields = ref<FieldDefinition[]>([]);
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const forbidden = ref(false);
const confirmOpen = ref(false);
const pendingDelete = ref<FieldDefinition | null>(null);
const deleting = ref(false);

const form = ref({
    key: '',
    label: '',
    group: '',
    help_text: '',
    data_type: 'text' as FieldDataType,
    required: false,
    choices: '',
});

const types: { value: FieldDataType; label: string }[] = [
    { value: 'text', label: 'Text' },
    { value: 'long_text', label: 'Textarea' },
    { value: 'integer', label: 'Integer' },
    { value: 'decimal', label: 'Number' },
    { value: 'email', label: 'Email' },
    { value: 'url', label: 'URL' },
    { value: 'boolean', label: 'Boolean' },
    { value: 'date', label: 'Date' },
    { value: 'select', label: 'Select' },
    { value: 'media', label: 'Media' },
    { value: 'json', label: 'JSON' },
];

const typeSelectOptions = computed<SelectOption[]>(() => types.map((type) => ({ value: type.value, label: type.label })));

async function load() {
    if (!canViewContent.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const type = await getContentType(props.typeKey);
        typeName.value = type.name;
        fields.value = await listFieldDefinitions(props.typeKey);
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load fields.';
        }
    } finally {
        loading.value = false;
    }
}

async function onCreate() {
    if (!canManageContentFields.value) {
        return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
        const settings =
            form.value.data_type === 'select'
                ? {
                      choices: form.value.choices
                          .split('\n')
                          .map((line) => line.trim())
                          .filter(Boolean),
                  }
                : {};
        await createFieldDefinition(props.typeKey, {
            key: form.value.key,
            label: form.value.label,
            group: form.value.group || null,
            help_text: form.value.help_text || null,
            data_type: form.value.data_type,
            required: form.value.required,
            settings,
        });
        form.value = { key: '', label: '', group: '', help_text: '', data_type: 'text', required: false, choices: '' };
        await load();
    } catch (err) {
        fieldErrors.value = apiFieldErrorsToMap(err);
        error.value = err instanceof ApiClientError ? err.message : 'Unable to create field.';
    } finally {
        saving.value = false;
    }
}

async function onToggleRequired(field: FieldDefinition) {
    if (!canManageContentFields.value) {
        return;
    }
    await updateFieldDefinition(props.typeKey, field.id, { required: !field.required });
    await load();
}

function onDelete(field: FieldDefinition) {
    if (!canManageContentFields.value) {
        return;
    }
    pendingDelete.value = field;
    confirmOpen.value = true;
}

async function runDelete() {
    if (!pendingDelete.value || !canManageContentFields.value) {
        confirmOpen.value = false;
        return;
    }
    deleting.value = true;
    error.value = null;
    try {
        await deleteFieldDefinition(props.typeKey, pendingDelete.value.id);
        confirmOpen.value = false;
        pendingDelete.value = null;
        await load();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to delete field.';
        confirmOpen.value = false;
    } finally {
        deleting.value = false;
    }
}

onMounted(load);
</script>

<template>
    <Head :title="`Fields: ${typeName || typeKey}`" />

    <AppLayout :breadcrumbs="breadcrumbs">
        <div class="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
            <div>
                <p class="text-sm text-muted-foreground">
                    <Link :href="adminUrl(`/content?type=${typeKey}`)" class="hover:underline">← Content</Link>
                </p>
                <h1 class="mt-2 text-[22px] font-semibold tracking-tight">Custom fields</h1>
                <p class="mt-1 text-sm text-muted-foreground">
                    Manage field definitions for <strong>{{ typeName || typeKey }}</strong
                    >. Keys are stable and cannot be renamed.
                </p>
            </div>

            <div
                v-if="forbidden"
                class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100"
            >
                You do not have permission to manage custom fields.
            </div>

            <div v-else-if="loading" class="space-y-3">
                <Skeleton class="h-10 w-full" />
                <Skeleton class="h-24 w-full" />
            </div>

            <template v-else>
                <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

                <section class="space-y-3 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                    <h2 class="text-sm font-semibold">Existing fields</h2>
                    <ul v-if="fields.length" class="divide-y">
                        <li v-for="field in fields" :key="field.id" class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                            <div>
                                <p class="font-medium">
                                    {{ field.label }} <code class="text-xs text-muted-foreground">{{ field.key }}</code>
                                </p>
                                <p class="text-xs text-muted-foreground">
                                    {{ field.data_type }}
                                    <span v-if="field.group"> · {{ field.group }}</span>
                                    <span v-if="field.required"> · required</span>
                                </p>
                            </div>
                            <div v-if="canManageContentFields" class="flex gap-2">
                                <Button type="button" size="sm" variant="outline" @click="onToggleRequired(field)">
                                    {{ field.required ? 'Make optional' : 'Make required' }}
                                </Button>
                                <Button type="button" size="sm" variant="destructive" @click="onDelete(field)">Delete</Button>
                            </div>
                        </li>
                    </ul>
                    <p v-else class="text-sm text-muted-foreground">No custom fields yet.</p>
                </section>

                <section v-if="canManageContentFields" class="space-y-4 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                    <h2 class="text-sm font-semibold">Add field</h2>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div class="grid gap-2">
                            <Label for="field-key">Key</Label>
                            <Input id="field-key" v-model="form.key" placeholder="summary" />
                            <InputError :message="fieldErrors.key" />
                        </div>
                        <div class="grid gap-2">
                            <Label for="field-label">Label</Label>
                            <Input id="field-label" v-model="form.label" placeholder="Summary" />
                            <InputError :message="fieldErrors.label" />
                        </div>
                        <div class="grid gap-2">
                            <Label for="field-type">Type</Label>
                            <Select
                                id="field-type"
                                v-model="form.data_type"
                                :options="typeSelectOptions"
                                aria-label="Field type"
                                class="w-full"
                                @change="(value) => (form.data_type = value as FieldDataType)"
                            />
                        </div>
                        <div class="grid gap-2">
                            <Label for="field-group">Group</Label>
                            <Input id="field-group" v-model="form.group" placeholder="SEO" />
                        </div>
                    </div>
                    <div class="grid gap-2">
                        <Label for="field-help">Help text</Label>
                        <Textarea id="field-help" v-model="form.help_text" :rows="2" />
                    </div>
                    <div v-if="form.data_type === 'select'" class="grid gap-2">
                        <Label for="field-choices">Choices (one per line)</Label>
                        <Textarea id="field-choices" v-model="form.choices" :rows="4" />
                    </div>
                    <div class="flex items-center gap-2">
                        <Checkbox id="field-required" :checked="form.required" @update:checked="form.required = Boolean($event)" />
                        <Label for="field-required" class="font-normal">Required</Label>
                    </div>
                    <Button type="button" :disabled="saving" @click="onCreate">{{ saving ? 'Saving…' : 'Create field' }}</Button>
                </section>
            </template>
        </div>

        <ConfirmDialog
            v-model:open="confirmOpen"
            title="Delete field?"
            :description="`Delete field “${pendingDelete?.label ?? ''}” and its stored values?`"
            confirm-label="Delete"
            variant="destructive"
            :loading="deleting"
            @confirm="runDelete"
            @cancel="pendingDelete = null"
        />
    </AppLayout>
</template>
