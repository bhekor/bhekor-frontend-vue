<script setup lang="ts">
import { clearWebsiteCache } from '@/lib/settings-api';
async function clearPages() {
    try {
        if (await clearWebsiteCache()) toast.success('Website caches cleared.');
    } catch {
        toast.error('Unable to clear caches. Settings management permission is required.');
    }
}

import { Textarea } from '@/components/ui/textarea';
import SettingsActions from '@/components/website-settings/SettingsActions.vue';
import SettingsSwitch from '@/components/website-settings/SettingsSwitch.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { toast } from '@/shared/notifications';
import { Head, Link } from '@inertiajs/vue3';
import {
    Activity,
    ArrowLeftRight,
    ArrowRight,
    CircleCheck,
    CodeXml,
    Database,
    FlaskConical,
    Layers,
    Monitor,
    RefreshCcw,
    Settings,
    ShieldCheck,
    Terminal,
    Wrench,
} from 'lucide-vue-next';
import { usePreferences } from './usePreferences';

import SettingsHeading from './SettingsHeading.vue';
import SettingsNav from './SettingsNav.vue';

import { apiData } from '@/lib/api';
import { router } from '@inertiajs/vue3';
import { onMounted, ref } from 'vue';
const environment = ref<string[][]>([]);
const information = ref<string[][][]>([]);
const checks = ref<Record<string, string>>({});
async function check() {
    try {
        const { data } = await apiData<{ environment: string[][]; information: string[][][]; checks: Record<string, string> }>(
            '/api/v1/settings/diagnostics',
        );
        environment.value = data.environment;
        information.value = data.information;
        checks.value = data.checks;
    } catch {
        checks.value = {};
        toast.error('Unable to run diagnostics.');
    }
}
onMounted(check);
const steps = [
    ['Backup', Database],
    ['Check Compatibility', ShieldCheck],
    ['Migrate Database', Database],
    ['Health Check', Activity],
    ['Complete', CircleCheck],
] as const;
const components = ['Application', 'Database', 'Cache', 'Queue', 'Storage'];
const tools = [
    ['System Logs', Terminal],
    ['Backups', Database],
    ['Cache Management', Database],
    ['Optimize System', Layers],
    ['Queue Management', RefreshCcw],
    ['System Diagnostics', FlaskConical],
] as const;
function defaults() {
    return { maintenance: false, message: "We're currently performing scheduled maintenance. Please check back soon." };
}
const { form, loading, saving, disabled, save, discard, reset, error, load, ready } = usePreferences('runtime', defaults());
const output = ref<string[]>([]);
const running = ref(false);
async function runTool(tool: string) {
    if (tool === 'Backups') {
        router.visit(adminUrl('/website-settings') + '?backups=1');
        return;
    }
    if (tool === 'Cache Management') return clearPages();
    if (tool === 'System Diagnostics') {
        await check();
        output.value = Object.entries(checks.value).map(([name, status]) => name + ' — ' + status);
        return;
    }
    if (tool === 'Optimize System' && !confirm('Rebuild settings and clear rendered pages?')) return;
    running.value = true;
    output.value = [];
    try {
        const { data } = await apiData<{ lines: string[] }>('/api/v1/settings/tools', { method: 'POST', body: JSON.stringify({ tool }) });
        output.value = data.lines.length ? data.lines : ['No local log files found.'];
    } catch {
        toast.error('Unable to run this tool. Check settings management permissions and the server configuration.');
    } finally {
        running.value = false;
    }
}
</script>
<template>
    <Head title="Runtime &amp; System" />
    <AppLayout>
        <form @submit.prevent="save" class="settings-editor text-[#171626]">
            <div v-if="error" role="alert" class="p-3 text-red-700">{{ error }} <button v-if="!ready" type="button" @click="load">Retry</button></div>
            <div v-if="saving" role="status">Saving…</div>
            <main scroll-region class="mx-auto max-w-[1700px] px-5 pb-10 pt-5 md:px-7">
                <SettingsHeading
                    title="Runtime &amp; System"
                    description="Manage the CMS runtime, system health, maintenance, and advanced system settings."
                />
                <div class="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
                    <SettingsNav :loading="loading" class="max-xl:grid sm:max-xl:grid-cols-2 lg:max-xl:grid-cols-3" active="Runtime &amp; System" />
                    <fieldset style="display: contents" :disabled="disabled">
                        <div class="panels">
                            <section>
                                <article>
                                    <header>
                                        <span><CodeXml /></span>
                                        <div>
                                            <h2>Runtime Environment</h2>
                                            <p>View and manage the current backend runtime.</p>
                                        </div>
                                    </header>
                                    <dl class="environment">
                                        <div v-for="[label, value] in environment" :key="label">
                                            <dt>{{ label }}</dt>
                                            <dd>
                                                <span :class="{ badge: label === 'Active Runtime' }">{{ value }}</span>
                                            </dd>
                                        </div>
                                    </dl>
                                    <Link :href="adminUrl('/infrastructure/runtime')" class="migration"><ArrowLeftRight />Migrate Runtime</Link>
                                </article>
                                <article class="flex flex-col">
                                    <header>
                                        <span><Layers /></span>
                                        <div>
                                            <h2>Runtime Migration</h2>
                                            <p>Review runtime compatibility. Migration requires server deployment access.</p>
                                        </div>
                                    </header>
                                    <ol class="steps">
                                        <li v-for="([label, icon], index) in steps" :key="label">
                                            <span><component :is="icon" /></span>{{ label
                                            }}<ArrowRight v-if="index < steps.length - 1" class="arrow" />
                                        </li>
                                    </ol>
                                    <Link :href="adminUrl('/infrastructure/runtime')" class="migration primary"
                                        ><ArrowLeftRight />Review Runtime Migration</Link
                                    >
                                </article>
                            </section>
                            <section>
                                <article>
                                    <header>
                                        <span><Activity /></span>
                                        <div>
                                            <h2>System Health</h2>
                                            <p>Monitor the status of critical system components.</p>
                                        </div>
                                    </header>
                                    <ul class="health" aria-label="Health checks">
                                        <li v-for="name in components" :key="name">
                                            <span>{{ name }}</span
                                            ><span class="badge">{{ checks[name] ?? 'Unchecked' }}</span>
                                            <button type="button" :aria-label="'Check ' + name" @click="check()"><RefreshCcw />Check</button>
                                        </li>
                                    </ul>
                                </article>
                                <article>
                                    <header>
                                        <span><Wrench /></span>
                                        <div>
                                            <h2>Maintenance Mode</h2>
                                            <p>Temporarily make your site unavailable for visitors.</p>
                                        </div>
                                    </header>
                                    <label class="maintenance"
                                        ><SettingsSwitch v-model="form.maintenance" /><span
                                            >Enable maintenance mode<span class="block text-[13px] font-normal text-[#282653]"
                                                >When enabled, only administrators can access the site.</span
                                            ></span
                                        ></label
                                    >
                                    <label class="message"
                                        ><span class="pt-1.5">Maintenance message</span
                                        ><span>
                                            <Textarea v-model="form.message" maxlength="250" /><small
                                                >{{ form.message.length }} / 250 characters</small
                                            ></span
                                        ></label
                                    >
                                </article>
                            </section>
                            <section>
                                <article>
                                    <header>
                                        <span><Monitor /></span>
                                        <div>
                                            <h2>System Information</h2>
                                            <p>Key information about your site and server environment.</p>
                                        </div>
                                    </header>
                                    <div class="info">
                                        <dl v-for="(column, index) in information" :key="index">
                                            <div v-for="[label, value] in column" :key="label">
                                                <dt>{{ label }}</dt>
                                                <dd>{{ value }}</dd>
                                            </div>
                                        </dl>
                                    </div>
                                </article>
                                <article>
                                    <header>
                                        <span><Settings /></span>
                                        <div>
                                            <h2>Advanced System</h2>
                                            <p>Additional system tools and configuration options.</p>
                                        </div>
                                    </header>
                                    <div class="tools">
                                        <button v-for="[label, icon] in tools" :key="label" type="button" :disabled="running" @click="runTool(label)">
                                            <component :is="icon" />{{ label }}
                                        </button>
                                    </div>
                                    <div aria-live="polite">
                                        <p v-if="running">Running…</p>
                                        <p v-for="line in output" :key="line">{{ line }}</p>
                                    </div>
                                </article>
                            </section>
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
    gap: 11px;
    min-width: 0;
}
section {
    display: grid;
    gap: 14px;
    min-width: 0;
}
@media (min-width: 1280px) {
    section {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.07fr);
    }
    section:last-child {
        grid-template-columns: minmax(0, 1.09fr) minmax(0, 1fr);
    }
}
dl > div {
    display: grid;
    grid-template-columns: 41% 1fr;
    align-items: stretch;
    border-radius: 7px;
}
dt,
dd {
    display: flex;
    align-items: center;
    padding: 4px 10px;
    min-height: 30px;
}
dl > div:nth-child(odd),
.health li:nth-child(odd) {
    background: #f7f6fb;
}
.environment {
    margin: 4px 0 0 5px;
}
.badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 2px 7px;
    border-radius: 8px;
    background: #dcf8e6;
    color: #096626;
    line-height: 17px;
    white-space: nowrap;
}
.badge::before {
    content: '';
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: #009c30;
}
.migration,
article button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    border-radius: 8px;
    background: var(--admin-control-fill);
    cursor: pointer;
}
.migration {
    max-width: 100%;
    margin: 7px auto 0;
    width: 200px;
    height: 36px;
    background: #f1e9ff;
    color: #171254;
}
.steps {
    display: flex;
    justify-content: space-between;
    margin: 6px -6px 10px;
    font-size: 13px;
    line-height: 15px;
    text-align: center;
}
.steps li {
    position: relative;
    width: 17%;
    display: flex;
    align-items: center;
    flex-direction: column;
    gap: 4px;
    text-wrap: balance;
}
.steps span {
    display: grid;
    place-items: center;
    width: 45px;
    height: 45px;
    border-radius: 50%;
    background: #f0e7ff;
    color: #5800ff;
}
.arrow {
    position: absolute;
    left: 102%;
    top: 14px;
    color: #969bc7;
    width: 17px;
    height: 17px;
}
.migration.primary {
    margin: auto auto 2px;
    width: 274px;
    height: 44px;
    border: 0;
    border-radius: 11px;
}
.health {
    margin: 4px 10px 0 20px;
}
.health li {
    display: grid;
    grid-template-columns: 41% 1fr 98px;
    align-items: center;
    justify-items: start;
    min-height: 28px;
    border-radius: 7px;
    padding: 3px 6px;
}
.health button {
    width: 100%;
    height: 25px;
    font-size: 13px;
    gap: 8px;
}
.health svg {
    width: 17px;
}
.maintenance {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 6px;
    margin-bottom: 8px;
    cursor: pointer;
}
.message {
    display: grid;
    grid-template-columns: 31% 1fr;
    gap: 7px;
    margin: 6px 4px 0 10px;
    font-size: 13px;
}
textarea {
    height: 72px;
    padding: 6px 9px;
    resize: vertical;
}
small {
    display: block;
    text-align: right;
    font-size: 13px;
    margin-top: 3px;
}
.info {
    display: grid;
    grid-template-columns: 1.06fr 1fr;
    gap: 11px;
    margin-top: 4px;
    font-size: 13px;
}
.info dl > div {
    grid-template-columns: 49% 1fr;
}
.info dt,
.info dd {
    min-height: 27px;
    padding: 3px 6px;
}

