<script setup lang="ts">
import { Input } from '@/components/ui/input';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import SettingsSwitch from '@/components/website-settings/SettingsSwitch.vue';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { apiData } from '@/lib/api';
import { notifyApiError, toast } from '@/shared/notifications';
import { Head, usePage } from '@inertiajs/vue3';
import { ChartColumn, Copy, CreditCard, Eye, EyeOff, Layers, Megaphone, Puzzle, RefreshCw, Settings, Users } from 'lucide-vue-next';
import { ref } from 'vue';
import IntegrationLogo from './IntegrationLogo.vue';
import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';
import { usePreferences } from './usePreferences';
const groups = [
    {
        title: 'OAuth & Social Login',
        icon: Users,
        description: 'Allow users to sign in using their existing accounts.',
        services: ['Google', 'Facebook', 'GitHub', 'X (Twitter)', 'LinkedIn'],
    },
    {
        title: 'Analytics & Tracking',
        icon: ChartColumn,
        description: 'Connect analytics and tracking services to monitor your site.',
        services: ['Google Analytics', 'Google Tag Manager', 'Matomo'],
    },
    {
        title: 'Marketing & Communication',
        icon: Megaphone,
        description: 'Integrate with email marketing and communication platforms.',
        services: ['Mailchimp', 'Brevo (Sendinblue)', 'SendGrid'],
    },
    {
        title: 'Payment Gateways',
        icon: CreditCard,
        description: 'Accept payments and manage transactions on your site.',
        services: ['Stripe', 'PayPal'],
    },
    {
        title: 'Other Integrations',
        icon: Puzzle,
        description: 'Connect additional services and external tools.',
        services: ['reCAPTCHA', 'Cloudflare'],
    },
];
const baseUrl = window.location.origin + '/api/v1';
const apiKey = ref('');
const reveal = ref(false);
function defaults() {
    const enabled: Record<string, boolean> = {};
    return { rest: true, webhooks: true, enabled, measurement: '', container: '', matomoSite: '' };
}
const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences('integrations', defaults());
const { canManageSettings } = useCmsPermissions();
const rotating = ref(false);
async function regenerate() {
    if (
        !canManageSettings.value ||
        rotating.value ||
        !confirm('Replace the existing read-only API key immediately? Clients using it will lose access.')
    )
        return;
    rotating.value = true;
    try {
        const { data } = await apiData<{ key: string }>('/api/v1/settings/rotate-key', { method: 'POST' });
        apiKey.value = data.key;
        toast.success('API key rotated. Copy it before leaving this page.');
    } catch (e) {
        notifyApiError(e, { fallback: 'Key rotation failed.' });
    } finally {
        rotating.value = false;
    }
}
async function copy(value: string) {
    try {
        await navigator.clipboard.writeText(value);
        toast.info('Copied to clipboard.');
    } catch {
        toast.info('Clipboard unavailable. Select the value to copy it.');
    }
}
const urls = usePage().props.cms as { integration_urls?: Record<string, string> };
const serviceFields: Record<string, 'measurement' | 'container' | 'matomoSite'> = {
    'Google Analytics': 'measurement',
    'Google Tag Manager': 'container',
    Matomo: 'matomoSite',
};
const selected = ref('');
const configDialog = ref<HTMLDialogElement>();
function configure(name: string) {
    selected.value = name;
    configDialog.value?.showModal();
}
</script>
<template>
    <Head title="Integrations" />
    <AppLayout>
        <dialog ref="configDialog" class="m-auto max-w-lg rounded-xl bg-white p-6 shadow-xl backdrop:bg-black/40">
            <h2 class="text-lg font-bold">{{ selected }}</h2>
            <label v-if="serviceFields[selected]" class="my-4 block"
                >{{
                    selected === 'Matomo'
                        ? 'Site ID (set CMS_MATOMO_URL on the server)'
                        : selected === 'Google Analytics'
                          ? 'Measurement ID (G-…)'
                          : 'Container ID (GTM-…)'
                }}
                <Input v-model="form[serviceFields[selected]]" :disabled="disabled"
            /></label>
            <a
                v-else-if="urls?.integration_urls?.[selected]"
                class="block py-4 text-violet-700"
                :href="urls.integration_urls[selected]"
                target="_blank"
                rel="noopener noreferrer"
                >Open provider configuration</a
            >
            <p v-else class="my-4">
                No provider adapter is configured. Install and configure the {{ selected }} integration on the server to enable this service.
            </p>
            <button class="text-violet-700" @click="configDialog?.close()">Close</button>
        </dialog>
        <form @submit.prevent="save" class="settings-editor text-[#171626]">
            <div v-if="error" role="alert" class="p-3 text-red-700">{{ error }} <button v-if="!ready" type="button" @click="load">Retry</button></div>
            <div v-if="saving" role="status">Saving…</div>
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading title="Integrations" description="Connect Branble CMS with third-party services and external platforms." />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                    <SettingsNav :loading="loading" class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3" active="Integrations" />
                    <fieldset style="display: contents" :disabled="disabled">
                        <div class="panels">
                            <article>
                                <header>
                                    <span><Layers /></span>
                                    <div>
                                        <h2>API Access</h2>
                                        <p>Enable and manage API access for external applications.</p>
                                    </div>
                                </header>
                                <div class="api">
                                    <label class="flex items-center gap-3"
                                        ><SettingsSwitch v-model="form.rest" />Enable anonymous REST API reads</label
                                    >
                                    <label class="flex items-center gap-3"><SettingsSwitch v-model="form.webhooks" />Enable Webhooks</label>
                                    <div class="field">
                                        <label for="api-url">API Base URL</label><Input id="api-url" readonly :model-value="baseUrl" /><button
                                            type="button"
                                            aria-label="Copy API base URL"
                                            @click="copy(baseUrl)"
                                        >
                                            <Copy />
                                        </button>
                                    </div>
                                    <div class="field">
                                        <label title="Bearer key for read-only /public endpoints when anonymous access is off" for="api-key"
                                            >API Key</label
                                        ><span class="relative min-w-0 flex-1"
                                            ><Input
                                                id="api-key"
                                                placeholder="Shown once after rotation"
                                                readonly
                                                class="!pr-10"
                                                :type="reveal ? 'text' : 'password'"
                                                :model-value="apiKey" /><button
                                                type="button"
                                                class="eye"
                                                :aria-label="reveal ? 'Hide API key' : 'Show API key'"
                                                @click="reveal = !reveal"
                                            >
                                                <component :is="reveal ? EyeOff : Eye" /></button
                                        ></span>
                                        <button type="button" aria-label="Copy API key" :disabled="!apiKey" @click="copy(apiKey)"><Copy /></button
                                        ><button
                                            type="button"
                                            aria-label="Refresh API key"
                                            :disabled="rotating || !canManageSettings"
                                            @click="regenerate"
                                        >
                                            <RefreshCw />
                                        </button>
                                    </div>
                                </div>
                            </article>
                            <article v-for="group in groups" :key="group.title">
                                <header>
                                    <span><component :is="group.icon" /></span>
                                    <div>
                                        <h2>{{ group.title }}</h2>
                                        <p>{{ group.description }}</p>
                                    </div>
                                </header>
                                <div class="services">
                                    <div v-for="name in group.services" :key="name" class="service">
                                        <label
                                            ><IntegrationLogo :name="name" /><span>{{ name }}</span
                                            ><SettingsSwitch
                                                :disabled="!serviceFields[name] && !urls?.integration_urls?.[name]"
                                                v-model="form.enabled[name]"
                                        /></label>
                                        <button type="button" :aria-label="'Configure ' + name" @click="configure(name)">
                                            <Settings />Configure
                                        </button>
                                    </div>
                                </div>
                            </article>
                        </div>
                    </fieldset>
                </div>
            </main>
            <SettingsActions :disabled="disabled" @reset="reset" @discard="discard" /></form
    ></AppLayout>
