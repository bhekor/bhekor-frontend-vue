<script setup lang="ts">
import ThemeAlertBanner from '@/components/themes/ThemeAlertBanner.vue';
import { Button } from '@/components/ui/button';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import {
    disconnectThemeDevSession,
    getThemeDevSession,
    startThemeDevSession,
} from '@/lib/theme-dev-api';
import type { ThemeDevSession } from '@/types/themes';
import { Head, Link } from '@inertiajs/vue3';
import { Check, Code2, Copy, Lightbulb, Maximize2, Minimize2, Monitor, RefreshCw, Smartphone, Tablet, Unplug, X } from 'lucide-vue-next';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

const { canDevelopThemes } = useCmsPermissions();

const PAIRING_STORAGE_KEY = 'bhekor.theme_dev.pairing';

const enabled = ref(true);
const session = ref<ThemeDevSession | null>(null);
const loading = ref(true);
const acting = ref(false);
const forbidden = ref(false);
const error = ref<string | null>(null);
const viewport = ref<'desktop' | 'tablet' | 'mobile'>('desktop');
const previewRoute = ref('/');
const previewMode = ref<'auto' | 'spa' | 'builder'>('auto');
const previewFramework = ref<string>('');
const previewData = ref<'demo' | 'live'>('demo');
const iframeKey = ref(0);
const copied = ref(false);
const previewFullscreen = ref(false);
let pollTimer: ReturnType<typeof setInterval> | null = null;

const frontendReady = computed(() => Boolean(session.value?.frontend?.ready));
const availableFrameworks = computed(() => session.value?.frontend?.frameworks ?? []);
const effectiveMode = computed<'spa' | 'builder'>(() => {
    if (previewMode.value === 'builder') return 'builder';
    if (previewMode.value === 'spa') return 'spa';
    return frontendReady.value ? 'spa' : 'builder';
});
const activeFramework = computed(() => {
    if (previewFramework.value && availableFrameworks.value.includes(previewFramework.value)) {
        return previewFramework.value;
    }
    return session.value?.frontend?.default_framework || availableFrameworks.value[0] || '';
});

const previewSrc = computed(() => {
    const base = session.value?.preview_base_path || '/theme-dev/preview';
    const path = previewRoute.value === '/' ? `${base}/` : `${base}${previewRoute.value}`;
    const params = new URLSearchParams();
    if (previewMode.value !== 'auto') {
        params.set('mode', previewMode.value);
    }
    if (effectiveMode.value === 'spa') {
        if (activeFramework.value) {
            params.set('framework', activeFramework.value);
        }
        if (previewData.value === 'live') {
            params.set('data', 'live');
        }
    }
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
});

const formattedFrontendSize = computed(() => {
    const bytes = session.value?.frontend?.total_bytes ?? 0;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
});

const iframeWidth = computed(() => {
    if (viewport.value === 'mobile') return '390px';
    if (viewport.value === 'tablet') return '768px';
    return '100%';
});

const statusLabel = computed(() => {
    if (!enabled.value) return 'Disabled';
    if (!session.value) return 'Idle';
    return session.value.status;
});

const statusBadgeClass = computed(() => {
    const status = session.value?.status;
    if (status === 'connected') return 'bg-[#d8fbe3] text-[#087536]';
    if (status === 'pairing') return 'bg-[#fff3d6] text-[#9a6700]';
    if (!enabled.value) return 'bg-[#f1eff7] text-[#66637a]';
    return 'bg-[#f1eff7] text-[#302d45]';
});

const pairingCode = computed(() => {
    if (session.value?.status !== 'pairing') {
        return null;
    }
    return session.value.pairing_code || null;
});

const pairingHint = computed(() => {
    const code = pairingCode.value;
    if (!code) {
        return null;
    }
    return `node scripts/preview-cms.mjs --url ${window.location.origin} --code ${code}`;
});

