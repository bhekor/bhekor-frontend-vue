<script setup lang="ts">
import ProviderModel, { type ModelOption } from '@/components/ai/ProviderModel.vue';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import SettingsSelect from '@/components/website-settings/SettingsSelect.vue';
import SettingsSwitch from '@/components/website-settings/SettingsSwitch.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiRequest } from '@/lib/api';
import { Head, Link } from '@inertiajs/vue3';
import { Eye, EyeOff, KeyRound, Sparkles } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';

type Profile = { endpoint: string; model: string; enabled: boolean };
type Preferences = { mode: string; prefer: string; fallback: boolean; primary: string; profiles: Record<string, Profile> };
const props = defineProps<{
    editable: boolean;
    preferences: Preferences;
    platform: ModelOption[];
    catalog: Record<string, { name: string; endpoint: string; suggestion: string }>;
}>();
const prefs = ref(props.preferences);
const mode = ref(prefs.value.mode);
const prefer = ref(prefs.value.prefer);
const fallback = ref(prefs.value.fallback);
const provider = ref(prefs.value.primary);
const current = computed(() => props.catalog[provider.value]);
const saved = computed(() => prefs.value.profiles[provider.value]);
const endpoint = ref('');
const model = ref('');
const key = ref('');
const enabled = ref(true);
const visible = ref(false);
const busy = ref('');
const notice = ref('');
const failed = ref(false);
const changed = computed(
    () => !!key.value || endpoint.value !== saved.value?.endpoint || model.value !== saved.value?.model || enabled.value !== saved.value?.enabled,
);
const removeOpen = ref(false);
const locked = computed(() => !!busy.value || !props.editable);
const providerOptions = computed(() =>
    Object.entries(props.catalog).map(([value, item]) => ({ value, label: item.name + (prefs.value.profiles[value] ? ' · Saved' : '') })),
);
function selectProvider(id: string) {
    if (provider.value === id) return;
    provider.value = id;
    load();
}
function load() {
    endpoint.value = saved.value?.endpoint ?? current.value.endpoint;
    model.value = saved.value?.model ?? current.value.suggestion;
    enabled.value = saved.value?.enabled ?? true;
    key.value = '';
    visible.value = false;
    notice.value = '';
    failed.value = false;
}
load();
async function submit(action: string) {
    if (locked.value) return;
    removeOpen.value = false;
    busy.value = action;
    notice.value = '';
    failed.value = false;
    try {
        const values =
            action === 'save'
                ? {
                      mode: mode.value,
                      prefer: prefer.value,
                      fallback: fallback.value,
                      enabled: enabled.value,
                      ...(mode.value === 'platform' ? {} : { endpoint: endpoint.value, model: model.value, key: key.value }),
                  }
                : {};
        const result = await apiRequest<{ data: Preferences | { status: string } }>(adminUrl('/website-settings/ai'), {
            method: 'PUT',
            body: JSON.stringify({ action, provider: provider.value, ...values }),
        });
        if ('status' in result.data) {
            notice.value = result.data.status;
            failed.value = result.data.status !== 'Connected';
        } else {
            prefs.value = result.data;
            load();
            notice.value = action === 'remove' ? 'Configuration removed.' : 'Configuration saved.';
        }
    } catch (error) {
        failed.value = true;
        notice.value = error instanceof ApiClientError ? error.message : 'Unable to reach the server.';
    } finally {
        busy.value = '';
    }
}
</script>
<template>
    <Head title="AI Configuration" />
    <AppLayout
        ><div class="settings-editor text-[#171626]">
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading title="AI Configuration" description="Choose how AI Chat connects to a model for your account." />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                    <SettingsNav active="AI Configuration" class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3" />
                    <form class="min-w-0 space-y-4 text-sm" @submit.prevent="submit('save')" @input="notice = ''">
                        <fieldset :disabled="locked" class="space-y-4">
                            <section class="settings-surface rounded-2xl bg-white p-5">
                                <h2><Sparkles />AI provider mode</h2>
                                <div class="grid gap-3 lg:grid-cols-3">
                                    <label
                                        v-for="[id, name, description] in [
                                            ['platform', 'Platform default', 'Use the server’s providers and credits.'],
                                            ['personal', 'My own API', 'Use only my saved keys.'],
                                            ['hybrid', 'Hybrid / Automatic', 'Choose which account to try first.'],
                                        ]"
                                        :key="id"
                                        class="cursor-pointer rounded-xl p-4 ring-1 ring-violet-100 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-500"
                                    >
                                        <input v-model="mode" type="radio" :value="id" class="mr-2 accent-violet-700" @change="load" />{{ name }}
                                        <p>{{ description }}</p></label
                                    >
                                </div>
                                <div v-if="mode !== 'personal'" class="mt-5">
                                    <h3 class="mb-2 text-sm font-bold">Platform models</h3>
                                    <ul v-if="platform.length" class="divide-y divide-violet-100 rounded-xl bg-[#faf9fd] px-4">
                                        <li v-for="(option, index) in platform" :key="option.id" class="flex items-center gap-3 py-3">
                                            <ProviderModel :option="option" />
                                            <span
                                                v-if="index === 0"
                                                class="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-700"
                                                >Default</span
                                            >
                                        </li>
                                    </ul>
                                    <p v-else>No platform provider configured.</p>
                                </div>
                                <div v-if="mode === 'hybrid'" class="mt-4 grid gap-2">
                                    <label for="ai-preference">Preferred account</label>
                                    <SettingsSelect
                                        id="ai-preference"
                                        v-model="prefer"
                                        :disabled="locked"
                                        label="Preferred account"
                                        :options="[
                                            { value: 'personal', label: 'My own API' },
                                            { value: 'platform', label: 'Platform' },
                                        ]"
                                        @update:model-value="notice = ''"
                                    />
                                </div>
                                <label v-if="mode !== 'platform'" class="mt-4 flex items-center gap-3">
                                    <SettingsSwitch v-model="fallback" /> Allow fallback to other enabled providers
                                    {{ mode === 'hybrid' ? 'including the other account and its credits' : 'using my keys only' }}</label
                                >
                            </section>
                            <section v-if="mode !== 'platform'" class="settings-surface rounded-2xl bg-white p-5">
                                <h2><KeyRound />Personal API details</h2>
                                <div class="grid gap-4 md:grid-cols-2">
                                    <div class="grid content-start gap-2">
                                        <label for="ai-provider">Provider</label>
                                        <SettingsSelect
                                            id="ai-provider"
                                            label="Provider"
                                            :model-value="provider"
                                            :options="providerOptions"
                                            :disabled="locked"
                                            @update:model-value="selectProvider"
                                        />
                                    </div>
                                    <label
                                        >Model ID<Input
                                            class="field"
                                            v-model.trim="model"
                                            required
                                            :placeholder="current.suggestion || 'Your model ID'"
                                            maxlength="160"
                                    /></label>
                                    <label class="md:col-span-2"
                                        >API endpoint<Input
                                            class="field"
                                            v-model.trim="endpoint"
                                            type="url"
                                            required
                                            :placeholder="current.endpoint || 'https://gateway.example.com/v1/chat/completions'"
                                        />
                                        <p>
                                            Use the default or a server-approved HTTPS URL.
                                            {{ provider === 'gemini' ? 'The model and generation method are appended automatically.' : '' }}
                                        </p></label
                                    >
                                    <div class="md:col-span-2">
                                        <label for="ai-key">API key</label>
                                        <div class="relative">
                                            <Input
                                                id="ai-key"
                                                v-model="key"
                                                :type="visible ? 'text' : 'password'"
                                                :required="!saved || saved.endpoint !== endpoint"
                                                autocomplete="new-password"
                                                spellcheck="false"
                                                class="field pr-12"
                                                :placeholder="
                                                    saved && saved.endpoint === endpoint ? 'Key saved · Leave blank to keep it' : 'Enter your API key'
                                                "
                                            /><Button
                                                variant="ghost"
                                                size="icon"
                                                type="button"
                                                class="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                                                :aria-label="visible ? 'Hide key' : 'Show key'"
                                                @click="visible = !visible"
                                            >
                                                <component :is="visible ? EyeOff : Eye" class="size-4"
                                            /></Button>
                                        </div>
                                    </div>
                                </div>
                                <label class="mt-4 flex items-center gap-3"><SettingsSwitch v-model="enabled" />Enable this provider</label>
                                <p>
                                    Saving makes this your preferred personal provider. Testing sends a short message using the saved key and may
                                    incur charges.
                                </p>
                                <div class="mt-4 flex flex-wrap gap-4">
                                    <Button type="button" variant="secondary" :disabled="!saved || changed" @click="submit('test')">
                                        {{ busy === 'test' ? 'Testing…' : 'Test Connection' }} </Button
                                    ><Button
                                        v-if="saved"
                                        type="button"
                                        variant="ghost"
                                        class="text-red-600 hover:text-red-700"
                                        @click="removeOpen = true"
                                        >Remove Configuration</Button
                                    >
                                </div>
                            </section>
                            <div class="flex flex-wrap items-center gap-4">
                                <Button type="submit">
                                    {{ busy === 'save' ? 'Saving…' : 'Save Configuration' }}
                                </Button>
                                <Link :href="adminUrl('/ai-chat')" class="font-semibold text-violet-700">Open AI Chat</Link>
                                <span role="status" :class="failed ? 'text-red-600' : 'text-emerald-700'">{{ notice }}</span>
                            </div>
                        </fieldset>
                        <p v-if="!editable">You need permission to update website settings.</p>
                    </form>
                    <ConfirmDialog
                        v-model:open="removeOpen"
                        title="Remove configuration?"
                        :description="'Remove the saved API key and settings for ' + current.name + '?'"
                        confirm-label="Remove Configuration"
                        variant="destructive"
                        @confirm="submit('remove')"
                    />
                </div>
            </main></div
    ></AppLayout>
</template>
<style scoped>
h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 17px;
    font-weight: 800;
    margin-bottom: 18px;
}
h2 svg {
    color: #721ce2;
    width: 21px;
}
label {
    font-weight: 600;
}
p {
    font-size: 13px;
    font-weight: 400;
    color: #65637b;
    margin-top: 6px;
}
.field {
    @apply mt-2 h-[37px] rounded-[9px] border-0 text-[13px] font-normal;
}

fieldset:disabled {
    opacity: 0.55;
}
</style>
