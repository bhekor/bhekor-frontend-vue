<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import { createThemeTemplate } from '@/lib/theme-builder-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { BreadcrumbItem } from '@/types';
import { TEMPLATE_KINDS, type TemplateKind } from '@/types/theme-builder';
import { Link, router } from '@inertiajs/vue3';
import { Archive, Check, FileQuestion, FileText, Home, PanelBottom, PanelTop, Plus, Search, Tags, UserRound } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import TemplateWorkspace from './TemplateWorkspace.vue';

const types = {
    header: { icon: PanelTop, hint: 'Place your logo, navigation and other shared elements at the top of the site.' },
    footer: { icon: PanelBottom, hint: 'Show shared links and contact information at the bottom of the site.' },
    homepage: { icon: Home, hint: 'Design the first page visitors see when they open your site.' },
    single: { icon: FileText, hint: 'Design the layout for an individual post, page or custom content item.' },
    archive: { icon: Archive, hint: 'Arrange a collection of posts or other content in a list or grid.' },
    category: { icon: Tags, hint: 'Display posts that belong to the same category.' },
    author: { icon: UserRound, hint: 'Introduce an author and display their published work.' },
    search: { icon: Search, hint: 'Choose how to display the results of a site search.' },
    '404': { icon: FileQuestion, hint: 'Help visitors find their way back when a page cannot be found.' },
} satisfies Record<TemplateKind, { icon: typeof FileText; hint: string }>;

const { canCreateTemplates } = useCmsPermissions();

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: adminUrl('/dashboard') },
    { title: 'Theme templates', href: adminUrl('/builder/templates') },
    { title: 'Create', href: adminUrl('/builder/templates/create') },
];

const title = ref('');
const description = ref('');
const templateKind = ref<TemplateKind>('single');
const selectedKind = computed(() => TEMPLATE_KINDS.find((item) => item.value === templateKind.value)?.label);
const saving = ref(false);
const error = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});

async function submit() {
    if (saving.value || !canCreateTemplates.value || !title.value.trim()) {
        return;
    }
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    try {
        const created = await createThemeTemplate({
            title: title.value,
            description: description.value || null,
            template_kind: templateKind.value,
        });
        toast.success('Template created.');
        router.visit(adminUrl(`/builder/templates/${created.id}`));
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to create template.';
        }
        notifyApiError(err, { fallback: 'Unable to create template.', dedupeKey: 'template-create' });
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <TemplateWorkspace
        creating
        title="Create Theme Template"
        subtitle="Choose a type and name your template. You can design it in the visual editor after creation."
        :breadcrumbs="breadcrumbs"
    >
        <div v-if="!canCreateTemplates" role="alert" class="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            You do not have permission to create theme templates.
        </div>
        <form v-else class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-4" @submit.prevent="submit">
            <Card class="template-card">
                <CardHeader class="p-0 pb-3">
                    <CardTitle id="kind-label" class="text-[19px] font-bold leading-6">Template type</CardTitle>
                </CardHeader>
                <CardContent class="p-0">
                    <div role="radiogroup" aria-labelledby="kind-label" aria-describedby="kind-hint" class="grid grid-cols-3 gap-2">
                        <label v-for="item in TEMPLATE_KINDS" :key="item.value" class="relative min-w-0 cursor-pointer">
                            <input v-model="templateKind" type="radio" name="template-kind" class="peer sr-only" :value="item.value" />
                            <span
                                class="flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-[10px] border border-transparent bg-[#fbfaff] p-1.5 text-center text-[11px] font-semibold leading-tight text-slate-800 hover:bg-[#f7f2ff] peer-checked:border-violet-500 peer-checked:bg-violet-50 peer-checked:text-violet-800 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-400 peer-focus-visible:ring-offset-2 sm:text-xs"
                            >
                                <span class="grid size-8 place-items-center rounded-[9px] bg-[#f0e8ff] text-violet-700">
                                    <component :is="types[item.value].icon" class="size-[18px]" />
                                </span>
                                {{ item.label }}
                                <Check v-if="templateKind === item.value" class="absolute right-1.5 top-1.5 size-3.5 text-violet-700" />
                            </span>
                        </label>
                    </div>
                    <InputError :message="fieldErrors.template_kind" />
                </CardContent>
                <CardFooter class="p-0 pt-3">
                    <p id="kind-hint" class="text-[13px] leading-5 text-slate-600" aria-live="polite">{{ types[templateKind].hint }}</p>
                </CardFooter>
            </Card>

            <Card class="template-card">
                <CardHeader class="flex-row items-center justify-between gap-2 p-0 pb-3">
                    <CardTitle class="text-[19px] font-bold leading-6">Template details</CardTitle>
                    <Badge>{{ selectedKind }}</Badge>
                </CardHeader>
                <CardContent class="flex flex-1 flex-col gap-3 p-0">
                    <div class="space-y-1.5">
                        <Label for="tpl-title">Title</Label>
                        <Input id="tpl-title" v-model="title" required maxlength="255" placeholder="Enter a template title" />
                        <InputError :message="fieldErrors.title" />
                    </div>
                    <div class="flex flex-1 flex-col gap-1.5">
                        <Label for="tpl-description">Description <span class="font-normal text-slate-500">(optional)</span></Label>
                        <Textarea
                            id="tpl-description"
                            v-model="description"
                            class="flex-1"
                            :rows="3"
                            placeholder="Describe when to use this template"
                        />
                        <InputError :message="fieldErrors.description" />
                    </div>
                    <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
                </CardContent>
                <CardFooter class="flex-wrap justify-end gap-2 p-0 pt-4">
                    <Button variant="outline" class="h-[42px] rounded-[10px]" as-child
                        ><Link :href="adminUrl('/builder/templates')">Cancel</Link></Button
                    >
                    <Button type="submit" class="h-[42px] px-4" :disabled="saving || !title.trim()"
                        ><Plus class="size-4" />{{ saving ? 'Creating…' : 'Create template' }}</Button
                    >
                </CardFooter>
            </Card>
        </form>
    </TemplateWorkspace>
</template>