const canStart = computed(
    () => enabled.value && (!session.value || session.value.status === 'disconnected' || session.value.status === 'pairing'),
);

const validationErrors = computed(() => session.value?.validation?.errors ?? []);
const validationWarnings = computed(() => session.value?.validation?.warnings ?? []);
const templateKinds = computed(() => session.value?.template_kinds ?? []);

function readStoredPairing(): { id: string; code: string } | null {
    try {
        const raw = sessionStorage.getItem(PAIRING_STORAGE_KEY);
        if (!raw) {
            return null;
        }
        const parsed = JSON.parse(raw) as { id?: string; code?: string };
        if (typeof parsed.id === 'string' && typeof parsed.code === 'string' && parsed.code !== '') {
            return { id: parsed.id, code: parsed.code };
        }
    } catch {
        /* ignore */
    }
    return null;
}

function storePairing(id: string, code: string) {
    sessionStorage.setItem(PAIRING_STORAGE_KEY, JSON.stringify({ id, code }));
}

function clearStoredPairing() {
    sessionStorage.removeItem(PAIRING_STORAGE_KEY);
}

function applySession(next: ThemeDevSession | null) {
    if (!next) {
        clearStoredPairing();
        session.value = null;
        return;
    }

    if (next.status !== 'pairing') {
        clearStoredPairing();
        session.value = { ...next, pairing_code: null };
        return;
    }

    const stored = readStoredPairing();
    const code =
        next.pairing_code ||
        (session.value?.id === next.id ? session.value.pairing_code : null) ||
        (stored?.id === next.id ? stored.code : null) ||
        null;

    if (code) {
        storePairing(next.id, code);
    }

    session.value = { ...next, pairing_code: code };
}

async function load() {
    if (!canDevelopThemes.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = null;
    try {
        const state = await getThemeDevSession();
        enabled.value = state.enabled;
        applySession(state.session);
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            if (err.code === 'FORBIDDEN' && err.message.toLowerCase().includes('disabled')) {
                enabled.value = false;
            } else {
                forbidden.value = true;
            }
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load development session.';
        }
    } finally {
        loading.value = false;
    }
}

async function startSession() {
    acting.value = true;
    error.value = null;
    copied.value = false;
    try {
        const state = await startThemeDevSession();
        enabled.value = state.enabled;
        if (state.session?.pairing_code) {
            storePairing(state.session.id, state.session.pairing_code);
        }
        applySession(state.session);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to start session.';
    } finally {
        acting.value = false;
    }
}

async function disconnect() {
    acting.value = true;
    error.value = null;
    try {
        await disconnectThemeDevSession();
        clearStoredPairing();
        enabled.value = true;
        session.value = null;
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to disconnect.';
    } finally {
        acting.value = false;
    }
}

async function copyPairingCommand() {
    if (!pairingHint.value) {
        return;
    }
    try {
        await navigator.clipboard.writeText(pairingHint.value);
        copied.value = true;
        window.setTimeout(() => {
            copied.value = false;
        }, 2000);
    } catch {
        error.value = 'Unable to copy to clipboard. Select the command manually.';
    }
}

function refreshPreview() {
    iframeKey.value += 1;
}

function setRoute(path: string) {
    previewRoute.value = path;
    refreshPreview();
}

function openFullscreenPreview() {
    previewFullscreen.value = true;
}

function closeFullscreenPreview() {
    previewFullscreen.value = false;
}

function onFullscreenKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && previewFullscreen.value) {
        closeFullscreenPreview();
    }
}

watch(previewFullscreen, (open) => {
    document.body.style.overflow = open ? 'hidden' : '';
});

