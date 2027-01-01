<script setup lang="ts">
import { Input } from '@/components/ui/input';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import SettingsSelect from '@/components/website-settings/SettingsSelect.vue';
import SettingsSwitch from '@/components/website-settings/SettingsSwitch.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { apiData } from '@/lib/api';
import { notifyApiError, toast } from '@/shared/notifications';
import { Head } from '@inertiajs/vue3';
import { Bell, Eye, EyeOff, Info, Layers, Mail, Send, Settings } from 'lucide-vue-next';
import { ref } from 'vue';
import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';
import { usePreferences } from './usePreferences';
const providers = [
    ['Gmail', 'smtp.gmail.com'],
    ['Outlook', 'smtp.office365.com'],
    ['SendGrid', 'smtp.sendgrid.net'],
    ['Mailgun', 'smtp.mailgun.org'],
    ['Amazon SES', 'email-smtp.us-east-1.amazonaws.com'],
] as const;
const notifications = [
    ['registration', 'User registration', 'Send a welcome email to new users.'],
    ['passwordReset', 'Password reset', 'Allow users to reset their password via email.'],
    ['published', 'Content published', 'Notify relevant users when content is published.'],
    ['comments', 'Comments', 'Send comment notifications to authors and moderators.'],
    ['updates', 'System updates', 'Send important system and security notifications.'],
] as const;
function defaults() {
    return {
        name: '',
        from: '',
        reply: '',
        method: 'SMTP',
        host: '',
        port: 587,
        encryption: 'TLS',
        username: '',
        password: '',
        auth: true,
        registration: true,
        passwordReset: true,
        published: true,
        comments: false,
        updates: true,
    };
}
const { form, loading, saving, disabled, save, discard, reset, error, load, ready, dirty } = usePreferences('email', defaults());
const reveal = ref(false);
const recipient = ref('');
function preset(host: string) {
    Object.assign(form.value, { method: 'SMTP', host, port: 587, encryption: 'TLS', auth: true, username: '', password: '' });
    reveal.value = false;
}
const testing = ref(false);
async function testEmail() {
    if (testing.value || disabled.value) return;
    if (dirty.value) {
        toast.info('Save email settings before sending a test.');
        return;
    }
    if (!recipient.value) {
        toast.info('Enter a recipient.');
        return;
    }
    testing.value = true;
    try {
        await apiData('/api/v1/settings/test-email', { method: 'POST', body: JSON.stringify({ recipient: recipient.value }) });
        toast.success('Test email accepted by the mail transport.');
    } catch (e) {
        notifyApiError(e, { fallback: 'Unable to send test email.' });
    } finally {
        testing.value = false;
    }
}
</script>
<template>
    <Head title="Email" />
    <AppLayout>
        <form @submit.prevent="save" class="settings-editor text-[#171626]">
            <div v-if="error" role="alert" class="p-3 text-red-700">{{ error }} <button v-if="!ready" type="button" @click="load">Retry</button></div>
            <div v-if="saving" role="status">Saving…</div>
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading
                    title="Email"
                    description="Configure how your site sends emails, including mail server, sender details, and email options."
                />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)_minmax(0,1.08fr)]">
                    <SettingsNav :loading="loading" class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3" active="Email" />
                    <fieldset style="display: contents" :disabled="disabled">
                        <section class="grid min-w-0 content-start gap-3.5">
                            <article>
                                <header>
                                    <span><Mail /></span>
                                    <div>
                                        <h2>Email Settings</h2>
                                        <p>Set up the default email sender and delivery method.</p>
                                    </div>
                                </header>
                                <div class="fields">
                                    <label>From name<Input v-model="form.name" /></label>
                                    <label>From email<Input type="email" v-model="form.from" /></label>
                                    <label>Reply-to email<Input type="email" v-model="form.reply" /></label>
                                    <label
                                        >Mail method<SettingsSelect
                                            v-model="form.method"
                                            label="Mail method"
                                            :options="['SMTP', 'PHP Mail', 'Sendmail']"
                                    /></label>
                                </div>
                            </article>
                            <article>
                                <header>
                                    <span><Layers /></span>
                                    <div>
                                        <h2>SMTP Configuration</h2>
                                        <p>Configure your SMTP mail server settings.</p>
                                    </div>
                                </header>
                                <div class="fields smtp">
                                    <label>SMTP host<Input v-model="form.host" /></label>
                                    <label
                                        >SMTP port<Input type="number" min="1" max="65535" class="max-w-[137px]" v-model.number="form.port"
                                    /></label>
                                    <label
                                        >Encryption<SettingsSelect v-model="form.encryption" label="Encryption" :options="['TLS', 'SSL', 'None']"
                                    /></label>
                                    <label>SMTP username<Input autocomplete="off" v-model="form.username" /></label>
                                    <div class="field">
                                        <label for="smtp-password">SMTP password</label>
                                        <span class="relative min-w-0"
                                            ><Input
                                                id="smtp-password"
                                                placeholder="Leave blank to keep existing password"
                                                :type="reveal ? 'text' : 'password'"
                                                v-model="form.password"
                                                autocomplete="new-password"
                                                class="!pr-10" />
                                            <button
                                                type="button"
                                                class="absolute inset-y-0 right-0 grid w-10 place-items-center"
                                                :aria-label="reveal ? 'Hide password' : 'Show password'"
                                                @click="reveal = !reveal"
                                            >
                                                <component :is="reveal ? EyeOff : Eye" class="size-[18px]" /></button
                                        ></span>
                                    </div>
                                </div>
                                <label class="mt-3 flex items-center gap-3"><SettingsSwitch v-model="form.auth" />Use SMTP authentication</label>
                            </article>
                            <article>
                                <header>
                                    <span><Settings /></span>
                                    <div>
                                        <h2>Email Provider Presets</h2>
                                        <p>Quickly configure popular email providers.</p>
                                    </div>
                                </header>
                                <div class="presets">
                                    <button
                                        v-for="[name, host] in providers"
                                        :key="name"
                                        type="button"
                                        :aria-pressed="form.host === host"
                                        @click="preset(host)"
                                    >
                                        <svg viewBox="0 0 32 26" aria-hidden="true">
                                            <g v-if="name === 'Gmail'" fill="none" stroke-width="4.5">
                                                <path d="M23 6A10 10 0 0 0 7 8" stroke="#ea4335" />
                                                <path d="M7 8Q4 13 7 18" stroke="#fbbc05" />
                                                <path d="M7 18A10 10 0 0 0 23 20" stroke="#34a853" />
                                                <path d="M23 20Q26 17 26 13H16" stroke="#4285f4" />
                                            </g>
                                            <g v-else-if="name === 'Outlook'">
                                                <rect x="10" y="2" width="19" height="21" fill="#0777d3" />
                                                <path d="M11 8H31V24H11Z" fill="#28a8ea" />
                                                <path d="M11 8L21 16L31 8" fill="#0756a6" />
                                                <path d="M1 5L17 1V25L1 21Z" fill="#0054b7" />
                                                <ellipse cx="9" cy="13" rx="3.5" ry="5" stroke="white" stroke-width="2" fill="none" />
                                            </g>
                                            <g v-else-if="name === 'SendGrid'">
                                                <path fill="#42c7f5" d="M5 12H18V25H5ZM15 2H28V15H15Z" />
                                                <path fill="#0088ea" d="M5 18H12V25H5ZM21 2H28V9H21ZM12 8H21V18H12Z" />
                                                <path fill="#1665be" d="M15 8H21V15H15Z" />
                                            </g>
                                            <g v-else-if="name === 'Mailgun'" fill="none" stroke="#e50018" stroke-width="2.6">
                                                <circle cx="16" cy="13" r="5" />
                                                <path d="M21 8V15C21 20 27 18 27 13A11 11 0 1 0 24 21" />
                                            </g>
                                            <g v-else>
                                                <text x="1" y="15" font-size="17" font-weight="600">aws</text>
                                                <path d="M1 18Q13 28 28 18M24 18L30 17L28 22" fill="none" stroke="#ff9900" stroke-width="1.8" />
                                            </g></svg
                                        >{{ name }}
                                    </button>
                                </div>
                            </article>
                        </section>
                        <section class="grid min-w-0 content-start gap-3.5">
                            <article>
                                <header>
                                    <span><Send /></span>
                                    <div>
                                        <h2>Test Email</h2>
                                        <p>Send a test email to verify your configuration.</p>
                                    </div>
                                </header>
                                <div class="fields test">
                                    <label
                                        >Recipient email<Input
                                            v-model="recipient"
                                            placeholder="Enter email address"
                                            inputmode="email"
                                            @keydown.enter.prevent="testEmail"
                                    /></label>
                                    <button
                                        class="primary mt-[26px] flex h-[38px] items-center gap-3 justify-self-end rounded-[9px] px-5"
                                        type="button"
                                        :disabled="testing"
                                        @click="testEmail"
                                    >
                                        <Send class="size-[22px]" />Send Test Email
                                    </button>
                                </div>
                            </article>
                            <article>
                                <header>
                                    <span><Bell /></span>
                                    <div>
                                        <h2>Email Notifications</h2>
                                        <p>Choose which system emails are sent from your site.</p>
                                    </div>
                                </header>
                                <div class="grid gap-3">
                                    <label v-for="[key, title, description] in notifications" :key="key" class="notification"
                                        ><SettingsSwitch v-model="form[key]" /><span>{{ title }}</span
                                        ><small>{{ description }}</small></label
                                    >
                                </div>
                            </article>
                            <aside>
                                <div class="rounded-xl bg-[#efe8ff] px-3.5 py-2.5">
                                    <h2 class="mb-1 flex items-center gap-4"><Info class="size-6 text-violet-700" />Email Tip</h2>
                                    <p>
                                        Use SMTP for better email deliverability. For production sites, we recommend a dedicated email service (e.g.,
                                        SendGrid, Mailgun, or AWS SES).
                                    </p>
                                </div>
                            </aside>
                        </section>
                    </fieldset>
                </div>
            </main>
            <SettingsActions :disabled="disabled" @reset="reset" @discard="discard" /></form
    ></AppLayout>