</template>
<style scoped>
.panels {
    display: grid;
    gap: 14px;
    min-width: 0;
}
@media (min-width: 1280px) {
    .panels {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.07fr);
    }
}
.api {
    display: grid;
    gap: 13px;
}
.field {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
}
.field label {
    width: 31%;
}
.field input {
    flex: 1;
}
button {
    cursor: pointer;
}
article button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 31px;
    background: linear-gradient(white, #f6f6fe);
    border-radius: 9px;
}
article button:hover {
    background: #efe7ff;
}
article button svg {
    width: 18px;
    height: 18px;
}
.field button {
    height: 37px;
    width: 45px;
}
.field .eye {
    position: absolute;
    right: 2px;
    top: 0;
    border: none;
    background: none;
}
.service {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 117px;
    align-items: center;
    gap: 9%;
    min-height: 39px;
    border-radius: 9px;
    padding: 3px 6px;
}
.service:is(:hover, :focus-within) {
    background: #f8f6fd;
}
.service label {
    display: grid;
    grid-template-columns: 60px 1fr 49px;
    align-items: center;
    cursor: pointer;
}
article:nth-child(even) .service {
    gap: 14%;
}
article:nth-child(2) .service {
    min-height: 36px;
}
article:nth-child(5) .service {
    gap: 12%;
}
@container (max-width:455px) {
    .services,
    .api {
        padding-inline: 0;
    }
    .panels article .service {
        gap: 6px;
    }
    .service label {
        grid-template-columns: 36px 1fr 52px;
    }
    .field label {
        width: 25%;
    }
    .field input {
        padding: 0 5px;
    }
}
@container (max-width:345px) {
    .panels article .service {
        grid-template-columns: 1fr 34px;
    }
    .service button {
        font-size: 0;
        gap: 0;
    }
    .field {
        flex-wrap: wrap;
    }
    .field label {
        width: 100%;
    }
}
</style>
<style scoped src="./settings-tab.css"></style>