onMounted(() => {
    window.addEventListener('keydown', onFullscreenKeydown);
    void load();
    pollTimer = setInterval(() => {
        if (!canDevelopThemes.value || !enabled.value) {
            return;
        }
        void getThemeDevSession()
            .then((state) => {
                const prevSync = session.value?.last_sync_at;
                const prevRev = session.value?.frontend?.revision;
                const prevStatus = session.value?.status;
                enabled.value = state.enabled;
                applySession(state.session);
                const nextRev = state.session?.frontend?.revision;
                if (
                    state.session?.status === 'connected' &&
                    ((state.session.last_sync_at && state.session.last_sync_at !== prevSync) ||
                        (nextRev && nextRev !== prevRev))
                ) {
                    refreshPreview();
                }
                if (prevStatus === 'pairing' && state.session?.status === 'connected') {
                    clearStoredPairing();
                }
            })
            .catch(() => {
                /* ignore poll errors */
            });
    }, 4000);
});

onUnmounted(() => {
    window.removeEventListener('keydown', onFullscreenKeydown);
    document.body.style.overflow = '';
    if (pollTimer) {
        clearInterval(pollTimer);
    }
});
</script>

<template>
    <Head title="Theme Development" />
    <AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto min-h-[calc(100vh-62px)] max-w-[1700px] bg-[#f8f7fb] p-4 text-[#17152b] md:p-6 xl:p-7">
                <header class="mb-7 flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <div class="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                            <Code2 class="size-[22px]" />
                        </div>
                        <div>
                            <h1 class="text-[22px] font-extrabold leading-tight tracking-[-.03em]">Theme Development</h1>
                            <p class="mt-1 text-[14px] font-medium">
                                Connect a local theme package and preview the full site without activating production.
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2.5">
                        <Button variant="outline" class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]" as-child>
                            <Link :href="adminUrl('/themes')">Back to Themes</Link>
                        </Button>
                        <Button
                            v-if="session?.status === 'connected'"
                            variant="outline"
                            class="h-11 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                            @click="refreshPreview"
                        >
                            <RefreshCw class="mr-2 size-[17px]" />Refresh preview
                        </Button>
                        <Button
                            v-if="session && (session.status === 'pairing' || session.status === 'connected')"
                            variant="outline"
                            class="h-11 rounded-[10px] border-red-200 bg-white px-4 text-[13px] text-red-600 hover:bg-red-50"
                            :disabled="acting"
                            @click="disconnect"
                        >
                            <Unplug class="mr-2 size-[17px]" />Disconnect
                        </Button>
                        <Button
                            v-if="canStart"
                            class="h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                            :disabled="acting || forbidden || !enabled"
                            @click="startSession"
                        >
                            {{ session?.status === 'pairing' ? 'New pairing code' : 'Start session' }}
                        </Button>
                    </div>
                </header>

                <div v-if="forbidden || error || !enabled" class="mb-4 space-y-2">
                    <ThemeAlertBanner
                        v-if="forbidden"
                        variant="error"
                        title="Permission required"
                        message="You need the themes.develop permission."
                        :dismissible="false"
                    />
                    <ThemeAlertBanner
                        v-else-if="!enabled"
                        variant="warning"
                        title="Feature disabled"
                        message="Set CMS_THEME_DEV_PREVIEW=true on a non-production install to enable local theme development preview."
                        :dismissible="false"
                    />
                    <ThemeAlertBanner
                        v-else-if="error"
                        variant="error"
                        title="Something went wrong"
                        :message="error"
                        @dismiss="error = null"
                    />
                </div>

                <div v-if="loading" class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                    <div class="h-[420px] animate-pulse rounded-[15px] bg-white" />
                    <div class="h-[420px] animate-pulse rounded-[15px] bg-white" />
                </div>

                <template v-else-if="enabled && !forbidden">
                    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                        <section class="min-w-0 space-y-4">
                            <div class="grid gap-3 sm:grid-cols-3">
                                <div class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                                    <p class="text-[11px] font-bold uppercase tracking-wide text-[#66637a]">Status</p>
                                    <span
                                        class="mt-2 inline-flex rounded-full px-3 py-1 text-[11px] font-bold capitalize"
                                        :class="statusBadgeClass"
                                    >
                                        {{ statusLabel }}
                                    </span>
                                </div>
                                <div class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                                    <p class="text-[11px] font-bold uppercase tracking-wide text-[#66637a]">Package</p>
                                    <p class="mt-2 text-[15px] font-extrabold tracking-tight">{{ session?.package_id || '—' }}</p>
                                    <p v-if="session?.project_label" class="mt-1 text-[12px] text-[#66637a]">{{ session.project_label }}</p>
                                </div>
                                <div class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                                    <p class="text-[11px] font-bold uppercase tracking-wide text-[#66637a]">Runtime</p>
                                    <p class="mt-2 text-[13px] font-semibold leading-snug">
                                        {{ session?.runtime || 'laravel-html+vue-admin' }}
                                    </p>
                                    <p v-if="session?.last_sync_at" class="mt-1 text-[11px] text-[#66637a]">
                                        Last sync {{ session.last_sync_at }}
                                    </p>
                                </div>
                            </div>

                            <section
                                v-if="session?.status === 'pairing'"
                                class="rounded-[15px] border border-[#f0d48a] bg-gradient-to-r from-[#fff8e8] to-[#fff3d6] p-5 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <p class="text-[13px] font-extrabold text-[#7a5a00]">Pairing code</p>
                                <template v-if="pairingCode">
                                    <p class="mt-3 font-mono text-[34px] font-extrabold tracking-[0.2em] text-[#5c4300]">
                                        {{ pairingCode }}
                                    </p>
                                    <p class="mt-2 text-[12px] text-[#7a5a00]/90">
                                        Expires {{ session.pairing_expires_at || 'soon' }}. Keep this page open until the CLI connects.
                                    </p>
                                    <pre
                                        v-if="pairingHint"
                                        class="mt-4 overflow-x-auto rounded-[12px] border border-[#ead7a0] bg-white/80 p-3 text-[12px] text-[#3f320f]"
                                    >{{ pairingHint }}</pre>
                                    <Button
                                        class="mt-3 h-10 rounded-[10px] border-[#ded9eb] bg-white px-4 text-[13px]"
                                        variant="outline"
                                        @click="copyPairingCommand"
                                    >
                                        <Copy class="mr-2 size-4" />{{ copied ? 'Copied' : 'Copy CLI command' }}
                                    </Button>
                                </template>
                                <template v-else>
                                    <p class="mt-2 text-[13px] leading-6 text-[#7a5a00]">
                                        This session is waiting to pair, but the one-time code is only shown right after you create it.
                                        Click <b>New pairing code</b> to generate a fresh code.
                                    </p>
                                </template>
                            </section>

                            <section
                                v-if="!session"
                                class="rounded-[15px] border border-dashed border-[#d9d5e7] bg-white p-10 text-center shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="mx-auto grid size-14 place-items-center rounded-[14px] bg-[#efe6ff] text-violet-700">
                                    <Code2 class="size-7" />
                                </div>
                                <h2 class="mt-4 text-[18px] font-extrabold tracking-tight">No active development session</h2>
                                <p class="mx-auto mt-2 max-w-[460px] text-[13px] leading-6 text-[#66637a]">
                                    Start a session to generate a pairing code, then run
                                    <code class="rounded bg-[#f1eff7] px-1.5 py-0.5 text-[12px]">scripts/preview-cms.mjs</code>
                                    from your theme project.
                                </p>
                                <Button
                                    class="mt-5 h-11 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px]"
                                    :disabled="acting"
                                    @click="startSession"
                                >
                                    Start session
                                </Button>
                            </section>

                            <section
                                v-if="session?.status === 'connected'"
                                class="overflow-hidden rounded-[15px] border border-[#e5e1ed] bg-white shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <div class="flex flex-wrap items-center gap-3 border-b border-[#efedf3] px-4 py-3">
                                    <label class="text-[12px] font-bold text-[#66637a]" for="theme-dev-route">Route</label>
                                    <select
                                        id="theme-dev-route"
                                        v-model="previewRoute"
                                        class="h-10 min-w-[160px] appearance-none rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] px-3 pr-8 text-[13px] outline-none focus:border-violet-400"
                                        @change="refreshPreview"
                                    >
                                        <option value="/">Home</option>
                                        <option v-if="effectiveMode === 'spa'" value="/news">News</option>
                                        <option value="/search">Search</option>
                                        <option value="/__missing-theme-dev-404__">404</option>
                                        <option value="/posts">Posts archive</option>
                                    </select>
                                    <div v-if="frontendReady" class="inline-flex h-10 rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                                        <button
                                            type="button"
                                            class="inline-flex items-center rounded-[8px] px-3 text-[12px] font-semibold"
                                            :class="effectiveMode === 'spa' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                                            @click="previewMode = 'spa'; refreshPreview()"
                                        >
                                            Framework SPA
                                        </button>
                                        <button
                                            type="button"
                                            class="inline-flex items-center rounded-[8px] px-3 text-[12px] font-semibold"
                                            :class="effectiveMode === 'builder' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                                            @click="previewMode = 'builder'; refreshPreview()"
                                        >
                                            Builder HTML
                                        </button>
                                    </div>
                                    <select
                                        v-if="effectiveMode === 'spa' && availableFrameworks.length > 1"
                                        :value="activeFramework"
                                        aria-label="Frontend framework"
                                        class="h-10 appearance-none rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] px-3 pr-7 text-[12px] font-semibold capitalize outline-none focus:border-violet-400"
                                        @change="previewFramework = ($event.target as HTMLSelectElement).value; refreshPreview()"
                                    >
                                        <option v-for="fw in availableFrameworks" :key="fw" :value="fw" class="capitalize">{{ fw }}</option>
                                    </select>
                                    <select
                                        v-if="effectiveMode === 'spa'"
                                        v-model="previewData"
                                        aria-label="Preview data source"
                                        class="h-10 appearance-none rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] px-3 pr-7 text-[12px] font-semibold outline-none focus:border-violet-400"
                                        @change="refreshPreview"
                                    >
                                        <option value="demo">Demo data</option>
                                        <option value="live">Live CMS data</option>
                                    </select>
                                    <div class="ml-auto flex flex-wrap items-center gap-2">
                                        <div class="inline-flex h-10 rounded-[10px] border border-[#dfdbea] bg-[#faf9fd] p-1">
                                            <button
                                                class="inline-flex items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-semibold"
                                                :class="viewport === 'desktop' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                                                @click="viewport = 'desktop'"
                                            >
                                                <Monitor class="size-3.5" />Desktop
                                            </button>
                                            <button
                                                class="inline-flex items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-semibold"
                                                :class="viewport === 'tablet' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                                                @click="viewport = 'tablet'"
                                            >
                                                <Tablet class="size-3.5" />Tablet
                                            </button>
                                            <button
                                                class="inline-flex items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-semibold"
                                                :class="viewport === 'mobile' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                                                @click="viewport = 'mobile'"
                                            >
                                                <Smartphone class="size-3.5" />Mobile
                                            </button>
                                        </div>
                                        <Button
                                            variant="outline"
                                            class="h-10 rounded-[10px] border-[#ded9eb] bg-white px-3 text-[12px]"
                                            @click="openFullscreenPreview"
                                        >
                                            <Maximize2 class="mr-1.5 size-3.5" />Fullscreen
                                        </Button>
                                    </div>
                                </div>
                                <div class="overflow-auto bg-[#f3f1f8] p-3">
                                    <iframe
                                        :key="iframeKey"
                                        :src="previewSrc"
                                        title="Theme development full-site preview"
                                        class="mx-auto min-h-[70vh] rounded-[10px] border border-[#e5e1ed] bg-white shadow-sm"
                                        :style="{ width: iframeWidth }"
                                    />
                                </div>
                                <div class="flex flex-wrap gap-2 border-t border-[#efedf3] px-4 py-3">
                                    <Button
                                        variant="outline"
                                        class="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                        @click="setRoute('/')"
                                    >
                                        Home
                                    </Button>
                                    <Button
                                        variant="outline"
                                        class="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                        @click="setRoute('/search')"
                                    >
                                        Search
                                    </Button>
                                    <Button
                                        variant="outline"
                                        class="h-9 rounded-[8px] border-[#ded9eb] bg-white text-[12px]"
                                        @click="setRoute('/__missing-theme-dev-404__')"
                                    >
                                        Force 404
                                    </Button>
                                </div>
                            </section>

                            <section
                                v-if="validationErrors.length || validationWarnings.length"
                                class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]"
                            >
                                <h2 class="text-[16px] font-extrabold">Validation</h2>
                                <ul v-if="validationErrors.length" class="mt-3 space-y-2 text-[12px] text-red-700">
                                    <li v-for="(row, idx) in validationErrors" :key="'e' + idx" class="rounded-[10px] bg-red-50 px-3 py-2">
                                        <span class="font-mono text-[11px]">{{ row.field }}</span> — {{ row.message }}
                                    </li>
                                </ul>
                                <ul v-if="validationWarnings.length" class="mt-3 space-y-2 text-[12px] text-amber-800">
                                    <li v-for="(row, idx) in validationWarnings" :key="'w' + idx" class="rounded-[10px] bg-amber-50 px-3 py-2">
                                        <span class="font-mono text-[11px]">{{ row.field }}</span> — {{ row.message }}
                                    </li>
                                </ul>
                            </section>
                        </section>

                        <aside class="space-y-4">
                            <section class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                                <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                                    <Lightbulb class="size-5 text-violet-700" />How to connect
                                </h2>
                                <ul class="space-y-3.5 text-[12px] leading-5 text-[#302d45]">
                                    <li class="flex gap-3">
                                        <span class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-violet-600 text-[10px] font-bold text-white">1</span>
                                        <span class="min-w-0">Start a session and copy the pairing code.</span>
                                    </li>
                                    <li class="flex gap-3">
                                        <span class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-violet-600 text-[10px] font-bold text-white">2</span>
                                        <span class="min-w-0">
                                            In your theme repo run
                                            <code class="mx-0.5 inline-block rounded bg-[#f1eff7] px-1.5 py-0.5 font-mono text-[11px]">preview-cms.mjs</code>
                                            with the CMS URL and code.
                                        </span>
                                    </li>
                                    <li class="flex gap-3">
                                        <span class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-violet-600 text-[10px] font-bold text-white">3</span>
                                        <span class="min-w-0">
                                            Edit
                                            <code class="mx-0.5 inline-block rounded bg-[#f1eff7] px-1.5 py-0.5 font-mono text-[11px]">package/</code>
                                            — sync updates the preview iframe.
                                        </span>
                                    </li>
                                </ul>
                            </section>

                            <section class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                                <h2 class="mb-3 text-[16px] font-extrabold">Synced frontend</h2>
                                <div v-if="frontendReady" class="space-y-2">
                                    <div class="flex flex-wrap gap-2">
                                        <span
                                            v-for="fw in availableFrameworks"
                                            :key="fw"
                                            class="rounded-full bg-[#e8f8ee] px-2.5 py-1 text-[11px] font-bold uppercase text-[#087536]"
                                        >
                                            {{ fw }}
                                        </span>
                                    </div>
                                    <p class="text-[12px] text-[#66637a]">
                                        {{ session?.frontend?.files_count ?? 0 }} files · {{ formattedFrontendSize }}
                                    </p>
                                    <p class="text-[11px] text-[#66637a]">
                                        Default renderer: <span class="font-semibold text-[#302d45]">Framework SPA</span>
                                    </p>
                                </div>
                                <p v-else class="text-[12px] text-[#66637a]">
                                    No Vue/React bundle synced yet. Preview uses Builder HTML fallback until
                                    <code class="rounded bg-[#f1eff7] px-1 py-0.5 font-mono text-[11px]">preview-cms.mjs</code>
                                    pushes <code class="rounded bg-[#f1eff7] px-1 py-0.5 font-mono text-[11px]">package/frontend/</code>.
                                </p>
                            </section>

                            <section class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                                <h2 class="mb-3 text-[16px] font-extrabold">Synced templates</h2>
                                <div v-if="templateKinds.length" class="flex flex-wrap gap-2">
                                    <span
                                        v-for="kind in templateKinds"
                                        :key="kind"
                                        class="rounded-full bg-[#f1eff7] px-2.5 py-1 text-[11px] font-bold text-[#302d45]"
                                    >
                                        {{ kind }}
                                    </span>
                                </div>
                                <p v-else class="text-[12px] text-[#66637a]">No overlay templates yet. Pair the CLI to push package templates.</p>
                            </section>

                            <section class="rounded-[15px] border border-[#e5e1ed] bg-white p-4 shadow-[0_3px_10px_rgba(29,22,55,.05)]">
                                <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold">
                                    <Check class="size-5 text-emerald-600" />Tips
                                </h2>
                                <ul class="space-y-2.5 text-[12px] leading-5">
                                    <li class="flex gap-2.5">
                                        <Check class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                                        <span class="min-w-0">
                                            Local
                                            <code class="mx-0.5 inline-block rounded bg-[#f1eff7] px-1.5 py-0.5 font-mono text-[11px]">*.test</code>
                                            HTTPS skips Node TLS verification automatically.
                                        </span>
                                    </li>
                                    <li class="flex gap-2.5">
                                        <Check class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                                        <span class="min-w-0">Development overlay never sets the production active theme.</span>
                                    </li>
                                    <li class="flex gap-2.5">
                                        <Check class="mt-0.5 size-[17px] shrink-0 rounded-full bg-emerald-500 p-0.5 text-white" />
                                        <span class="min-w-0">Still validate and ZIP before staging or production installs.</span>
                                    </li>
                                </ul>
                            </section>
                        </aside>
                    </div>
                </template>
            </main>
        </div>

        <Teleport to="body">
            <div
                v-if="previewFullscreen && session?.status === 'connected'"
                class="fixed inset-0 z-[80] flex flex-col bg-[#171626]/55 backdrop-blur-[2px]"
                role="dialog"
                aria-modal="true"
                aria-label="Fullscreen theme preview"
            >
                <div class="flex h-14 shrink-0 items-center gap-3 border-b border-[#e7e5ef] bg-[#faf9fd] px-4 md:px-5">
                    <p class="hidden text-[13px] font-extrabold tracking-tight text-[#17152b] sm:block">Theme preview</p>
                    <label class="sr-only" for="theme-dev-route-fs">Route</label>
                    <select
                        id="theme-dev-route-fs"
                        v-model="previewRoute"
                        class="h-9 min-w-[140px] appearance-none rounded-[10px] border border-[#dfdbea] bg-white px-3 pr-8 text-[13px] outline-none focus:border-violet-400"
                        @change="refreshPreview"
                    >
                        <option value="/">Home</option>
                        <option v-if="effectiveMode === 'spa'" value="/news">News</option>
                        <option value="/search">Search</option>
                        <option value="/__missing-theme-dev-404__">404</option>
                        <option value="/posts">Posts archive</option>
                    </select>
                    <div v-if="frontendReady" class="inline-flex h-9 rounded-[10px] border border-[#dfdbea] bg-white p-1">
                        <button
                            type="button"
                            class="inline-flex items-center rounded-[8px] px-2.5 text-[12px] font-semibold"
                            :class="effectiveMode === 'spa' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                            @click="previewMode = 'spa'; refreshPreview()"
                        >
                            SPA
                        </button>
                        <button
                            type="button"
                            class="inline-flex items-center rounded-[8px] px-2.5 text-[12px] font-semibold"
                            :class="effectiveMode === 'builder' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                            @click="previewMode = 'builder'; refreshPreview()"
                        >
                            HTML
                        </button>
                    </div>
                    <select
                        v-if="effectiveMode === 'spa' && availableFrameworks.length > 1"
                        :value="activeFramework"
                        aria-label="Frontend framework"
                        class="h-9 appearance-none rounded-[10px] border border-[#dfdbea] bg-white px-2.5 pr-6 text-[12px] font-semibold capitalize outline-none focus:border-violet-400"
                        @change="previewFramework = ($event.target as HTMLSelectElement).value; refreshPreview()"
                    >
                        <option v-for="fw in availableFrameworks" :key="fw" :value="fw">{{ fw }}</option>
                    </select>
                    <select
                        v-if="effectiveMode === 'spa'"
                        v-model="previewData"
                        aria-label="Preview data source"
                        class="h-9 appearance-none rounded-[10px] border border-[#dfdbea] bg-white px-2.5 pr-6 text-[12px] font-semibold outline-none focus:border-violet-400"
                        @change="refreshPreview"
                    >
                        <option value="demo">Demo</option>
                        <option value="live">Live CMS</option>
                    </select>
                    <div class="inline-flex h-9 rounded-[10px] border border-[#dfdbea] bg-white p-1">
                        <button
                            class="inline-flex items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-semibold"
                            :class="viewport === 'desktop' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                            @click="viewport = 'desktop'"
                        >
                            <Monitor class="size-3.5" />
                            <span class="hidden sm:inline">Desktop</span>
                        </button>
                        <button
                            class="inline-flex items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-semibold"
                            :class="viewport === 'tablet' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                            @click="viewport = 'tablet'"
                        >
                            <Tablet class="size-3.5" />
                            <span class="hidden sm:inline">Tablet</span>
                        </button>
                        <button
                            class="inline-flex items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-semibold"
                            :class="viewport === 'mobile' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-[#242039]'"
                            @click="viewport = 'mobile'"
                        >
                            <Smartphone class="size-3.5" />
                            <span class="hidden sm:inline">Mobile</span>
                        </button>
                    </div>
                    <div class="ml-auto flex items-center gap-2">
                        <Button
                            variant="outline"
                            class="h-9 rounded-[10px] border-[#ded9eb] bg-white px-3 text-[12px]"
                            @click="refreshPreview"
                        >
                            <RefreshCw class="mr-1.5 size-3.5" />Refresh
                        </Button>
                        <Button
                            variant="outline"
                            class="h-9 rounded-[10px] border-[#ded9eb] bg-white px-3 text-[12px]"
                            @click="closeFullscreenPreview"
                        >
                            <Minimize2 class="mr-1.5 size-3.5" />Exit
                        </Button>
                        <button
                            type="button"
                            class="grid size-9 place-items-center rounded-[10px] border border-[#ded9eb] bg-white text-[#242039] hover:bg-[#f6f2fc]"
                            aria-label="Close fullscreen preview"
                            @click="closeFullscreenPreview"
                        >
                            <X class="size-4" />
                        </button>
                    </div>
                </div>
                <div class="flex min-h-0 flex-1 items-stretch justify-center overflow-auto bg-[#f3f1f8] p-3 md:p-4">
                    <iframe
                        :key="'fs-' + iframeKey"
                        :src="previewSrc"
                        title="Theme development fullscreen preview"
                        class="h-full min-h-[calc(100vh-4.5rem)] rounded-[12px] border border-[#e5e1ed] bg-white shadow-[0_12px_40px_rgba(23,22,38,0.18)]"
                        :style="{ width: iframeWidth, maxWidth: '100%' }"
                    />
                </div>
            </div>
        </Teleport>
    </AppLayout>
</template>