.tools {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 16px;
    margin: 4px 4px 0;
}
.tools button {
    justify-content: flex-start;
    min-height: 34px;
    padding-left: 9%;
    font-size: 13px;
    gap: 16px;
}
.tools svg {
    width: 21px;
    flex: none;
}
article button:hover,
.migration:hover {
    filter: brightness(0.965);
}
@container (max-width:480px) {
    .info {
        grid-template-columns: 1fr;
    }
    .tools button {
        padding-left: 6px;
        gap: 5px;
    }
    .health {
        margin-inline: 0;
    }
    .health li {
        grid-template-columns: 1fr 90px 85px;
    }
    .message {
        grid-template-columns: 1fr;
    }
    .steps {
        flex-wrap: wrap;
        gap: 10px;
        justify-content: center;
    }
    .steps li {
        width: 28%;
    }
    .arrow {
        display: none;
    }
}
@container (max-width:355px) {
    .tools {
        grid-template-columns: 1fr;
    }
    .health li {
        grid-template-columns: 1fr auto;
        gap: 5px;
        padding: 5px 0;
    }
    .health li > span:first-child {
        grid-column: 1/-1;
    }
}
.primary {
    background: linear-gradient(#821aff, #4100ed);
    color: white;
}
</style>
<style scoped src="./settings-tab.css"></style>