</template>
<style scoped>
.fields {
    display: grid;
    gap: 8px;
}
.fields > label,
.field {
    display: grid;
    grid-template-columns: 32fr 66fr;
    align-items: center;
    gap: 10px;
}
.test label {
    grid-template-columns: 31fr 67fr;
}
input::placeholder {
    opacity: 1;
    color: #111123;
}
.test input::placeholder {
    color: #535477;
    font-weight: 450;
}
.notification {
    display: grid;
    align-items: center;
    grid-template-columns: 44px 116px 1fr;
    gap: 10px;
    cursor: pointer;
}
.presets {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 7px;
    padding-top: 4px;
}
.presets button {
    display: grid;
    place-items: center;
    align-content: center;
    gap: 2px;
    min-height: 63px;
    background: var(--admin-control-fill);
    border-radius: 10px;
    font-size: 13px;
}
.presets svg {
    width: 32px;
    height: 26px;
}
.presets button:hover {
    background: var(--admin-control-fill-hover);
}

.presets button[aria-pressed='true'] {
    background: #ede3ff;
    color: #5b21b6;
}
button {
    cursor: pointer;
}
@container (max-width:480px) {
    .notification {
        grid-template-columns: 52px 1fr;
        gap: 3px 10px;
    }
    .notification input {
        grid-row: span 2;
    }
    .presets {
        grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
    }
}
@container (max-width:355px) {
    .fields > label,
    .field {
        grid-template-columns: 1fr;
        gap: 3px;
    }
}
.primary {
    background: linear-gradient(#821aff, #4100ed);
    color: white;
}
</style>
<style scoped src="./settings-tab.css"></style>
