<script setup lang="ts">
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Head } from '@inertiajs/vue3';
import {
    ArrowLeft,
    ArrowRight,
    Boxes,
    BriefcaseBusiness,
    Check,
    ChevronDown,
    CircleCheck,
    Code2,
    Database,
    Download,
    Eye,
    EyeOff,
    FilePlus2,
    Folder,
    Gauge,
    HardDrive,
    Headphones,
    Info,
    Layers3,
    LayoutGrid,
    Mail,
    Monitor,
    PanelsTopLeft,
    Pencil,
    RefreshCw,
    Scale,
    Search,
    Settings,
    ShieldCheck,
    Store,
    Target,
    UserRound,
} from 'lucide-vue-next';
import { computed, reactive, ref, watch } from 'vue';

function options(labels: string[]) {
    return labels.map((label) => ({ label, value: label }));
}

type WizardStep = { title: string; slug: string };
const steps: WizardStep[] = [
    { title: 'Website Information', slug: 'website-information' },
    { title: 'Choose Runtime', slug: 'choose-runtime' },
    { title: 'Site Configuration', slug: 'site-configuration' },
    { title: 'Choose a Theme', slug: 'choose-theme' },
    { title: 'Confirm & Install', slug: 'confirm-install' },
    { title: 'Installation Progress', slug: 'installation-progress' },
    { title: 'Installation Complete', slug: 'installation-complete' },
];
const currentStep = ref(0);
const notice = ref('');
const installationStatus = ref<'idle' | 'installing' | 'failed' | 'installed'>('idle');
const installationPercent = ref(0);
const installationError = ref('');
const installationSteps = ref([
    { id: 'requirements', label: 'System requirements verified', status: 'completed' },
    { id: 'database', label: 'Database connected', status: 'pending' },
    { id: 'migrations', label: 'Database tables created', status: 'pending' },
    { id: 'identity', label: 'Roles and permissions configured', status: 'pending' },
    { id: 'administrator', label: 'Administrator created', status: 'pending' },
    { id: 'settings', label: 'Website settings saved', status: 'pending' },
    { id: 'theme', label: 'Installing selected theme', status: 'pending' },
    { id: 'content', label: 'Creating initial content', status: 'pending' },
    { id: 'finalizing', label: 'Finalizing installation', status: 'pending' },
]);
const showPassword = ref(false);
const fieldErrors = reactive<Record<string, string[]>>({});
const selectedRuntime = ref<'php' | 'rust' | 'go'>('php');
const selectedTheme = ref('business');
const themeMode = ref<'themes' | 'starters' | 'blank'>('themes');
const themeCategory = ref('All Categories');
const themeSearch = ref('');
const themeCatalog = ref<Array<{ id: string; name: string; description: string; category: string; compatible: boolean; has_demo_package: boolean; preview_url: string | null }>>([]);
const starterCatalog = ref<Array<{ id: string; theme_id: string; name: string; description: string; category: string; compatible: boolean }>>([]);
const advancedOpen = ref(false);
const redisEnabled = ref(true);
const connectionState = reactive({ database: 'untested', redis: 'untested', mail: 'untested' });
const config = reactive({
    databaseDriver: 'MySQL',
    databaseHost: '127.0.0.1',
    databasePort: '3306',
    databaseName: 'branble_site',
    databaseUser: 'branble_user',
    databasePassword: '',
    redisHost: '127.0.0.1',
    redisPort: '6379',
    redisPassword: '',
    storageDriver: 'Local (Server Storage)',
    mailDriver: 'SMTP',
    mailHost: '',
    mailPort: '587',
    mailEncryption: 'TLS',
    mailUser: '',
    mailPassword: '',
    appUrl: window.location.origin,
    environment: 'Production',
    debugMode: false,
});
const data = reactive({
    siteName: '',
    tagline: '',
    protocol: window.location.protocol + '//',
    domain: window.location.host,
    language: 'en-US',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    fullName: '',
    email: '',
    username: '',
    password: '',
    password_confirmation: '',
    initialContent: { sample: true, pages: true, menus: true, demo: false },
});
const displayStep = computed(() => steps[currentStep.value] ?? steps[0]);
const runtimeOptions = [
    {
        id: 'php' as const,
        name: 'Laravel PHP',
        logo: 'PHP',
        description: 'The widely adopted, stable, and versatile option for most websites.',
        points: ['Easy to set up', 'Large ecosystem', 'Wide hosting support', 'Ideal for most use cases'],
        recommended: true,
        available: true,
    },
    {
        id: 'rust' as const,
        name: 'Rust',
        logo: 'R',
        description: 'A high-performance, memory-safe option for demanding applications.',
        points: ['High performance', 'Memory safety', 'Excellent for high traffic', 'Modern and efficient'],
        recommended: false,
        available: false,
    },
    {
        id: 'go' as const,
        name: 'Go',
        logo: 'GO',
        description: 'A fast, lightweight, and scalable option built for modern web apps.',
        points: ['High speed and low latency', 'Lightweight and scalable', 'Great for real-time applications', 'Efficient resource usage'],
        recommended: false,
        available: false,
    },
];
const runtimeName = computed(() => runtimeOptions.find((runtime) => runtime.id === selectedRuntime.value)?.name ?? 'Laravel PHP');
const runtimeRows = [
    { label: 'Performance', icon: Gauge, ratings: [4, 5, 5] },
    { label: 'Ease of Setup', icon: Settings, ratings: [5, 3, 4] },
    { label: 'Ecosystem & Packages', icon: Boxes, ratings: [5, 4, 3] },
];
const themeCards = [
    {
        id: 'business',
        name: 'Branble Business',
        category: 'Business',
        description: 'A clean and modern theme for businesses, agencies, and professional services.',
        preview: 'business',
        popular: true,
        nav: 'Home    Services    About    Contact',
        headline: 'Grow Your Business Online',
        sub: 'A modern, professional website for businesses and service providers.',
        action: 'Get Started',
    },
    {
        id: 'agency',
        name: 'Branble Agency',
        category: 'Agency',
        description: 'A bold and creative theme for digital agencies and creative professionals.',
        preview: 'agency',
        popular: false,
        nav: 'Home    Work    Services    About',
        headline: 'Creative Digital Agency',
        sub: 'We build stunning digital experiences that drive results.',
        action: 'Our Work',
    },
    {
        id: 'store',
        name: 'Branble Store',
        category: 'eCommerce',
        description: 'A fully featured theme for online stores and eCommerce websites.',
        preview: 'store',
        popular: false,
        nav: 'Home    Shop    Categories    About',
        headline: 'Modern Online Store',
        sub: 'Start selling online with a powerful and beautiful ecommerce website.',
        action: 'Shop Now',
    },
    {
        id: 'portfolio',
        name: 'Branble Portfolio',
        category: 'Portfolio',
        description: 'A stylish theme to showcase your work, projects, and creativity.',
        preview: 'portfolio',
        popular: false,
        nav: 'Home    Portfolio    About    Contact',
        headline: 'My Portfolio',
        sub: 'Thoughtful work, made with purpose.',
        action: 'View Projects',
    },
    {
        id: 'blog',
        name: 'Branble Blog',
        category: 'Blog & Magazine',
        description: 'A clean and readable theme for bloggers, writers, and content creators.',
        preview: 'blog',
        popular: false,
        nav: 'Home    Blog    Categories    About',
        headline: 'Stories, Ideas and Insights',
        sub: 'Thoughts, tutorials, and updates on business, technology, and design.',
        action: 'Read Stories',
    },
    {
        id: 'corporate',
        name: 'Branble Corporate',
        category: 'Business',
        description: 'A professional and trustworthy theme for corporate and enterprise websites.',
        preview: 'corporate',
        popular: false,
        nav: 'Home    Solutions    Company    Contact',
        headline: 'Enterprise Solutions',
        sub: 'Reliable, scalable, and modern web presence for your organization.',
        action: 'Get Started',
    },
];
const starterCards = [
    { ...themeCards[0], id: 'starter-business', name: 'Business Website', popular: true },
    { ...themeCards[2], id: 'starter-store', name: 'Online Store' },
    { ...themeCards[4], id: 'starter-blog', name: 'Blog & Magazine' },
    { ...themeCards[3], id: 'starter-portfolio', name: 'Creative Portfolio' },
    { ...themeCards[1], id: 'starter-agency', name: 'Agency Launch' },
    { ...themeCards[5], id: 'starter-corporate', name: 'Corporate Website' },
];
const blankCards = [
    {
        ...themeCards[0],
        id: 'blank-site',
        name: 'Blank Site',
        popular: false,
        description: 'Start with a clean site and build your pages from scratch.',
        preview: 'blank',
        headline: 'Your Site Starts Here',
        action: 'Start Building',
    },
    ...themeCards.slice(1),
];
const visibleThemeCards = computed(() => {
    const source = themeMode.value === 'starters' ? starterCards : themeMode.value === 'blank' ? blankCards : themeCards;
    const query = themeSearch.value.trim().toLowerCase();
    return source.filter(
        (card) =>
            (themeCategory.value === 'All Categories' || card.category === themeCategory.value) &&
            (!query || `${card.name} ${card.description}`.toLowerCase().includes(query)),
    );
});

type Draft = {
    step: number;
    runtime: typeof selectedRuntime.value;
    theme: string;
    mode: typeof themeMode.value;
    redis: boolean;
    debug: boolean;
    content: typeof data.initialContent;
    data: Partial<typeof data>;
    config: Partial<typeof config>;
};
const props = defineProps<{
    revision: number;
    draft: Partial<Draft>;
    status: string;
    languages?: Record<string, string>;
    timezones?: string[];
    phpVersion?: string;
    phpAvailable?: boolean;
    runtimes?: Record<string, { name: string; available: boolean; recommended: boolean }>;
}>();
const languageOptions = computed(() =>
    Object.entries(props.languages ?? { 'en-US': 'English (United States)' }).map(([value, label]) => ({ value, label })),
);
const timezoneOptions = computed(() => (props.timezones ?? [data.timezone]).map((timezone) => ({ value: timezone, label: timezone })));
runtimeOptions[0].available = props.runtimes?.php.available ?? props.phpAvailable ?? runtimeOptions[0].available;
runtimeOptions[1].available = props.runtimes?.rust.available ?? false;
runtimeOptions[2].available = props.runtimes?.go.available ?? false;
let revision = props.revision;
if (props.draft.step !== undefined) {
    const saved = props.draft;
    Object.assign(data, saved.data, { initialContent: saved.content });
    Object.assign(config, saved.config, { debugMode: saved.debug });
    selectedRuntime.value = saved.runtime ?? 'php';
    selectedTheme.value = saved.theme ?? 'business';
    themeMode.value = saved.mode ?? 'themes';
    redisEnabled.value = saved.redis ?? true;
    currentStep.value = saved.step ?? 0;
    notice.value = 'Draft restored. Re-enter passwords before installing.';
}

watch(
    [
        () => config.databaseDriver,
        () => config.databaseHost,
        () => config.databasePort,
        () => config.databaseName,
        () => config.databaseUser,
        () => config.databasePassword,
    ],
    () => {
        connectionState.database = 'untested';
    },
);
watch(
    [() => redisEnabled.value, () => config.redisHost, () => config.redisPort, () => config.redisPassword],
    () => {
        connectionState.redis = redisEnabled.value ? 'untested' : 'disabled';
    },
);
watch(
    [
        () => config.mailDriver,
        () => config.mailHost,
        () => config.mailPort,
        () => config.mailEncryption,
        () => config.mailUser,
        () => config.mailPassword,
    ],
    () => {
        connectionState.mail = 'untested';
    },
);

function snapshot() {
    // Only persist explicitly selected fields. Credentials belong to the final submission.
    const { siteName, tagline, protocol, domain, language, timezone, fullName, email, username, initialContent } = data;
    const website = { siteName, tagline, protocol, domain, language, timezone, fullName, email, username };
    const settings = {
        databaseDriver: config.databaseDriver,
        databaseHost: config.databaseHost,
        databasePort: config.databasePort,
        databaseName: config.databaseName,
        databaseUser: config.databaseUser,
        redisHost: config.redisHost,
        redisPort: config.redisPort,
        storageDriver: config.storageDriver,
        mailDriver: config.mailDriver,
        mailHost: config.mailHost,
        mailPort: config.mailPort,
        mailEncryption: config.mailEncryption,
        mailUser: config.mailUser,
        appUrl: config.appUrl,
        environment: config.environment,
    };
    return JSON.stringify({
        step: currentStep.value, runtime: selectedRuntime.value, mode: themeMode.value,
        theme: selectedTheme.value, redis: redisEnabled.value, debug: config.debugMode,
        content: initialContent, data: website, config: settings,
    });
}

let timer: ReturnType<typeof setTimeout>;
let queue = Promise.resolve();
watch(snapshot, (value, previous) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
        queue = queue.then(async () => {
            try {
                const response = await fetch('/onboarding/draft', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json', 'X-Bhekor-Setup': '1', Accept: 'application/json' },
                    body: JSON.stringify({ ...JSON.parse(value), revision }),
                });
                if (!response.ok) {
                    notice.value = response.status === 409 ? 'Draft changed elsewhere. Reload to resume.' : 'Draft could not be saved. Check setup access.';
                    return;
                }
                revision = (await response.json()).revision;
            } catch {
                notice.value = 'Draft could not be saved. Check your connection.';
            }
        });
    }, JSON.parse(previous).step === currentStep.value ? 400 : 0);
});

async function loadThemeCatalog() {
    try {
        const response = await fetch('/onboarding/themes', {
            credentials: 'same-origin',
            headers: { 'X-Bhekor-Setup': '1', Accept: 'application/json' },
        });
        if (!response.ok) return;
        const catalog = await response.json();
        themeCatalog.value = Array.isArray(catalog.themes) ? catalog.themes : [];
        starterCatalog.value = Array.isArray(catalog.starter_sites) ? catalog.starter_sites : [];
    } catch {
        notice.value = 'Theme catalog could not be loaded.';
    }
}

watch(currentStep, (step) => {
    if (step === 3) void loadThemeCatalog();
    if (step === 4) void loadRequirements();
});

const passwordScore = computed(() => {
    if (!data.password) return 0;
    let score = data.password.length >= 12 ? 1 : 0;
    if (/[a-z]/.test(data.password) && /[A-Z]/.test(data.password)) score++;
    if (/\d/.test(data.password)) score++;
    if (/[^A-Za-z0-9]/.test(data.password)) score++;
    return Math.min(score, 4);
});

async function next() {
    if (
        currentStep.value === 0 &&
        (!data.siteName.trim() || !data.domain.trim() || !data.fullName.trim() || !data.email.trim() || !data.username.trim() || !data.password || !data.password_confirmation)
    ) {
        notice.value = 'Complete the required fields to continue.';
        return;
    }
    if (currentStep.value === 0) {
        try {
            const response = await fetch('/onboarding/website', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', 'X-Bhekor-Setup': '1', Accept: 'application/json' },
                body: JSON.stringify(data),
            });
            const text = await response.text();
            let result: { revision?: number; errors?: Record<string, string[]> } = {};
            try {
                result = text ? JSON.parse(text) : {};
            } catch {
                notice.value = `Website validation returned an unexpected response (${response.status}).`;
                return;
            }
            if (!response.ok) {
                Object.keys(fieldErrors).forEach((key) => delete fieldErrors[key]);
                Object.entries(result.errors ?? {}).forEach(([key, messages]) => {
                    fieldErrors[key] = messages as string[];
                });
                notice.value = 'Resolve the highlighted information before continuing.';
                return;
            }
            if (typeof result.revision !== 'number') {
                notice.value = 'Setup did not return a revision. Refresh setup before continuing.';
                return;
            }
            revision = result.revision;
            Object.keys(fieldErrors).forEach((key) => delete fieldErrors[key]);
        } catch {
            notice.value = 'Website validation could not be completed. Check your connection and refresh setup.';
            return;
        }
    }
    notice.value = '';
    if (currentStep.value < steps.length - 1) currentStep.value++;
}
function back() {
    notice.value = '';
    if (currentStep.value > 0) currentStep.value--;
}
function skip() {
    notice.value = 'Setup can be skipped in this preview. No installation has been started.';
}
async function useDefaultRuntime() {
    selectedRuntime.value = 'php';
    try {
        const response = await fetch('/onboarding/runtime', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', 'X-Bhekor-Setup': '1', Accept: 'application/json' },
            body: JSON.stringify({ runtime: 'php' }),
        });
        if (!response.ok) {
            notice.value = 'Laravel PHP could not be selected.';
            return;
        }
        revision = (await response.json()).revision;
    } catch {
        notice.value = 'Runtime selection could not be saved.';
        return;
    }
    notice.value = '';
    currentStep.value = Math.min(2, steps.length - 1);
}
async function testConnection(service: 'database' | 'redis') {
    connectionState[service] = 'testing';
    const endpoint = service === 'database' ? '/onboarding/test/database' : '/onboarding/test/redis';
    const payload = service === 'database'
        ? {
            databaseDriver: config.databaseDriver,
            databaseHost: config.databaseHost,
            databasePort: config.databasePort,
            databaseName: config.databaseName,
            databaseUser: config.databaseUser,
            databasePassword: config.databasePassword,
        }
        : {
            redisHost: config.redisHost,
            redisPort: config.redisPort,
            redisPassword: config.redisPassword,
        };
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', 'X-Bhekor-Setup': '1', Accept: 'application/json' },
            body: JSON.stringify(payload),
        });
        const result = await response.json();
        if (!response.ok) {
            connectionState[service] = 'failed';
            notice.value = service === 'database'
                ? 'Database configuration is invalid.'
                : 'Redis configuration is invalid.';
            return;
        }
        connectionState[service] = result.connected ? 'success' : 'failed';
        notice.value = result.message ?? (result.connected ? 'Connection successful.' : 'Connection failed.');
    } catch {
        connectionState[service] = 'failed';
        notice.value = 'Connection test could not be completed.';
    }
}
async function testMail() {
    connectionState.mail = 'testing';
    try {
        const response = await fetch('/onboarding/test/mail', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', 'X-Bhekor-Setup': '1', Accept: 'application/json' },
            body: JSON.stringify({
                mailDriver: config.mailDriver,
                mailHost: config.mailHost,
                mailPort: config.mailPort,
                mailEncryption: config.mailEncryption,
                mailUser: config.mailUser,
                mailPassword: config.mailPassword,
            }),
        });
        const result = await response.json();
        connectionState.mail = response.ok && result.connected ? 'success' : 'failed';
        notice.value = result.message ?? (connectionState.mail === 'success' ? 'Mail connection successful.' : 'Mail connection failed.');
    } catch {
        connectionState.mail = 'failed';
        notice.value = 'Mail connection test could not be completed.';
    }
}
async function saveConfiguration(skipAdvanced = false) {
    try {
        const response = await fetch('/onboarding/configuration', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', 'X-Bhekor-Setup': '1', Accept: 'application/json' },
            body: JSON.stringify({
                ...config,
                redis: redisEnabled.value,
                debug: config.debugMode,
            }),
        });
        const result = await response.json();
        if (!response.ok) {
            Object.keys(fieldErrors).forEach((key) => delete fieldErrors[key]);
            Object.entries(result.errors ?? {}).forEach(([key, messages]) => {
                fieldErrors[key] = messages as string[];
            });
            notice.value = 'Resolve the highlighted site configuration fields.';
            return false;
        }
        revision = result.revision;
        if (skipAdvanced) notice.value = '';
        return true;
    } catch {
        notice.value = 'Site configuration could not be saved.';
        return false;
    }
}
async function skipAdvanced() {
    if (!await saveConfiguration(true)) return;
    advancedOpen.value = false;
    notice.value = '';
    currentStep.value = Math.min(3, steps.length - 1);
}
function switchThemeMode(mode: 'themes' | 'starters' | 'blank') {
    themeMode.value = mode;
    const source = mode === 'starters' ? starterCards : mode === 'blank' ? blankCards : themeCards;
    selectedTheme.value = source[0]?.id ?? '';
    if (mode === 'blank') {
        data.initialContent.sample = false;
        data.initialContent.pages = false;
        data.initialContent.menus = false;
        data.initialContent.demo = false;
    }
}
async function chooseDefaultTheme() {
    const content = themeMode.value === 'blank'
        ? { sample: false, pages: false, menus: false, demo: false }
        : data.initialContent;
    try {
        const response = await fetch('/onboarding/theme', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', 'X-Bhekor-Setup': '1', Accept: 'application/json' },
            body: JSON.stringify({ mode: themeMode.value, theme: selectedTheme.value, content }),
        });
        const result = await response.json();
        if (!response.ok) {
            notice.value = 'The theme selection could not be saved.';
            return;
        }
        revision = result.revision;
    } catch {
        notice.value = 'The theme selection could not be saved.';
        return;
    }
    notice.value = '';
    currentStep.value = Math.min(4, steps.length - 1);
}
function showThemeInfo(name: string) {
    notice.value = `${name} theme details are available in this preview.`;
}
const systemRequirements = ref<Array<{ key: string; label: string; passed: boolean; value: string }>>([
    { key: 'php', label: 'PHP 8.3+', passed: !!props.phpAvailable, value: props.phpVersion ?? 'Unavailable' },
]);
const requirementsPassed = ref(false);
async function loadRequirements() {
    try {
        const response = await fetch('/onboarding/requirements', {
            credentials: 'same-origin',
            headers: { 'X-Bhekor-Setup': '1', Accept: 'application/json' },
        });
        if (!response.ok) return;
        const result = await response.json();
        systemRequirements.value = Array.isArray(result.requirements) ? result.requirements : [];
        requirementsPassed.value = !!result.passed;
    } catch {
        requirementsPassed.value = false;
    }
}
const siteUrl = computed(() => `${data.protocol}${data.domain}`);
watch(siteUrl, (url) => {
    config.appUrl = url;
});
function editSection(step: number) {
    notice.value = '';
    currentStep.value = step;
}
async function startInstallPreview(retry = false) {
    installationStatus.value = 'installing';
    installationError.value = '';
    installationPercent.value = 12;
    currentStep.value = 5;
    notice.value = 'Starting installation…';
    const pollProgress = async () => {
        try {
            const response = await fetch('/onboarding/progress', {
                credentials: 'same-origin',
                headers: { 'X-Bhekor-Setup': '1', Accept: 'application/json' },
            });
            if (!response.ok) return;
            const result = await response.json();
            if (Array.isArray(result.progress?.steps)) installationSteps.value = result.progress.steps;
            installationPercent.value = Number(result.progress?.percent ?? installationPercent.value);
            if (result.progress?.error) installationError.value = result.progress.error;
            if (result.status === 'failed') {
                installationStatus.value = 'failed';
            } else if (result.status === 'installed') {
                installationStatus.value = 'installed';
                installationPercent.value = 100;
                currentStep.value = 6;
                if (polling) clearInterval(polling);
            }
        } catch {
            // The install response remains authoritative if a progress poll fails.
        }
    };
    const polling = setInterval(() => void pollProgress(), 300);
    await pollProgress();
    try {
        const response = await fetch(retry ? '/onboarding/retry' : '/onboarding/install', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', 'X-Bhekor-Setup': '1', Accept: 'application/json' },
            body: '{}',
        });
        const result = await response.json();
        if (polling) clearInterval(polling);
        if (!response.ok || !result.success) {
            installationStatus.value = 'failed';
            installationError.value = result.message ?? 'Installation failed.';
            notice.value = installationError.value;
            await pollProgress();
            return;
        }
        installationStatus.value = 'installed';
        installationPercent.value = 100;
        notice.value = '';
        currentStep.value = 6;
        await pollProgress();
    } catch {
        if (polling) clearInterval(polling);
        installationStatus.value = 'failed';
        installationError.value = 'Installation could not be started. Please retry.';
        notice.value = installationError.value;
    }
}
</script>

<template>
    <Head :title="currentStep === 1 ? 'Choose Your Runtime' : currentStep === 0 ? 'Set Up Your Website' : displayStep.title" />
    <main class="onboarding flex h-dvh overflow-hidden bg-[#fbfaff] text-[#101127]">
        <aside
            class="onboarding-sidebar relative flex w-[24.6%] min-w-[320px] max-w-[412px] shrink-0 flex-col overflow-hidden px-[5.4%] pt-8"
            :class="
                currentStep === 1
                    ? 'runtime-sidebar'
                    : currentStep === 2
                      ? 'config-sidebar'
                      : currentStep === 3
                        ? 'theme-sidebar'
                        : currentStep >= 4
                          ? 'confirm-sidebar'
                          : ''
            "
        >
            <div class="relative z-10 flex items-center gap-3">
                <span
                    class="grid size-[46px] place-items-center rounded-[12px] bg-gradient-to-br from-[#8c3df4] to-[#5c13d9] text-[31px] font-extrabold leading-none text-white shadow-[0_6px_14px_rgba(104,36,221,.25)]"
                    >B</span
                ><span class="text-[24px] font-extrabold tracking-[-.04em]">Branble CMS</span>
            </div>
            <p class="relative z-10 mt-5 max-w-[290px] text-[16px] leading-[1.45] text-[#42445f]">
                Let's get your website up and running in a few simple steps.
            </p>
            <nav class="relative z-10 mt-7" aria-label="Setup progress">
                <div class="absolute inset-y-[25px] left-[calc(0.875rem+18px)] w-[2px] -translate-x-1/2 bg-[#d9d6e9]" />
                <Button
                    variant="ghost"
                    size="sm"
                    v-for="(step, index) in steps"
                    :key="step.slug"
                    :disabled="index > currentStep"
                    :aria-label="step.title"
                    class="relative flex min-h-[50px] w-full items-center justify-start gap-4 whitespace-normal rounded-[14px] px-3.5 text-left transition-colors disabled:opacity-100"
                    :class="
                        index === currentStep
                            ? 'bg-[#f0e4ff] text-[#6616d9]'
                            : index < currentStep
                              ? 'text-[#262948] hover:bg-white/70'
                              : 'text-[#383d5d] hover:bg-white/60'
                    "
                    :aria-current="index === currentStep ? 'step' : undefined"
                    @click="index <= currentStep && (currentStep = index)"
                >
                    <span
                        class="relative z-[1] grid size-[36px] shrink-0 place-items-center rounded-full border-2 text-[16px] font-bold"
                        :class="
                            index === currentStep
                                ? 'border-[#7222e8] bg-gradient-to-br from-[#8f2deb] to-[#6415db] text-white shadow-[0_2px_5px_rgba(91,28,199,.25)]'
                                : index < currentStep
                                  ? 'border-[#7328db] bg-[#7328db] text-white'
                                  : 'border-[#c9c9e0] bg-white text-[#455071]'
                        "
                    >
                        <Check v-if="index < currentStep" class="size-4" /><span v-else>{{ index + 1 }}</span> </span
                    ><span class="text-sm font-bold tracking-[-.015em]">{{ step.title }}</span>
                </Button>
            </nav>
            <div
                v-if="currentStep === 0 || currentStep === 3 || currentStep === 4"
                class="onboarding-art pointer-events-none absolute bottom-[35px] left-1/2 z-[1] w-[96%] max-w-[410px] -translate-x-1/2"
            >
                <img
                    class="onboarding-illustration relative bottom-auto left-auto w-full max-w-none translate-x-0 object-contain"
                    src="/images/dashboard-editor.png"
                    :alt="currentStep === 4 ? 'Website setup illustration' : 'Illustration of a website being designed'"
                />
                <span v-if="currentStep === 4" class="install-art-badge"><Download class="size-8" /></span>
            </div>
            <div v-else class="runtime-server-art pointer-events-none absolute bottom-[38px] left-1/2 z-[2] h-[315px] w-[300px] -translate-x-1/2">
                <div class="server-stack">
                    <div v-for="n in 3" :key="n" class="server-unit" :class="`server-unit-${n}`"><i /><i /><i /></div>
                </div>
                <span class="server-badge">B</span
                ><span class="server-code"><Settings v-if="currentStep === 2" class="size-10" /><Code2 v-else class="size-10" /></span>
            </div>
            <div class="sidebar-wave pointer-events-none absolute inset-x-0 bottom-0 h-[155px]" />
        </aside>

        <section
            class="onboarding-main flex min-h-0 min-w-0 flex-1 flex-col px-[3.1%]"
            :class="
                currentStep === 1
                    ? 'runtime-main'
                    : currentStep === 2
                      ? 'config-main'
                      : currentStep === 3
                        ? 'theme-main'
                        : currentStep >= 4
                          ? 'confirm-main'
                          : ''
            "
        >
            <div :key="currentStep" class="step-body">
                <header class="relative mb-[25px] shrink-0" :class="currentStep === 1 ? 'runtime-heading' : ''">
                    <h1 class="text-[22px] font-bold tracking-[-0.03em] text-[#11101b]">
                        {{
                            currentStep === 0
                                ? 'Set Up Your Website'
                                : displayStep.title === 'Choose Runtime'
                                  ? 'Choose Your Runtime'
                                  : displayStep.title
                        }}
                    </h1>
                    <p class="mt-0.5 text-sm text-[#55536a]">
                        {{
                            currentStep === 0
                                ? 'Tell us about your website. This information will be used to configure your site, defaults, and settings.'
                                : currentStep === 1
                                  ? 'Select the backend runtime that will power your Branble CMS website. You can change it later using the Runtime Manager.'
                                  : currentStep === 2
                                    ? 'Configure the essential services and settings for your Branble CMS website.'
                                    : currentStep === 3
                                      ? 'Select a theme to define the look and feel of your website. You can change it anytime or install more from the Marketplace.'
                                      : currentStep === 4
                                        ? 'Review your configuration below and install Branble CMS. You can go back to make changes if needed.'
                                        : 'Your setup progress is saved in this browser preview.'
                        }}
                    </p>
                    <Button
                        variant="ghost"
                        size="sm"
                        v-if="currentStep === 3"
                        class="theme-marketplace-button absolute right-0 top-[5px] inline-flex h-[52px] items-center gap-2 rounded-[12px] border border-[#ddd9eb] bg-white/70 px-5 text-[14px] font-bold text-[#5418c8] shadow-sm hover:bg-[#f9f6ff]"
                        @click="showThemeInfo('Marketplace')"
                        ><Store class="size-[20px]" />Browse Marketplace</Button
                    >
                    <div
                        v-if="currentStep === 2"
                        class="runtime-summary absolute right-0 top-[5px] flex h-[55px] items-center gap-3 rounded-[13px] border border-[#e0ddef] bg-white/75 px-4 shadow-[0_2px_4px_rgba(30,20,60,.035)]"
                    >
                        <Layers3 class="size-[24px] text-[#6420c9]" /><span class="text-[14px] font-semibold"
                            >Selected Runtime: <b class="font-extrabold">{{ runtimeName }}</b></span
                        ><Button
                            variant="ghost"
                            size="sm"
                            class="ml-1 text-[14px] font-extrabold text-[#6518d6] hover:underline"
                            @click="currentStep = 1"
                            >Change</Button
                        >
                    </div>
                </header>

                <div v-if="currentStep === 0" class="flex min-h-0 flex-1 flex-col gap-[18px]">
                    <section
                        class="rounded-[16px] border border-[#e3e1f1] bg-white/80 p-5 shadow-[0_2px_3px_rgba(28,22,61,.035)] sm:px-5"
                    >
                        <div class="mb-4 flex items-center gap-6 md:mb-5">
                            <span class="grid size-[53px] shrink-0 place-items-center rounded-[17px] bg-[#f1e7ff] text-violet-700"
                                ><PanelsTopLeft class="size-[27px]"
                            /></span>
                            <h2 class="text-[21px] font-extrabold tracking-[-.025em]">Website Information</h2>
                        </div>
                        <div class="ml-[79px] grid grid-cols-12 gap-x-6 gap-y-5">
                            <Label class="col-span-12 block lg:col-span-6"
                                ><span class="mb-[6px] block text-[14px] font-bold">Site Name <b class="text-red-600">*</b></span
                                ><Input v-model="data.siteName" class="setup-input" autocomplete="organization" required
                            /></Label>
                            <Label class="col-span-12 block lg:col-span-6"
                                ><span class="mb-[6px] block text-[14px] font-bold">Site Tagline</span
                                ><Input v-model="data.tagline" class="setup-input"
                            /></Label>
                            <Label class="col-span-12 block xl:col-span-4"
                                ><span class="mb-[6px] block text-[14px] font-bold">Site URL <b class="text-red-600">*</b></span
                                ><span
                                    class="protocol-field flex h-[44px] overflow-hidden rounded-[10px] border border-[#d6d8e9] bg-white shadow-inner"
                                    ><Select
                                        v-model="data.protocol"
                                        :options="options(['https://', 'http://'])"
                                        class="h-full w-full min-w-0 border-0 bg-transparent px-2 shadow-none"
                                        aria-label="Site protocol" /><Input
                                        v-model="data.domain"
                                        class="min-w-0 flex-1 bg-transparent px-3 text-[14px] outline-none"
                                        required /></span
                            ></Label>
                            <Label class="col-span-12 block xl:col-span-4"
                                ><span class="mb-[6px] block text-[14px] font-bold">Site Language <b class="text-red-600">*</b></span
                                ><span class="select-wrap"
                                    ><Select
                                        v-model="data.language"
                                        :options="languageOptions"
                                        class="h-full w-full min-w-0 border-0 bg-transparent px-2 shadow-none" /></span
                            ></Label>
                            <Label class="col-span-12 block xl:col-span-4"
                                ><span class="mb-[6px] block text-[14px] font-bold">Timezone <b class="text-red-600">*</b></span
                                ><span class="select-wrap"
                                    ><Select
                                        v-model="data.timezone"
                                        :options="timezoneOptions"
                                        class="h-full w-full min-w-0 border-0 bg-transparent px-2 shadow-none" /></span
                            ></Label>
                        </div>
                    </section>

                    <section class="rounded-[16px] border border-[#e3e1f1] bg-white/80 p-5 shadow-[0_2px_3px_rgba(28,22,61,.035)]">
                        <div class="mb-4 flex items-center gap-6 md:mb-5">
                            <span class="grid size-[53px] shrink-0 place-items-center rounded-[17px] bg-[#f1e7ff] text-violet-700"
                                ><UserRound class="size-[28px]"
                            /></span>
                            <div>
                                <h2 class="text-[21px] font-extrabold leading-tight tracking-[-.025em]">Administrator Account</h2>
                                <p class="mt-1.5 text-[15px] text-[#464862]">Create your admin account to manage your website.</p>
                            </div>
                        </div>
                        <div class="ml-[79px] grid grid-cols-12 gap-x-6 gap-y-5">
                            <Label class="col-span-12 block lg:col-span-6"
                                ><span class="mb-[6px] block text-[14px] font-bold">Full Name <b class="text-red-600">*</b></span
                                ><Input v-model="data.fullName" class="setup-input" autocomplete="name" required
                            /></Label>
                            <Label class="col-span-12 block lg:col-span-6"
                                ><span class="mb-[6px] block text-[14px] font-bold">Email Address <b class="text-red-600">*</b></span
                                ><span class="input-icon"
                                    ><Mail class="size-[19px] text-[#596080]" /><Input
                                        v-model="data.email"
                                        type="email"
                                        autocomplete="email"
                                        required /></span
                            ><small v-if="fieldErrors.email" class="mt-1 block text-red-600">{{ fieldErrors.email[0] }}</small></Label>
                            <Label class="col-span-12 block lg:col-span-6"
                                ><span class="mb-[6px] block text-[14px] font-bold">Username <b class="text-red-600">*</b></span
                                ><span class="input-icon"
                                    ><UserRound class="size-[19px] text-[#596080]" /><Input
                                        v-model="data.username"
                                        autocomplete="username"
                                        required /></span
                            ><small v-if="fieldErrors.username" class="mt-1 block text-red-600">{{ fieldErrors.username[0] }}</small></Label>
                            <Label class="col-span-12 block lg:col-span-6"
                                ><span class="mb-[6px] block text-[14px] font-bold">Password <b class="text-red-600">*</b></span
                                ><span class="input-icon"
                                    ><span class="text-[19px] text-[#596080]">♙</span
                                    ><Input
                                        v-model="data.password"
                                        :type="showPassword ? 'text' : 'password'"
                                        autocomplete="new-password"
                                        required /><Button
                                        variant="ghost"
                                        size="sm"
                                        type="button"
                                        class="text-[#586080]"
                                        aria-label="Show or hide password"
                                        @click="showPassword = !showPassword"
                                        ><Eye v-if="!showPassword" class="size-[18px]" /><EyeOff v-else class="size-[18px]" /></Button></span
                            ><span class="mt-2 flex gap-1" aria-label="Password strength">
                                <i v-for="level in 4" :key="level" class="h-1 flex-1 rounded-full" :class="level <= passwordScore ? 'bg-[#65a74c]' : 'bg-[#dcddea]'"></i>
                            </span>
                            <small v-if="fieldErrors.password" class="mt-1 block text-red-600">{{ fieldErrors.password[0] }}</small></Label>
                            <Label class="col-span-12 block lg:col-span-6"
                                ><span class="mb-[6px] block text-[14px] font-bold">Confirm Password <b class="text-red-600">*</b></span
                                ><span class="input-icon"
                                    ><span class="text-[19px] text-[#596080]">♙</span
                                    ><Input
                                        v-model="data.password_confirmation"
                                        :type="showPassword ? 'text' : 'password'"
                                        autocomplete="new-password"
                                        required /></span
                            ><small v-if="fieldErrors.password_confirmation" class="mt-1 block text-red-600">{{ fieldErrors.password_confirmation[0] }}</small></Label>
                        </div>
                    </section>

                    <section class="rounded-[16px] border border-[#e3e1f1] bg-white/80 p-5 shadow-[0_2px_3px_rgba(28,22,61,.035)]">
                        <div class="mb-4 flex items-center gap-6 md:mb-5">
                            <span class="grid size-[53px] shrink-0 place-items-center rounded-[17px] bg-[#f1e7ff] text-violet-700"
                                ><Settings class="size-[28px]"
                            /></span>
                            <div>
                                <h2 class="text-[21px] font-extrabold leading-tight tracking-[-.025em]">Initial Content</h2>
                                <p class="mt-1.5 text-[15px] text-[#464862]">Choose what to set up for your website.</p>
                            </div>
                        </div>
                        <div class="ml-[79px] grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <Label
                                v-for="choice in [
                                    { key: 'sample', title: 'Sample Content', description: 'Add sample pages, posts, and media.', icon: 'file' },
                                    {
                                        key: 'pages',
                                        title: 'Essential Pages',
                                        description: 'Create core pages (Home, About, Contact, etc.).',
                                        icon: 'grid',
                                    },
                                    { key: 'menus', title: 'Default Menus', description: 'Set up navigation menus automatically.', icon: 'menu' },
                                    {
                                        key: 'demo',
                                        title: 'Demo Data',
                                        description: 'Import a full starter site (with content and design).',
                                        icon: 'bag',
                                    },
                                ]"
                                :key="choice.key"
                                class="content-choice relative flex min-h-[112px] cursor-pointer gap-3 rounded-[11px] border border-[#d5d7ea] bg-white px-3.5 py-[11px] shadow-[inset_0_1px_2px_rgba(20,20,50,.025)] hover:border-violet-400"
                                :class="data.initialContent[choice.key as 'sample' | 'pages' | 'menus' | 'demo'] ? 'choice-active' : ''"
                            >
                                <Checkbox
                                    v-model:checked="data.initialContent[choice.key as 'sample' | 'pages' | 'menus' | 'demo']"
                                    class="absolute left-3 top-3"
                                />
                                <span class="mt-1 shrink-0 pt-0.5 text-violet-700"
                                    ><PanelsTopLeft v-if="choice.icon === 'file'" class="ml-[37px] size-[21px]" /><LayoutGrid
                                        v-else-if="choice.icon === 'grid'"
                                        class="ml-[37px] size-[21px]" /><span
                                        v-else-if="choice.icon === 'menu'"
                                        class="ml-[37px] text-[22px] font-bold leading-none"
                                        >☰</span
                                    ><BriefcaseBusiness v-else class="ml-[37px] size-[21px]"
                                /></span>
                                <span class="ml-[-34px] mt-[29px] block"
                                    ><b class="block whitespace-nowrap text-[14px] font-extrabold leading-5">{{ choice.title }}</b
                                    ><span class="mt-0.5 block text-[13px] leading-[18px] text-[#454763]">{{ choice.description }}</span></span
                                >
                            </Label>
                        </div>
                    </section>
                </div>

                <div v-else-if="currentStep === 1" class="runtime-step flex min-h-0 flex-1 flex-col gap-[25px]">
                    <div class="grid grid-cols-1 gap-[18px] xl:grid-cols-3">
                        <Button
                            variant="ghost"
                            size="sm"
                            v-for="runtime in runtimeOptions"
                            :key="runtime.id"
                            class="runtime-card relative flex h-auto min-h-[310px] flex-col items-center justify-start gap-0 whitespace-normal rounded-[17px] border bg-white px-6 pb-6 pt-[17px] text-left shadow-[0_2px_4px_rgba(25,20,55,.035)] transition-all hover:-translate-y-0.5 hover:shadow-md"
                            :class="selectedRuntime === runtime.id ? 'runtime-selected' : 'border-[#e1deed]'"
                            :aria-pressed="selectedRuntime === runtime.id"
                            :disabled="!runtime.available"
                            @click="runtime.available && (selectedRuntime = runtime.id)"
                        >
                            <span
                                class="absolute left-[20px] top-[18px] grid size-[28px] place-items-center rounded-full border-2"
                                :class="selectedRuntime === runtime.id ? 'border-[#7628e6]' : 'border-[#c5c6db]'"
                                ><span v-if="selectedRuntime === runtime.id" class="size-[16px] rounded-full bg-[#7424e5]"
                            /></span>
                            <span class="runtime-logo mt-1 grid h-[68px] scale-[.85] w-[118px] place-items-center" :class="`runtime-logo-${runtime.id}`"
                                ><span v-if="runtime.id === 'php'" class="php-wordmark">PHP</span
                                ><span v-else-if="runtime.id === 'rust'" class="rust-wordmark"><Settings class="absolute size-[72px]" /><b>R</b></span
                                ><span v-else class="go-wordmark">GO</span></span
                            >
                            <div class="mt-3 flex flex-wrap items-center justify-center gap-2">
                                <h2 class="runtime-title text-base font-bold leading-6 tracking-tight">{{ runtime.name }}</h2>
                                <Badge v-if="runtime.recommended" class="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800">
                                    Recommended
                                </Badge>
                                <Badge v-if="!runtime.available" class="rounded-full bg-[#ececf4] px-2 py-0.5 text-[11px] font-semibold text-[#5a5d73]">
                                    Coming Soon
                                </Badge>
                            </div>
                            <p class="mt-2 max-w-[310px] text-center text-sm font-normal leading-5 text-[#464862]">{{ runtime.description }}</p>
                            <ul class="mt-5 w-full max-w-[310px] space-y-2 text-[13px] leading-5 text-[#15172b]">
                                <li v-for="point in runtime.points" :key="point" class="flex items-center gap-3">
                                    <span class="grid size-[18px] shrink-0 place-items-center rounded-full bg-[#70b356] text-white"
                                        ><Check class="size-[13px] stroke-[3]" /></span
                                    >{{ point }}
                                </li>
                            </ul>
                        </Button>
                    </div>
                    <section
                        class="runtime-comparison h-auto shrink-0 rounded-[17px] border border-[#e4e1f0] bg-gradient-to-r from-[#f6f0ff] via-[#f6f2ff] to-[#f2eaff] px-[13px] pb-[12px] pt-[9px]"
                    >
                        <div class="mb-5 flex items-center gap-5 px-2">
                            <span class="grid size-[62px] shrink-0 place-items-center rounded-full bg-[#efe3ff] text-[#6815db]"
                                ><Scale class="size-[34px]"
                            /></span>
                            <div>
                                <h2 class="text-[21px] font-extrabold leading-tight tracking-[-.03em]">Runtime Comparison</h2>
                                <p class="mt-1.5 text-[15px] text-[#464862]">
                                    A quick overview to help you choose the right option for your project.
                                </p>
                            </div>
                        </div>
                        <div class="overflow-x-auto rounded-[15px] border border-[#e6e3f0] bg-white/80">
                            <div class="runtime-table-row runtime-table-head">
                                <b>Feature</b><b>Laravel PHP</b><b>Rust</b><b>Go</b>
                            </div>
                            <div v-for="row in runtimeRows" :key="row.label" class="runtime-table-row">
                                <b class="flex items-center gap-5"
                                    ><component :is="row.icon" class="size-[22px] shrink-0 text-[#5724be]" />{{ row.label }}</b
                                ><span v-for="(rating, index) in row.ratings" :key="index" class="star-rating" :aria-label="`${rating} out of 5`"
                                    ><span v-for="star in 5" :key="star" :class="star <= rating ? 'text-[#ee9300]' : 'text-[#aeb0c5]'">{{
                                        star <= rating ? '★' : '☆'
                                    }}</span></span
                                >
                            </div>
                            <div class="runtime-table-row runtime-best-row">
                                <b class="flex items-center gap-5"><Target class="size-[22px] shrink-0 text-[#5724be]" />Best For</b
                                ><span><i class="runtime-pill pill-php">General Websites</i></span
                                ><span><i class="runtime-pill pill-rust">High-Performance Apps</i></span
                                ><span><i class="runtime-pill pill-go">Scalable &amp; Real-time Apps</i></span>
                            </div>
                        </div>
                    </section>
                </div>
                <div v-else-if="currentStep === 2" class="config-step flex min-h-0 flex-1 flex-col gap-[14px]">
                    <div class="config-top-grid grid min-h-0 flex-1 grid-cols-1 gap-[14px] xl:grid-cols-2">
                        <section
                            class="config-panel database-panel rounded-[16px] border border-[#e4e1ef] bg-white/80 p-[18px] shadow-[0_2px_4px_rgba(30,22,55,.035)]"
                        >
                            <div class="config-panel-heading">
                                <span class="config-icon"><Database class="size-[27px]" /></span>
                                <div>
                                    <h2>Database</h2>
                                    <p>Set up your website database connection.</p>
                                </div>
                            </div>
                            <Label class="config-field mt-5"
                                ><span>Database Driver <b>*</b></span
                                ><span class="config-select"
                                    ><Select
                                        v-model="config.databaseDriver"
                                        :options="options(['MySQL', 'PostgreSQL', 'SQLite'])"
                                        class="h-full w-full min-w-0 border-0 bg-transparent px-2 shadow-none" /></span
                            ></Label>
                            <div class="mt-4 grid grid-cols-2 gap-[22px]">
                                <Label class="config-field"
                                    ><span>Host <b>*</b></span
                                    ><Input v-model="config.databaseHost" class="config-input" /></Label
                                ><Label class="config-field"
                                    ><span>Port <b>*</b></span
                                    ><Input v-model="config.databasePort" class="config-input"
                                /></Label>
                            </div>
                            <div class="mt-4 grid grid-cols-3 gap-[18px]">
                                <Label class="config-field"
                                    ><span>Database Name <b>*</b></span
                                    ><Input v-model="config.databaseName" class="config-input" /></Label
                                ><Label class="config-field"
                                    ><span>Username <b>*</b></span
                                    ><Input v-model="config.databaseUser" class="config-input" /></Label
                                ><Label class="config-field"
                                    ><span>Password</span
                                    ><span class="config-secret"
                                        ><Input v-model="config.databasePassword" :type="showPassword ? 'text' : 'password'" /><Button
                                            variant="ghost"
                                            size="sm"
                                            type="button"
                                            :aria-label="showPassword ? 'Hide password' : 'Show password'"
                                            @click="showPassword = !showPassword"
                                            ><Eye v-if="!showPassword" /><EyeOff v-else /></Button></span
                                ></Label>
                            </div>
                            <div class="config-status mt-[16px]">
                                <span
                                    ><CircleCheck class="size-[18px]" />{{
                                        connectionState.database === 'success'
                                            ? 'Connection successful!'
                                            : connectionState.database === 'testing'
                                              ? 'Testing connection…'
                                              : connectionState.database === 'untested'
                                                ? 'Not tested'
                                                : 'Connection failed.'
                                    }}</span
                                ><Button variant="ghost" size="sm" :disabled="connectionState.database === 'testing'" @click="testConnection('database')"
                                    ><RefreshCw class="size-[15px]" />Test Connection</Button
                                >
                            </div>
                        </section>

                        <section
                            class="config-panel redis-panel rounded-[16px] border border-[#e4e1ef] bg-white/80 p-[18px] shadow-[0_2px_4px_rgba(30,22,55,.035)]"
                        >
                            <div class="config-panel-heading">
                                <span class="config-icon"><Layers3 class="size-[27px]" /></span>
                                <div>
                                    <h2>Cache &amp; Queue (Redis)</h2>
                                    <p>Used for caching, queues, sessions, and background jobs.</p>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    class="config-toggle ml-auto justify-start"
                                    :class="redisEnabled ? 'is-on' : ''"
                                    role="switch"
                                    :aria-checked="redisEnabled"
                                    aria-label="Enable Redis"
                                    @click="redisEnabled = !redisEnabled"
                                    ><span
                                /></Button>
                            </div>
                            <div class="mt-5 grid grid-cols-2 gap-[22px]" :class="!redisEnabled ? 'opacity-45' : ''">
                                <Label class="config-field"
                                    ><span>Host <b>*</b></span
                                    ><Input v-model="config.redisHost" class="config-input" :disabled="!redisEnabled" /></Label
                                ><Label class="config-field"
                                    ><span>Port <b>*</b></span
                                    ><Input v-model="config.redisPort" class="config-input" :disabled="!redisEnabled"
                                /></Label>
                            </div>
                            <Label class="config-field mt-[16px]" :class="!redisEnabled ? 'opacity-45' : ''"
                                ><span>Password</span
                                ><span class="config-secret"
                                    ><Input
                                        v-model="config.redisPassword"
                                        :type="showPassword ? 'text' : 'password'"
                                        :disabled="!redisEnabled" /><Button
                                        variant="ghost"
                                        size="sm"
                                        type="button"
                                        aria-label="Show or hide password"
                                        @click="showPassword = !showPassword"
                                        ><Eye v-if="!showPassword" /><EyeOff v-else /></Button></span
                            ></Label>
                            <div class="config-status mt-[29px]" :class="!redisEnabled ? 'opacity-45' : ''">
                                <span><CircleCheck class="size-[18px]" />{{
                                    !redisEnabled
                                        ? 'Redis is disabled.'
                                        : connectionState.redis === 'success'
                                          ? 'Connected to Redis!'
                                          : connectionState.redis === 'testing'
                                            ? 'Testing connection…'
                                            : connectionState.redis === 'untested'
                                              ? 'Not tested'
                                              : 'Redis connection failed.'
                                }}</span
                                ><Button variant="ghost" size="sm" :disabled="!redisEnabled || connectionState.redis === 'testing'" @click="testConnection('redis')"
                                    ><RefreshCw class="size-[15px]" />Test Connection</Button
                                >
                            </div>
                        </section>

                        <section
                            class="config-panel storage-panel rounded-[16px] border border-[#e4e1ef] bg-white/80 p-[18px] shadow-[0_2px_4px_rgba(30,22,55,.035)]"
                        >
                            <div class="config-panel-heading">
                                <span class="config-icon"><Folder class="size-[28px]" /></span>
                                <div>
                                    <h2>File Storage</h2>
                                    <p>Choose how your website files (media, uploads, etc.) are stored.</p>
                                </div>
                            </div>
                            <Label class="config-field mt-5"
                                ><span>Storage Driver <b>*</b></span
                                ><span class="config-select"
                                    ><HardDrive class="size-[18px] shrink-0 text-[#626985]" /><Select
                                        v-model="config.storageDriver"
                                        :options="options(['Local (Server Storage)', 'Amazon S3', 'Cloud Storage'])"
                                        class="h-full w-full min-w-0 border-0 bg-transparent px-2 shadow-none" /></span
                            ></Label>
                            <div class="config-info mt-[29px]">
                                <Info class="size-[18px] shrink-0" /><span>{{
                                    config.storageDriver === 'Local (Server Storage)'
                                        ? 'Files will be stored on your server in the /storage directory.'
                                        : 'Files will be stored with the selected cloud provider.'
                                }}</span>
                            </div>
                        </section>

                        <section
                            class="config-panel email-panel rounded-[16px] border border-[#e4e1ef] bg-white/80 p-[18px] shadow-[0_2px_4px_rgba(30,22,55,.035)]"
                        >
                            <div class="config-panel-heading">
                                <span class="config-icon"><Mail class="size-[28px]" /></span>
                                <div>
                                    <h2>Email (Mail)</h2>
                                    <p>Configure how your website sends emails (notifications, user login, etc.).</p>
                                </div>
                            </div>
                            <Label class="config-field mt-5"
                                ><span>Mail Driver <b>*</b></span
                                ><span class="config-select"
                                    ><Select
                                        v-model="config.mailDriver"
                                        :options="options(['SMTP', 'Log', 'Sendmail'])"
                                        class="h-full w-full min-w-0 border-0 bg-transparent px-2 shadow-none" /></span
                            ></Label>
                            <div class="mt-4 grid grid-cols-[1.35fr_.72fr_.95fr] gap-[18px]">
                                <Label class="config-field"
                                    ><span>Host <b>*</b></span
                                    ><Input v-model="config.mailHost" class="config-input" /></Label
                                ><Label class="config-field"
                                    ><span>Port <b>*</b></span
                                    ><Input v-model="config.mailPort" class="config-input" /></Label
                                ><Label class="config-field"
                                    ><span>Encryption</span
                                    ><span class="config-select"
                                        ><Select
                                            v-model="config.mailEncryption"
                                            :options="options(['TLS', 'SSL', 'None'])"
                                            class="h-full w-full min-w-0 border-0 bg-transparent px-2 shadow-none" /></span
                                ></Label>
                            </div>
                            <div class="mt-4 grid grid-cols-[1.3fr_1fr] gap-[18px]">
                                <Label class="config-field"
                                    ><span>Username <b>*</b></span
                                    ><Input v-model="config.mailUser" class="config-input" /></Label
                                ><Label class="config-field"
                                    ><span>Password <b>*</b></span
                                    ><span class="config-secret"
                                        ><Input v-model="config.mailPassword" :type="showPassword ? 'text' : 'password'" /><Button
                                            variant="ghost"
                                            size="sm"
                                            type="button"
                                            aria-label="Show or hide password"
                                            @click="showPassword = !showPassword"
                                            ><Eye v-if="!showPassword" /><EyeOff v-else /></Button></span
                                ></Label>
                            </div>
                            <div class="config-status mt-[16px]">
                                <span><CircleCheck class="size-[18px]" />{{
                                    connectionState.mail === 'success'
                                        ? 'Mail connection successful!'
                                        : connectionState.mail === 'testing'
                                          ? 'Testing mail connection…'
                                          : connectionState.mail === 'untested'
                                            ? 'Not tested'
                                            : 'Mail connection failed.'
                                }}</span>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    :disabled="connectionState.mail === 'testing'"
                                    @click="testMail"
                                ><RefreshCw class="size-[15px]" />Test Mail</Button>
                            </div>
                        </section>
                    </div>

                    <section
                        class="config-advanced overflow-hidden rounded-[16px] border border-[#e4e1ef] bg-white/80 shadow-[0_2px_4px_rgba(30,22,55,.035)]"
                    >
                        <Button
                            variant="ghost"
                            size="sm"
                            class="flex min-h-[78px] w-full items-center justify-start gap-5 whitespace-normal px-6 text-left"
                            :aria-expanded="advancedOpen"
                            @click="advancedOpen = !advancedOpen"
                            ><span class="grid size-[42px] place-items-center text-[#6920d3]"><Settings class="size-[31px]" /></span
                            ><span
                                ><b class="block text-[19px] font-extrabold">Advanced Options</b
                                ><small class="mt-0.5 block text-[14px] text-[#484a66]">App URL, environment, debug mode, and more.</small></span
                            ><ChevronDown class="ml-auto size-5 transition-transform" :class="advancedOpen ? 'rotate-180' : ''"
                        /></Button>
                        <div v-if="advancedOpen" class="grid grid-cols-1 gap-4 border-t border-[#ece9f3] bg-[#fcfbff] px-6 py-4 md:grid-cols-3">
                            <Label class="config-field"><span>Application URL</span><Input v-model="config.appUrl" class="config-input" /></Label
                            ><Label class="config-field"
                                ><span>Environment</span
                                ><span class="config-select"
                                    ><Select
                                        v-model="config.environment"
                                        :options="options(['Production', 'Staging', 'Local'])"
                                        class="h-full w-full min-w-0 border-0 bg-transparent px-2 shadow-none" /></span></Label
                            ><Label class="flex items-center gap-3 self-end pb-2 text-[14px] font-semibold"
                                ><Checkbox v-model:checked="config.debugMode" />Enable debug mode</Label
                            >
                        </div>
                    </section>
                </div>
                <div v-else-if="currentStep === 3" class="theme-step flex min-h-0 flex-1 flex-col gap-[28px]">
                    <div class="theme-toolbar flex min-h-[52px] items-center justify-between gap-5">
                        <div
                            class="theme-tabs flex h-[52px] items-center rounded-[12px] border border-[#dcd9eb] bg-white/75 p-[2px] shadow-[0_2px_5px_rgba(25,20,50,.04)]"
                        >
                            <Button
                                variant="ghost"
                                size="sm"
                                class="theme-tab"
                                :class="themeMode === 'themes' ? 'theme-tab-active' : ''"
                                @click="switchThemeMode('themes')"
                                ><LayoutGrid class="size-[20px]" />Branble Themes</Button
                            >
                            <Button
                                variant="ghost"
                                size="sm"
                                class="theme-tab"
                                :class="themeMode === 'starters' ? 'theme-tab-active' : ''"
                                @click="switchThemeMode('starters')"
                                ><Layers3 class="size-[21px]" />Starter Websites</Button
                            >
                            <Button
                                variant="ghost"
                                size="sm"
                                class="theme-tab"
                                :class="themeMode === 'blank' ? 'theme-tab-active' : ''"
                                @click="switchThemeMode('blank')"
                                ><FilePlus2 class="size-[20px]" />Blank Site</Button
                            >
                        </div>
                        <div class="theme-filters flex min-w-0 items-center gap-5">
                            <Label class="theme-category"
                                ><Select
                                    v-model="themeCategory"
                                    :options="options(['All Categories', 'Business', 'eCommerce', 'Blog &amp; Magazine', 'Portfolio', 'Agency'])"
                                    class="h-full w-full min-w-0 border-0 bg-transparent px-2 shadow-none"
                                    aria-label="Theme category"
                            /></Label>
                            <Label class="theme-search"
                                ><Search class="size-[21px] shrink-0" /><Input
                                    v-model="themeSearch"
                                    placeholder="Search themes..."
                                    aria-label="Search themes"
                            /></Label>
                        </div>
                    </div>
                    <div class="theme-grid grid min-h-0 flex-1 grid-cols-1 gap-[18px] md:grid-cols-2 xl:grid-cols-3">
                        <article
                            v-for="card in visibleThemeCards"
                            :key="card.id"
                            class="theme-card"
                            :class="selectedTheme === card.id ? 'theme-card-selected' : ''"
                            role="button"
                            tabindex="0"
                            :aria-pressed="selectedTheme === card.id"
                            @click="selectedTheme = card.id"
                            @keydown.enter="selectedTheme = card.id"
                            @keydown.space.prevent="selectedTheme = card.id"
                        >
                            <div class="theme-preview" :class="`preview-${card.preview}`">
                                <div class="preview-nav">
                                    <b>Branble</b><span>{{ card.nav }}</span>
                                </div>
                                <div class="preview-body">
                                    <div class="preview-copy">
                                        <h3>{{ card.headline }}</h3>
                                        <p>{{ card.sub }}</p>
                                        <Button variant="ghost" size="sm">{{ card.action }}</Button
                                        ><Button variant="ghost" size="sm" class="preview-secondary">Learn More</Button>
                                    </div>
                                    <div v-if="card.preview === 'store'" class="preview-product"><Headphones class="size-[93px]" /></div>
                                    <div v-else-if="card.preview === 'blog'" class="preview-blog-image">
                                        <div />
                                        <span /><span />
                                    </div>
                                </div>
                                <span v-if="selectedTheme === card.id" class="theme-selected-check"><Check class="size-4 stroke-[3]" /></span>
                            </div>
                            <div class="theme-card-info">
                                <div class="theme-title-line">
                                    <h2>{{ card.name }}</h2>
                                    <span v-if="card.popular" class="theme-popular">Popular</span
                                    ><Button
                                        variant="ghost"
                                        size="sm"
                                        class="theme-info-button"
                                        aria-label="Theme information"
                                        @click.stop="showThemeInfo(card.name)"
                                        ><Info class="size-[20px]"
                                    /></Button>
                                </div>
                                <p>{{ card.description }}</p>
                            </div>
                        </article>
                        <div v-if="!visibleThemeCards.length" class="theme-empty">No themes match your search.</div>
                    </div>
                </div>
                <div v-else-if="currentStep === 4" class="confirm-step grid min-h-0 flex-1 grid-cols-[1.16fr_.84fr] gap-[14px]">
                    <div class="confirm-left flex min-h-0 flex-col gap-[14px]">
                        <section class="confirm-panel site-summary">
                            <div class="confirm-heading">
                                <span class="confirm-icon"><Monitor /></span>
                                <h2>Website Information</h2>
                                <Button variant="ghost" size="sm" @click="editSection(0)"><Pencil />Edit</Button>
                            </div>
                            <dl>
                                <div>
                                    <dt>Site Name</dt>
                                    <dd>{{ data.siteName }}</dd>
                                </div>
                                <div>
                                    <dt>Tagline</dt>
                                    <dd>{{ data.tagline }}</dd>
                                </div>
                                <div>
                                    <dt>Site URL</dt>
                                    <dd>{{ siteUrl }}</dd>
                                </div>
                                <div>
                                    <dt>Language</dt>
                                    <dd>
                                        <span class="us-flag" aria-hidden="true"><i /></span>{{ data.language }}
                                    </dd>
                                </div>
                                <div>
                                    <dt>Timezone</dt>
                                    <dd>{{ data.timezone }}</dd>
                                </div>
                            </dl>
                        </section>
                        <section class="confirm-panel admin-summary">
                            <div class="confirm-heading">
                                <span class="confirm-icon"><UserRound /></span>
                                <h2>Administrator Account</h2>
                                <Button variant="ghost" size="sm" @click="editSection(0)"><Pencil />Edit</Button>
                            </div>
                            <dl>
                                <div>
                                    <dt>Full Name</dt>
                                    <dd>{{ data.fullName }}</dd>
                                </div>
                                <div>
                                    <dt>Username</dt>
                                    <dd>{{ data.username }}</dd>
                                </div>
                                <div>
                                    <dt>Email</dt>
                                    <dd>{{ data.email }}</dd>
                                </div>
                            </dl>
                        </section>
                        <div class="confirm-pair">
                            <section class="confirm-panel mini-summary">
                                <div class="confirm-heading">
                                    <span class="confirm-icon"><Layers3 /></span>
                                    <h2>Runtime</h2>
                                    <Button variant="ghost" size="sm" @click="editSection(1)"><Pencil />Edit</Button>
                                </div>
                                <div class="runtime-summary-content">
                                    <span class="php-wordmark">PHP</span>
                                    <div>
                                        <b>{{ runtimeName }}</b
                                        ><small>v11 (Recommended)</small>
                                    </div>
                                </div>
                            </section>
                            <section class="confirm-panel mini-summary">
                                <div class="confirm-heading">
                                    <span class="confirm-icon"><span class="theme-mini-icon">◉</span></span>
                                    <h2>Theme</h2>
                                    <Button variant="ghost" size="sm" @click="editSection(3)"><Pencil />Edit</Button>
                                </div>
                                <div class="theme-summary-content">
                                    <div
                                        class="confirm-theme-preview"
                                        :class="`preview-${themeCards.find((card) => card.id === selectedTheme)?.preview ?? 'business'}`"
                                    >
                                        <b>Branble</b
                                        ><strong>{{
                                            themeCards.find((card) => card.id === selectedTheme)?.headline ?? 'Grow Your Business Online'
                                        }}</strong>
                                    </div>
                                    <div>
                                        <b>{{ themeCards.find((card) => card.id === selectedTheme)?.name ?? 'Branble Business' }}</b
                                        ><small>v1.0.0</small>
                                    </div>
                                </div>
                            </section>
                        </div>
                        <section class="confirm-panel site-config-summary">
                            <div class="confirm-heading">
                                <span class="confirm-icon"><Settings /></span>
                                <h2>Site Configuration</h2>
                                <Button variant="ghost" size="sm" @click="editSection(2)"><Pencil />Edit</Button>
                            </div>
                            <div class="service-summary">
                                <div>
                                    <span class="confirm-icon"><Database /></span>
                                    <p>
                                        <b>Database</b><small>{{ config.databaseDriver }}</small>
                                    </p>
                                </div>
                                <div>
                                    <span class="confirm-icon"><Layers3 /></span>
                                    <p>
                                        <b>Cache &amp; Queue</b
                                        ><small :class="redisEnabled ? 'text-green-700' : ''"
                                            >Redis ({{ redisEnabled ? 'Enabled' : 'Disabled' }})</small
                                        >
                                    </p>
                                </div>
                                <div>
                                    <span class="confirm-icon"><Folder /></span>
                                    <p><b>Storage</b><small>Local</small></p>
                                </div>
                                <div>
                                    <span class="confirm-icon"><Mail /></span>
                                    <p>
                                        <b>Email</b><small>{{ config.mailDriver }}</small>
                                    </p>
                                </div>
                            </div>
                        </section>
                    </div>
                    <div class="confirm-right flex min-h-0 flex-col gap-[14px]">
                        <section class="confirm-panel preview-summary">
                            <div
                                class="confirm-theme-preview large"
                                :class="`preview-${themeCards.find((card) => card.id === selectedTheme)?.preview ?? 'business'}`"
                            >
                                <div class="preview-nav"><b>Branble</b><span>Home Services About Contact</span></div>
                                <div class="preview-body">
                                    <div class="preview-copy">
                                        <h3>{{ themeCards.find((card) => card.id === selectedTheme)?.headline ?? 'Grow Your Business Online' }}</h3>
                                        <p>
                                            {{
                                                themeCards.find((card) => card.id === selectedTheme)?.sub ??
                                                'A modern, professional website for businesses and service providers.'
                                            }}
                                        </p>
                                        <Button variant="ghost" size="sm">Get Started</Button
                                        ><Button variant="ghost" size="sm" class="preview-secondary">Learn More</Button>
                                    </div>
                                    <div class="confirm-building" />
                                </div>
                            </div>
                        </section>
                        <section class="confirm-panel requirements-panel">
                            <div class="confirm-heading">
                                <span class="confirm-icon"><ShieldCheck /></span>
                                <h2>System Requirements</h2>
                            </div>
                            <ul>
                                <li v-for="item in systemRequirements" :key="item.label">
                                    <CircleCheck v-if="item.passed" /><Info v-else /><span>{{ item.label }}</span
                                    ><b :class="item.passed ? '' : 'text-red-700'">{{ item.value }}</b>
                                </li>
                            </ul>
                        </section>
                        <div class="confirm-success">
                            <CircleCheck v-if="requirementsPassed" />
                            <Info v-else />
                            <div>
                                <b>{{ requirementsPassed ? "All set! You're ready to install." : 'Resolve the requirements below.' }}</b>
                                <p>{{ requirementsPassed ? 'Your configuration meets all the requirements.' : 'Complete database, runtime, and server checks before installing.' }}</p>
                            </div>
                        </div>
                    </div>
                </div>
                <div
                    v-else-if="currentStep === 5"
                    class="flex min-h-0 flex-1 items-center justify-center rounded-2xl border border-[#e3e1f1] bg-white/75 p-10 text-center shadow-sm"
                >
                    <div class="w-full max-w-[620px]">
                        <span class="mx-auto grid size-16 place-items-center rounded-2xl bg-[#f1e7ff] text-violet-700">
                            <RefreshCw v-if="installationStatus === 'installing'" class="size-8 animate-spin" />
                            <CircleCheck v-else-if="installationStatus === 'installed'" class="size-8" />
                            <Info v-else class="size-8" />
                        </span>
                        <p class="mt-5 text-sm font-bold text-violet-700">Installing Branble CMS</p>
                        <h2 class="mt-2 text-3xl font-extrabold">{{ installationPercent }}%</h2>
                        <div class="mt-5 h-3 overflow-hidden rounded-full bg-[#e8e5f1]">
                            <div class="h-full rounded-full bg-gradient-to-r from-[#8737ed] to-[#5f14d8] transition-all" :style="{ width: installationPercent + '%' }" />
                        </div>
                        <ul class="mt-7 space-y-3 text-left">
                            <li v-for="step in installationSteps" :key="step.id" class="flex items-center gap-3 text-sm">
                                <CircleCheck v-if="step.status === 'completed'" class="size-5 text-[#65a74c]" />
                                <RefreshCw v-else-if="step.status === 'running'" class="size-5 animate-spin text-violet-700" />
                                <span v-else class="size-5 rounded-full border-2 border-[#c9c9dc]" />
                                <span :class="step.status === 'completed' ? 'font-bold text-[#27213e]' : 'text-[#686981]'">{{ step.label }}</span>
                            </li>
                        </ul>
                        <div v-if="installationStatus === 'failed'" class="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-left">
                            <b class="block text-red-800">Installation needs attention</b>
                            <p class="mt-1 text-sm text-red-700">{{ installationError }}</p>
                            <Button class="mt-4" variant="ghost" size="sm" @click="startInstallPreview(true)">
                                <RefreshCw class="size-4" />Retry Installation
                            </Button>
                        </div>
                    </div>
                </div>
                <div
                    v-else-if="currentStep === 6"
                    class="flex min-h-0 flex-1 items-center justify-center rounded-2xl border border-[#e3e1f1] bg-white/75 p-10 text-center shadow-sm"
                >
                    <div class="max-w-[540px]">
                        <span class="mx-auto grid size-20 place-items-center rounded-full bg-[#e8f7e6] text-[#5c9e46]">
                            <CircleCheck class="size-12" />
                        </span>
                        <p class="mt-6 text-sm font-bold text-violet-700">Installation Complete</p>
                        <h2 class="mt-2 text-3xl font-extrabold">Welcome to Branble CMS</h2>
                        <p class="mt-3 text-sm leading-6 text-[#555670]">
                            Your website has been successfully installed.
                        </p>
                        <div class="mt-8 flex justify-center gap-3">
                            <a href="/console/dashboard" class="inline-flex h-10 items-center rounded-md bg-[#6818d9] px-5 text-sm font-bold text-white hover:bg-[#5912b8]">Go to Dashboard</a>
                            <a href="/" class="inline-flex h-10 items-center rounded-md border border-[#d8d4e5] px-5 text-sm font-bold text-[#6818d9] hover:bg-[#f9f6ff]">Visit Website</a>
                        </div>
                    </div>
                </div>
            </div>
            <footer>
                <Button v-if="currentStep > 0 && currentStep < 5" variant="ghost" @click="back"><ArrowLeft />Back</Button>
                <Button
                    v-if="currentStep < 4"
                    class="ml-auto text-violet-700"
                    variant="ghost"
                    @click="
                        currentStep === 1
                            ? useDefaultRuntime()
                            : currentStep === 2
                              ? skipAdvanced()
                              : currentStep === 3
                                ? chooseDefaultTheme()
                                : skip()
                    "
                >
                    <span class="lg:hidden">Skip</span
                    ><span class="hidden lg:inline">{{
                        currentStep === 1
                            ? 'Use default (PHP)'
                            : currentStep === 2
                              ? 'Skip advanced setup'
                              : currentStep === 3
                                ? 'Use default theme'
                                : 'Skip setup'
                    }}</span></Button
                >
                <Button v-if="currentStep < 4" @click="next"
                    >Next<span class="hidden lg:inline">{{ steps[currentStep + 1].title }}</span
                    ><ArrowRight
                /></Button>
                <Button v-else-if="currentStep === 4" class="ml-auto" :disabled="!requirementsPassed" @click="startInstallPreview"><Download />Install Branble CMS</Button>
            </footer>
            <p
                v-if="notice"
                class="fixed bottom-24 left-3 right-3 z-50 ml-auto max-w-sm rounded-xl border border-violet-200 bg-white px-4 py-3 text-sm font-medium text-[#27213e] shadow-lg"
                role="status"
            >
                {{ notice }}<Button variant="ghost" size="sm" class="ml-2 text-violet-700" @click="notice = ''">×</Button>
            </p>
        </section>
    </main>
</template>

<style scoped>
.onboarding {
    font-family: Manrope, Inter, ui-sans-serif, system-ui, sans-serif;
    background:
        radial-gradient(ellipse at 98% 0%, rgba(202, 171, 255, 0.28), transparent 32%), linear-gradient(120deg, #fbfaff 0%, #fff 64%, #fbf8ff 100%);
}
.onboarding-sidebar {
    background: radial-gradient(ellipse at 10% 10%, #f6f0ff 0%, #f9f7ff 45%, #f4f0fc 100%);
}
.sidebar-wave {
    background:
        radial-gradient(ellipse at 18% 120%, #b995ff 0 28%, transparent 29%), radial-gradient(ellipse at 52% 123%, #e6d6ff 0 43%, transparent 44%),
        linear-gradient(0deg, rgba(233, 221, 255, 0.8), rgba(241, 234, 255, 0));
}
.onboarding-illustration {
    bottom: 50px;
    filter: drop-shadow(0 13px 10px rgba(111, 70, 191, 0.14));
}
.setup-input,
.select-wrap,
.input-icon {
    display: flex;
    width: 100%;
    height: 44px;
    align-items: center;
    border: 1px solid #d6d8e9;
    border-radius: 10px;
    background: #fff;
    box-shadow: inset 0 1px 2px rgba(17, 17, 39, 0.025);
    font-size: 14px;
    color: #15162d;
}
.setup-input {
    padding: 0 13px;
    outline: none;
}
.setup-input:focus,
.select-wrap:focus-within,
.input-icon:focus-within {
    border-color: #9659eb;
    box-shadow: 0 0 0 3px rgba(137, 71, 228, 0.1);
}
.select-wrap {
    padding: 0 12px;
}
.select-wrap select {
    min-width: 0;
    flex: 1;
    appearance: none;
    border: 0;
    background: transparent;
    outline: none;
    font: inherit;
}
.input-icon {
    gap: 12px;
    padding: 0 13px;
}
.input-icon input {
    min-width: 0;
    flex: 1;
    border: 0;
    background: transparent;
    outline: none;
    font: inherit;
}
.content-choice.choice-active {
    background: linear-gradient(110deg, #fcfaff, #fff);
}
.content-choice input:focus-visible + span {
    outline: 2px solid #8b3feb;
}
.runtime-card.runtime-selected {
    border: 2px solid #7b2be7;
    background: linear-gradient(145deg, #faf6ff, #fff 65%, #f8f2ff);
    box-shadow: 0 3px 9px rgba(100, 35, 205, 0.09);
}
.runtime-sidebar {
    width: 23%;
    max-width: 385px;
    padding-left: 4.65vw;
    padding-right: 4.65vw;
}
.runtime-main {
    padding-left: 2.7%;
    padding-right: 2.7%;
}
.runtime-heading {
    margin-bottom: 30px;
}
.runtime-footer-button {
    height: 60px;
}
.config-sidebar {
    width: 21.2%;
    max-width: 354px;
    padding: 22px 3.5vw 0;
}
.config-sidebar nav {
    width: calc(100% + 26px);
    margin-left: -13px;
}
.config-main {
    padding: 12px 1.5% 22px 2.25%;
}
.config-main header {
    margin-bottom: 21px;
}
.config-footer-button {
    height: 54px;
}
.runtime-summary {
    min-width: 372px;
}
.theme-sidebar {
    width: 21.2%;
    max-width: 354px;
    padding: 22px 3.5vw 0;
}
.theme-sidebar nav {
    width: calc(100% + 26px);
    margin-left: -13px;
}
.theme-main {
    padding: 12px 1.3% 22px 1.45%;
}
.theme-main header {
    margin-bottom: 30px;
}
.theme-main header > h1,
.theme-main header > p {
    max-width: calc(100% - 255px);
}
.theme-step {
    gap: 28px;
}
.theme-toolbar {
    flex: none;
}
.theme-tabs {
    max-width: 620px;
}
.theme-tab {
    display: flex;
    height: 46px;
    min-width: 0;
    align-items: center;
    justify-content: center;
    gap: 11px;
    border-radius: 10px;
    padding: 0 18px;
    color: #14152d;
    font-size: 14px;
    font-weight: 750;
    white-space: nowrap;
}
.theme-tab-active {
    background: linear-gradient(100deg, #8e20f2, #5d16d9);
    color: #fff;
    box-shadow: 0 2px 4px #6627cb33;
}
.theme-filters {
    margin-left: auto;
}
.theme-category,
.theme-search {
    display: flex;
    height: 48px;
    align-items: center;
    border: 1px solid #d7d8e8;
    border-radius: 11px;
    background: #fff;
    padding: 0 14px;
    color: #24243c;
    box-shadow: 0 1px 2px rgba(20, 20, 50, 0.035);
}
.theme-category {
    width: 188px;
    gap: 10px;
}
.theme-category select {
    min-width: 0;
    flex: 1;
    appearance: none;
    border: 0;
    background: transparent;
    font: inherit;
    font-size: 14px;
    outline: 0;
}
.theme-search {
    width: 340px;
    gap: 12px;
}
.theme-search input {
    width: 100%;
    min-width: 0;
    border: 0;
    background: transparent;
    font: inherit;
    font-size: 14px;
    outline: 0;
}
.theme-grid {
    align-content: start;
    grid-auto-rows: minmax(288px, auto);
}
.theme-card {
    min-width: 0;
    overflow: hidden;
    border: 1px solid #e1deed;
    border-radius: 15px;
    background: rgba(255, 255, 255, 0.9);
    padding: 14px;
    box-shadow: 0 3px 8px rgba(30, 24, 60, 0.06);
    cursor: pointer;
    transition:
        border-color 0.15s,
        box-shadow 0.15s;
}
.theme-card:hover {
    border-color: #a57be5;
    box-shadow: 0 5px 14px rgba(54, 30, 101, 0.1);
}
.theme-card-selected {
    border: 2px solid #8026e3;
    padding: 13px;
    box-shadow: 0 4px 11px rgba(91, 29, 183, 0.09);
}
.theme-preview {
    position: relative;
    height: 199px;
    overflow: hidden;
    border-radius: 10px;
    background: #f1f1f8;
}
.theme-card:nth-child(n + 4) .theme-preview {
    height: 178px;
}
.preview-nav {
    position: relative;
    z-index: 2;
    display: flex;
    height: 34px;
    align-items: center;
    justify-content: space-between;
    background: rgba(255, 255, 255, 0.94);
    padding: 0 20px;
    color: #101127;
}
.preview-nav b {
    font-size: 13px;
    font-weight: 900;
    letter-spacing: -0.04em;
}
.preview-nav span {
    font-size: 7px;
    font-weight: 700;
    white-space: pre;
}
.preview-body {
    position: relative;
    display: flex;
    height: calc(100% - 34px);
    align-items: center;
    overflow: hidden;
    padding: 15px 24px;
}
.preview-copy {
    position: relative;
    z-index: 2;
    width: 61%;
}
.preview-copy h3 {
    max-width: 240px;
    font-size: 20px;
    font-weight: 900;
    line-height: 1.04;
    letter-spacing: -0.04em;
}
.preview-copy p {
    max-width: 230px;
    margin-top: 8px;
    font-size: 10px;
    line-height: 1.35;
}
.preview-copy > button {
    margin-top: 13px;
    border: 0;
    border-radius: 6px;
    background: #6f1ce1;
    padding: 6px 12px;
    color: white;
    font-size: 8px;
    font-weight: 800;
}
.preview-copy > .preview-secondary {
    margin-left: 7px;
    border: 1px solid #bbb8ca;
    background: rgba(255, 255, 255, 0.8);
    color: #28263b;
}
.preview-business {
    background: linear-gradient(110deg, #f8e5f0, #d5d9fa 56%, #8eb9ea);
}
.preview-business .preview-body:after,
.preview-corporate .preview-body:after {
    position: absolute;
    right: -3%;
    bottom: 0;
    width: 44%;
    height: 88%;
    border-left: 2px solid #122442;
    background:
        repeating-linear-gradient(90deg, transparent 0 11%, #162844 11.5% 12.5%),
        repeating-linear-gradient(0deg, transparent 0 13%, #152641 13.5% 15%), linear-gradient(110deg, #78afe4, #123860);
    clip-path: polygon(37% 0, 100% 17%, 100% 100%, 0 100%, 0 42%);
    content: '';
}
.preview-agency {
    background: radial-gradient(ellipse at 95% 5%, #7a20e5, transparent 40%), linear-gradient(130deg, #0f1023, #151533);
}
.preview-agency:after {
    position: absolute;
    right: -5%;
    bottom: -28%;
    width: 66%;
    height: 110%;
    border-radius: 55% 0 0 0;
    background: linear-gradient(150deg, #5817cf, #8a1cf2 35%, #181231 70%);
    clip-path: polygon(25% 0, 100% 0, 100% 100%, 0 100%);
    content: '';
}
.preview-agency .preview-nav,
.preview-portfolio .preview-nav {
    background: #121225;
    color: #fff;
}
.preview-agency .preview-body,
.preview-portfolio .preview-body {
    color: #fff;
}
.preview-agency .preview-copy > .preview-secondary,
.preview-portfolio .preview-copy > .preview-secondary {
    background: transparent;
    color: white;
    border-color: #69677e;
}
.preview-store {
    background: linear-gradient(90deg, #faf9ff 0 55%, #e7e6f4 55%);
}
.preview-product {
    position: absolute;
    right: 5%;
    top: 4%;
    display: grid;
    height: 91%;
    width: 40%;
    place-items: center;
    border-radius: 9px;
    background: radial-gradient(ellipse at 52% 78%, #fff 0 22%, transparent 23%), linear-gradient(145deg, #f1f1fa, #d7d7e8);
    color: #a3a2b4;
}
.preview-product svg {
    filter: drop-shadow(0 6px 4px #5c587333);
    stroke-width: 1.2;
}
.preview-portfolio {
    background:
        linear-gradient(0deg, rgba(8, 12, 30, 0.1), transparent), linear-gradient(160deg, #10203f 0%, #17294e 42%, #f28b7d 43%, #202844 68%, #060d20);
}
.preview-portfolio .preview-copy h3 {
    font-size: 27px;
}
.preview-blog {
    background: linear-gradient(90deg, #fafbff, #edf1f9);
}
.preview-blog .preview-copy {
    width: 58%;
}
.preview-blog-image {
    position: absolute;
    right: 5%;
    top: 10%;
    width: 37%;
    height: 70%;
    border-radius: 8px;
    background: linear-gradient(155deg, #83a9cb, #314f70 55%, #bad2db);
    box-shadow: inset 0 -20px 30px #182c4555;
}
.preview-blog-image:before {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 100%;
    height: 46%;
    background: linear-gradient(145deg, transparent 33%, #60744d 34% 48%, transparent 49%), linear-gradient(25deg, #9baf89, #49604d);
    clip-path: polygon(0 75%, 35% 20%, 50% 56%, 70% 18%, 100% 53%, 100% 100%, 0 100%);
    content: '';
}
.preview-blog-image span {
    position: relative;
    top: 84%;
    display: inline-block;
    width: 24%;
    height: 3px;
    margin-left: 10%;
    background: #cbd2dc;
}
.preview-corporate {
    background: linear-gradient(110deg, #142c59, #315c97 60%, #94b6e0);
}
.preview-corporate .preview-copy {
    color: #fff;
}
.preview-corporate .preview-nav {
    background: #f9faff;
}
.preview-corporate .preview-body:after {
    opacity: 0.98;
}
.preview-blank {
    background: linear-gradient(135deg, #fff, #f1ecff);
}
.theme-selected-check {
    position: absolute;
    right: 10px;
    top: 9px;
    z-index: 4;
    display: grid;
    height: 31px;
    width: 31px;
    place-items: center;
    border-radius: 50%;
    background: #7621df;
    color: white;
    box-shadow: 0 2px 6px #3d157866;
}
.theme-card-info {
    padding-top: 10px;
}
.theme-title-line {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 10px;
}
.theme-title-line h2 {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 19px;
    font-weight: 900;
    letter-spacing: -0.04em;
}
.theme-popular {
    border-radius: 999px;
    background: #eee0ff;
    padding: 4px 12px;
    color: #6618d6;
    font-size: 13px;
    font-weight: 800;
}
.theme-info-button {
    display: grid;
    margin-left: auto;
    height: 25px;
    width: 25px;
    flex: 0 0 25px;
    place-items: center;
    color: #3d3568;
}
.theme-card-info > p {
    margin-top: 8px;
    font-size: 14px;
    line-height: 1.42;
    color: #24233e;
}
.theme-empty {
    grid-column: 1/-1;
    display: grid;
    place-items: center;
    border: 1px dashed #d8d4e5;
    border-radius: 13px;
    color: #5b5870;
}
.config-step {
    overflow: visible;
}
.config-top-grid {
    flex: none;
    grid-template-rows: auto;
}
.config-panel {
    min-width: 0;
}
.database-panel,
.redis-panel {
    min-height: 350px;
}
.storage-panel,
.email-panel {
    min-height: 263px;
}
.config-panel-heading {
    display: flex;
    min-height: 53px;
    align-items: center;
    gap: 16px;
}
.config-icon {
    display: grid;
    width: 53px;
    height: 53px;
    flex: 0 0 53px;
    place-items: center;
    border-radius: 16px;
    background: #f1e7ff;
    color: #6b1ed5;
}
.config-panel-heading h2 {
    font-size: 19px;
    font-weight: 850;
    line-height: 1.2;
    letter-spacing: -0.025em;
}
.config-panel-heading p {
    margin-top: 6px;
    font-size: 13px;
    line-height: 1.3;
    color: #464862;
}
.config-field {
    display: block;
    min-width: 0;
}
.config-field > span:first-child {
    display: block;
    margin-bottom: 5px;
    font-size: 13px;
    font-weight: 750;
    line-height: 1.2;
}
.config-field > span:first-child b {
    color: #df263d;
}
.config-input,
.config-select,
.config-secret {
    display: flex;
    height: 38px;
    width: 100%;
    min-width: 0;
    align-items: center;
    border: 1px solid #d5d7e8;
    border-radius: 9px;
    background: #fff;
    padding: 0 12px;
    font-size: 13px;
    color: #17182f;
    box-shadow: inset 0 1px 2px rgba(20, 20, 40, 0.025);
    outline: none;
}
.config-input:focus,
.config-select:focus-within,
.config-secret:focus-within {
    border-color: #9560e5;
    box-shadow: 0 0 0 3px rgba(126, 42, 224, 0.1);
}
.config-select {
    gap: 9px;
}
.config-select select,
.config-secret input {
    width: 100%;
    min-width: 0;
    flex: 1;
    border: 0;
    background: transparent;
    outline: 0;
    font: inherit;
}
.config-select > svg:last-child {
    width: 17px;
    height: 17px;
    flex: 0 0 17px;
}
.config-secret {
    gap: 8px;
}
.config-secret button {
    display: grid;
    place-items: center;
    color: #555b78;
}
.config-secret button svg {
    width: 17px;
    height: 17px;
}
.config-status {
    display: flex;
    min-height: 44px;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-radius: 9px;
    background: #e4f8ec;
    padding: 6px 9px 6px 13px;
    color: #16662d;
}
.config-status > span {
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 13px;
    font-weight: 750;
}
.config-status button {
    display: inline-flex;
    height: 36px;
    align-items: center;
    gap: 7px;
    border: 1px solid #d9dce9;
    border-radius: 9px;
    background: #fff;
    padding: 0 12px;
    color: #20223c;
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
    box-shadow: 0 1px 2px rgba(20, 20, 40, 0.05);
}
.config-status button:disabled {
    cursor: not-allowed;
    opacity: 0.5;
}
.config-toggle {
    display: flex;
    width: 45px;
    height: 25px;
    flex: 0 0 45px;
    align-items: center;
    border-radius: 999px;
    background: #c8c9da;
    padding: 3px;
    transition: background 0.16s;
}
.config-toggle span {
    height: 19px;
    width: 19px;
    border-radius: 50%;
    background: white;
    box-shadow: 0 1px 3px #27213e33;
    transition: transform 0.16s;
}
.config-toggle.is-on {
    background: #741ce3;
}
.config-toggle.is-on span {
    transform: translateX(20px);
}
.config-info {
    display: flex;
    min-height: 50px;
    align-items: center;
    gap: 10px;
    border-radius: 9px;
    background: #f2eaff;
    padding: 10px 14px;
    color: #242446;
    font-size: 13px;
    font-weight: 550;
    line-height: 1.35;
}
.config-info svg {
    color: #6422d0;
}
.config-select select {
    appearance: none;
}
.email-panel {
    padding: 14px 18px 10px;
}
.email-panel .config-input,
.email-panel .config-select,
.email-panel .config-secret {
    height: 34px;
}
.email-panel .config-field > span:first-child {
    margin-bottom: 3px;
}
.runtime-logo {
    position: relative;
}
.php-wordmark {
    display: grid;
    height: 57px;
    width: 105px;
    place-items: center;
    border-radius: 50%;
    background: linear-gradient(145deg, #7774c2, #4d4b9a);
    color: white;
    font-size: 39px;
    font-weight: 800;
    font-style: italic;
    letter-spacing: -0.08em;
    line-height: 1;
}
.rust-wordmark {
    position: relative;
    display: grid;
    height: 72px;
    width: 72px;
    place-items: center;
    color: #be4d0d;
}
.rust-wordmark b {
    position: relative;
    z-index: 1;
    display: grid;
    height: 48px;
    width: 48px;
    place-items: center;
    border: 4px solid currentColor;
    border-radius: 50%;
    font-size: 36px;
    line-height: 1;
}
.go-wordmark {
    position: relative;
    color: #069aaa;
    font-size: 52px;
    font-weight: 900;
    font-style: italic;
    letter-spacing: -0.1em;
    line-height: 1;
}
.go-wordmark:before {
    position: absolute;
    left: -30px;
    top: 21px;
    width: 22px;
    height: 4px;
    background: #36bfd0;
    box-shadow: -7px -8px 0 -1px #36bfd0;
    content: '';
}
.runtime-table-row {
    display: grid;
    min-height: 44px;
    grid-template-columns: 1.1fr repeat(3, minmax(0, 1fr));
    align-items: center;
    border-top: 1px solid #e9e6f0;
    padding: 0 20px;
    font-size: 14px;
}
.runtime-table-head {
    min-height: 42px;
    border-top: 0;
    background: #fbfaff;
    font-size: 15px;
}
.runtime-table-row > :not(:first-child) {
    text-align: center;
}
.star-rating {
    display: flex;
    justify-content: center;
    gap: 2px;
    font-size: 23px;
    line-height: 1;
}
.runtime-best-row {
    min-height: 50px;
}
.runtime-pill {
    display: inline-block;
    border-radius: 11px;
    padding: 6px 12px;
    font-size: 13px;
    font-style: normal;
    font-weight: 800;
    white-space: normal;
}
.pill-php {
    background: #eee2ff;
    color: #5c18c4;
}
.pill-rust {
    background: #fff0e4;
    color: #a24410;
}
.pill-go {
    background: #d9f5ee;
    color: #15545b;
}
.confirm-sidebar {
    width: 20.6%;
    max-width: 345px;
    padding: 22px 2.8vw 0;
}
.confirm-sidebar nav {
    width: calc(100% + 26px);
    margin-left: -13px;
}
.confirm-sidebar .onboarding-art {
    bottom: 38px;
    width: 95%;
}
.install-art-badge {
    position: absolute;
    left: 46%;
    top: 34%;
    display: grid;
    height: 72px;
    width: 72px;
    place-items: center;
    border: 1px solid #d2c0ff;
    border-radius: 20px;
    background: linear-gradient(145deg, #a567ff, #681ce1);
    color: #fff;
    box-shadow: 0 8px 17px #5123a355;
    transform: rotate(-7deg);
}
.confirm-main {
    padding: 12px 1.5% 22px;
}
.confirm-main header {
    margin-bottom: 22px;
}
.confirm-step {
    overflow: hidden;
}
.confirm-left,
.confirm-right {
    min-width: 0;
}
.confirm-left {
    display: grid;
    grid-template-rows: minmax(220px, 1.74fr) minmax(150px, 1.15fr) minmax(140px, 1.08fr) minmax(130px, 1fr);
    gap: 14px;
}
.confirm-right {
    display: grid;
    grid-template-rows: minmax(270px, 1.12fr) minmax(255px, 1fr) 86px;
    gap: 14px;
}
.confirm-panel {
    min-width: 0;
    border: 1px solid #e4e1ef;
    border-radius: 15px;
    background: rgba(255, 255, 255, 0.83);
    padding: 12px 16px;
    box-shadow: 0 2px 4px rgba(30, 22, 55, 0.035);
}
.confirm-heading {
    display: flex;
    min-height: 42px;
    align-items: center;
    gap: 13px;
}
.confirm-heading h2 {
    min-width: 0;
    flex: 1;
    font-size: 18px;
    font-weight: 850;
    letter-spacing: -0.025em;
}
.confirm-icon {
    display: grid;
    width: 43px;
    height: 43px;
    flex: 0 0 43px;
    place-items: center;
    border-radius: 14px;
    background: #f1e7ff;
    color: #6819d7;
}
.confirm-icon > svg {
    height: 24px;
    width: 24px;
}
.confirm-heading > button {
    display: flex;
    align-items: center;
    gap: 7px;
    color: #6519d3;
    font-size: 14px;
    font-weight: 800;
}
.confirm-heading > button svg {
    height: 17px;
    width: 17px;
}
.site-summary {
    min-height: 0;
}
.admin-summary {
    min-height: 0;
}
.confirm-panel dl {
    margin: 16px 10px 0 61px;
}
.confirm-panel dl > div {
    display: grid;
    min-height: 32px;
    grid-template-columns: 27% 1fr;
    align-items: center;
    border-bottom: 1px solid #e8e5ef;
    font-size: 14px;
}
.confirm-panel dl > div:last-child {
    border-bottom: 0;
}
.confirm-panel dt {
    font-weight: 750;
}
.confirm-panel dd {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.confirm-pair {
    display: grid;
    min-height: 0;
    grid-template-columns: 1fr 1.05fr;
    gap: 12px;
}
.mini-summary {
    padding: 10px 12px;
}
.mini-summary .confirm-heading {
    gap: 10px;
}
.mini-summary .confirm-heading h2 {
    font-size: 17px;
}
.mini-summary .confirm-icon {
    width: 40px;
    height: 40px;
    flex-basis: 40px;
}
.mini-summary .confirm-heading > button {
    font-size: 13px;
}
.runtime-summary-content,
.theme-summary-content {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 15px;
    padding: 16px 0 0 15px;
}
.runtime-summary-content .php-wordmark {
    height: 43px;
    width: 80px;
    flex: 0 0 80px;
    font-size: 29px;
}
.runtime-summary-content > div,
.theme-summary-content > div:last-child {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 7px;
}
.runtime-summary-content b,
.theme-summary-content b {
    font-size: 15px;
    font-weight: 850;
    white-space: nowrap;
}
.runtime-summary-content small,
.theme-summary-content small {
    width: max-content;
    border-radius: 8px;
    background: #eee2ff;
    padding: 4px 9px;
    color: #5c18c4;
    font-size: 13px;
    font-weight: 800;
}
.theme-mini-icon {
    font-size: 24px;
    font-weight: 800;
    line-height: 1;
}
.theme-summary-content {
    gap: 11px;
    padding: 5px 0 0 7px;
}
.confirm-theme-preview {
    position: relative;
    height: 74px;
    width: 44%;
    flex: 0 0 44%;
    overflow: hidden;
    border-radius: 7px;
    background: linear-gradient(110deg, #f8e5f0, #d5d9fa 56%, #8eb9ea);
    padding: 7px;
    color: #101127;
}
.confirm-theme-preview > b {
    position: relative;
    z-index: 1;
    font-size: 7px;
    font-weight: 900;
}
.confirm-theme-preview > strong {
    position: relative;
    z-index: 1;
    display: block;
    width: 65%;
    margin-top: 5px;
    font-size: 9px;
    font-weight: 900;
    line-height: 1.05;
}
.confirm-theme-preview.large {
    height: 100%;
    width: 100%;
    padding: 0;
    flex: 1;
}
.preview-summary {
    display: flex;
    min-height: 0;
    padding: 14px 18px;
}
.confirm-theme-preview.large .preview-nav {
    height: 39px;
    padding: 0 22px;
}
.confirm-theme-preview.large .preview-body {
    height: calc(100% - 39px);
    padding: 24px 28px;
}
.confirm-theme-preview.large .preview-copy {
    width: 60%;
}
.confirm-theme-preview.large .preview-copy h3 {
    max-width: 270px;
    font-size: clamp(20px, 1.8vw, 29px);
}
.confirm-theme-preview.large .preview-copy p {
    max-width: 250px;
    font-size: 13px;
}
.confirm-theme-preview.large .preview-copy > button {
    font-size: 10px;
}
.confirm-building {
    position: absolute;
    right: -2%;
    bottom: 0;
    width: 46%;
    height: 88%;
    border-left: 2px solid #122442;
    background:
        repeating-linear-gradient(90deg, transparent 0 11%, #162844 11.5% 12.5%),
        repeating-linear-gradient(0deg, transparent 0 13%, #152641 13.5% 15%), linear-gradient(110deg, #78afe4, #123860);
    clip-path: polygon(37% 0, 100% 17%, 100% 100%, 0 100%, 0 42%);
}
.requirements-panel {
    min-height: 0;
    padding: 12px 17px;
}
.requirements-panel ul {
    margin: 16px 0 0 14px;
}
.requirements-panel li {
    display: flex;
    min-height: 33px;
    align-items: center;
    gap: 10px;
    border-bottom: 1px solid #e8e5ef;
    font-size: 14px;
}
.requirements-panel li:last-child {
    border-bottom: 0;
}
.requirements-panel li > svg {
    height: 19px;
    width: 19px;
    flex: 0 0 19px;
    fill: #35b75d;
    color: #35b75d;
    stroke: white;
}
.requirements-panel li span {
    flex: 1;
}
.requirements-panel li > b {
    border-radius: 8px;
    background: #e4f8ec;
    padding: 4px 10px;
    color: #17632c;
    font-size: 13px;
    font-weight: 800;
}
.confirm-success {
    display: flex;
    min-height: 0;
    align-items: center;
    gap: 15px;
    border-radius: 14px;
    background: #e3f8eb;
    padding: 15px 23px;
    color: #14552b;
}
.confirm-success > svg {
    height: 26px;
    width: 26px;
    flex: 0 0 26px;
    fill: #29b957;
    color: #29b957;
    stroke: white;
}
.confirm-success b {
    font-size: 16px;
    font-weight: 850;
}
.confirm-success p {
    margin-top: 3px;
    font-size: 13px;
}
.runtime-server-art {
    filter: drop-shadow(0 12px 8px rgba(112, 72, 186, 0.15));
}
.server-stack {
    position: absolute;
    left: 22px;
    right: 17px;
    bottom: 8px;
    height: 212px;
}
.server-unit {
    position: absolute;
    left: 0;
    width: 100%;
    height: 76px;
    border: 2px solid #a58be2;
    border-radius: 15px;
    background: linear-gradient(160deg, #f5edff 0%, #d3c4ff 35%, #9f84e7 100%);
    box-shadow:
        0 12px 15px rgba(90, 59, 157, 0.18),
        inset 0 6px 0 rgba(255, 255, 255, 0.45);
    transform: skewY(-7deg);
}
.server-unit:before {
    position: absolute;
    left: 14px;
    right: 14px;
    top: 10px;
    height: 34px;
    border: 1px solid #b4a0ed;
    border-radius: 8px;
    background: linear-gradient(100deg, #f6f2ff, #dfd4ff);
    content: '';
}
.server-unit i {
    position: relative;
    top: 51px;
    z-index: 1;
    display: inline-block;
    margin-left: 17px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #7941df;
}
.server-unit i:first-child {
    width: 11px;
    height: 11px;
    background: #8a42ed;
}
.server-unit-1 {
    bottom: 0;
    z-index: 1;
}
.server-unit-2 {
    bottom: 58px;
    z-index: 2;
}
.server-unit-3 {
    bottom: 116px;
    z-index: 3;
}
.server-badge {
    position: absolute;
    top: 1px;
    left: 126px;
    z-index: 5;
    display: grid;
    height: 72px;
    width: 72px;
    place-items: center;
    border-radius: 18px;
    background: linear-gradient(145deg, #ac6aff, #6c23db);
    color: white;
    font-size: 48px;
    font-weight: 900;
    box-shadow: 0 8px 14px #6131b555;
    transform: rotate(-8deg);
}
.server-code {
    position: absolute;
    right: 7px;
    bottom: 72px;
    z-index: 4;
    display: grid;
    height: 76px;
    width: 78px;
    place-items: center;
    border: 1px solid #b4a1ed;
    border-radius: 16px;
    background: linear-gradient(145deg, #a37cf0, #6231c3);
    color: white;
    box-shadow: 0 8px 16px #3d237355;
    transform: rotate(-8deg);
}
@media (max-width: 1279px) {
    .config-top-grid {
        flex: 1 0 auto;
        grid-template-rows: auto;
    }
    .database-panel,
    .redis-panel,
    .storage-panel,
    .email-panel {
        min-height: 0;
    }
    .runtime-summary {
        position: static;
        width: max-content;
        min-width: 0;
        margin-top: 12px;
    }
}
@media (max-width: 1279px) {
    .confirm-main {
        padding: 18px 24px;
    }
    .confirm-main header {
        margin-bottom: 16px;
    }
    .confirm-step {
        overflow: visible;
        grid-template-columns: 1fr;
    }
    .confirm-left,
    .confirm-right {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
    }
    .site-summary,
    .admin-summary,
    .site-config-summary,
    .requirements-panel,
    .preview-summary {
        min-height: 0;
    }
    .site-summary {
        grid-row: auto;
    }
    .confirm-left > .confirm-panel {
        flex: initial;
    }
    .confirm-pair {
        min-height: 140px;
    }
    .preview-summary {
        min-height: 250px;
    }
    .requirements-panel {
        min-height: 255px;
    }
    .confirm-success {
        min-height: 82px;
        flex-basis: 82px;
    }
    .confirm-sidebar {
        padding-top: 22px;
    }
}
@media (max-width: 1279px) {
    .theme-main header {
        margin-bottom: 18px;
    }
    .theme-main header > h1,
    .theme-main header > p {
        max-width: 100%;
    }
    .theme-marketplace-button {
        position: static;
        margin-top: 12px;
    }
    .theme-toolbar {
        height: auto;
        flex-wrap: wrap;
    }
    .theme-filters {
        width: 100%;
        margin-left: 0;
    }
    .theme-search {
        flex: 1;
    }
    .theme-grid {
        grid-template-rows: auto;
    }
    .theme-card {
        min-height: 288px;
    }
    .theme-preview,
    .theme-card:nth-child(n + 4) .theme-preview {
        height: 178px;
    }
    .theme-sidebar {
        padding-top: 22px;
    }
}
@media (max-width: 1150px) {
    .onboarding-sidebar {
        width: 30%;
        min-width: 280px;
    }
    .onboarding-main {
        padding-inline: 24px;
    }
    .onboarding-sidebar {
        padding-inline: 24px;
    }
    .onboarding-illustration {
        width: 95%;
    }
}
@media (max-width: 1100px) {
    .runtime-card {
        min-height: 315px;
        padding-inline: 16px;
    }
    .runtime-card p {
        font-size: 14px;
    }
    .runtime-card ul {
        font-size: 13px;
    }
    .runtime-table-row {
        padding-inline: 12px;
        font-size: 13px;
    }
    .runtime-pill {
        font-size: 10px;
        padding: 5px 7px;
    }
}
@media (max-width: 760px) {
    .onboarding {
        flex-direction: column;
    }
    .onboarding-sidebar {
        width: 100%;
        max-width: none;
        min-width: 0;
        min-height: auto;
        padding: 16px 18px 10px;
    }
    .onboarding-sidebar > p {
        margin-top: 8px;
    }
    .onboarding-sidebar nav {
        display: flex;
        gap: 3px;
        margin-top: 14px;
        overflow-x: auto;
        padding-bottom: 4px;
    }
    .onboarding-sidebar nav > div {
        display: none;
    }
    .onboarding-sidebar nav button {
        min-width: 45px;
        width: auto;
        flex: 1;
        flex-direction: column;
        gap: 4px;
        padding: 7px 3px;
        text-align: center;
    }
    .onboarding-sidebar nav button > span:last-child {
        display: none;
    }
    .onboarding-sidebar nav button > span:first-child {
        height: 31px;
        width: 31px;
        font-size: 13px;
    }
    .onboarding-illustration,
    .runtime-server-art,
    .sidebar-wave {
        display: none;
    }
    .onboarding-main {
        padding: 18px 16px 16px;
    }
    .onboarding-main header {
        margin-bottom: 16px;
    }
    .onboarding-main > div:first-of-type {
        gap: 12px;
    }
    .onboarding-main section {
        padding: 12px !important;
    }
    .onboarding-main section > div:first-child {
        gap: 12px !important;
    }
    .onboarding-main section > div:first-child > span {
        width: 40px;
        height: 40px;
        border-radius: 12px;
    }
    .onboarding-main section > div:first-child h2 {
        font-size: 17px;
    }
    .onboarding-main section > div:first-child p {
        font-size: 13px;
    }
    .onboarding-main section > div:nth-child(2) {
        margin-left: 0;
        gap: 12px;
    }
    .onboarding-main section > div:nth-child(2) > label {
        grid-column: span 12;
    }
    .onboarding-main footer {
        margin-top: 14px;
    }
    .onboarding-main footer button {
        height: 44px;
        padding-inline: 14px;
    }
    .onboarding-main footer > div {
        gap: 14px;
    }
    .content-choice {
        min-height: 90px !important;
    }
    .runtime-step {
        overflow-y: auto;
    }
    .runtime-card {
        min-height: 0;
        padding: 22px;
    }
    .runtime-comparison {
        min-width: 700px;
    }
    .runtime-step {
        overflow-x: auto;
    }
    .runtime-table-row {
        grid-template-columns: 1.3fr repeat(3, minmax(0, 1fr));
    }
    .config-step {
        overflow-y: auto;
    }
    .config-top-grid {
        grid-template-rows: auto;
    }
    .config-panel {
        min-height: 0 !important;
        padding: 14px !important;
    }
    .config-panel-heading {
        gap: 12px;
    }
    .config-panel-heading p {
        font-size: 13px;
    }
    .config-panel-heading h2 {
        font-size: 16px;
    }
    .config-panel-heading .config-icon {
        width: 42px;
        height: 42px;
        flex-basis: 42px;
    }
    .config-summary {
        position: static;
    }
    .runtime-summary {
        position: relative;
        top: auto;
        right: auto;
        width: max-content;
        min-width: 0;
        max-width: 100%;
        margin-top: 12px;
        padding-inline: 10px;
        font-size: 13px;
    }
    .runtime-summary span {
        font-size: 13px;
    }
    .config-footer-button {
        height: 44px;
    }
    .config-main {
        padding-inline: 16px;
    }
    .config-status button {
        padding-inline: 8px;
        font-size: 10px;
    }
}
@media (max-width: 760px) {
    .confirm-sidebar {
        width: 100%;
        max-width: none;
        padding: 16px 18px 10px;
    }
    .confirm-main {
        padding: 18px 16px 16px;
    }
    .confirm-step {
        gap: 12px;
    }
    .confirm-left,
    .confirm-right {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }
    .confirm-panel {
        padding: 12px;
    }
    .site-summary,
    .admin-summary {
        min-height: 0;
    }
    .confirm-panel dl {
        margin-left: 0;
    }
    .confirm-panel dl > div {
        grid-template-columns: 35% 1fr;
        font-size: 13px;
    }
    .confirm-pair {
        grid-template-columns: 1fr;
        gap: 12px;
    }
    .mini-summary {
        min-height: 130px;
    }
    .preview-summary {
        min-height: 220px;
    }
    .requirements-panel {
        min-height: 240px;
    }
    .confirm-success {
        min-height: 75px;
        padding: 12px;
    }
    .confirm-success b {
        font-size: 14px;
    }
    .confirm-success p {
        font-size: 13px;
    }
    .confirm-main footer {
        align-items: center;
    }
    .confirm-main footer > div {
        margin-left: auto;
    }
    .confirm-main footer > div button {
        height: 46px;
        font-size: 13px;
    }
    .confirm-main footer > div .text-violet-700 {
        display: none;
    }
}
@media (max-width: 760px) {
    .theme-sidebar {
        width: 100%;
        max-width: none;
        padding: 16px 18px 10px;
    }
    .theme-main {
        padding: 18px 16px 16px;
    }
    .theme-main header {
        margin-bottom: 16px;
    }
    .theme-main header > h1,
    .theme-main header > p {
        max-width: 100%;
    }
    .theme-marketplace-button {
        height: 42px;
        margin-top: 10px;
        padding-inline: 12px;
    }
    .theme-step {
        overflow-y: auto;
        gap: 16px;
    }
    .theme-toolbar {
        align-items: stretch;
        gap: 12px;
    }
    .theme-tabs {
        width: 100%;
        overflow: auto;
    }
    .theme-tab {
        flex: 1;
        gap: 6px;
        padding-inline: 10px;
        font-size: 13px;
    }
    .theme-filters {
        gap: 8px;
    }
    .theme-category {
        width: 43%;
        padding-inline: 8px;
        font-size: 13px;
    }
    .theme-search {
        width: auto;
        padding-inline: 8px;
    }
    .theme-search input {
        font-size: 13px;
    }
    .theme-grid {
        grid-template-columns: 1fr;
        gap: 12px;
    }
    .theme-card {
        min-height: 0;
        padding: 10px;
    }
    .theme-card-selected {
        padding: 9px;
    }
    .theme-preview,
    .theme-card:nth-child(n + 4) .theme-preview {
        height: 170px;
    }
    .theme-card-info > p {
        font-size: 13px;
    }
    .theme-title-line h2 {
        font-size: 16px;
    }
    .theme-main footer > div {
        gap: 10px;
    }
    .theme-main footer > div button {
        font-size: 13px;
    }
}
.confirm-step {
    overflow: auto;
}
.us-flag {
    position: relative;
    display: inline-block;
    width: 16px;
    height: 11px;
    flex: 0 0 16px;
    margin-right: 8px;
    overflow: hidden;
    border: 1px solid #ddd;
    border-radius: 1px;
    background: repeating-linear-gradient(to bottom, #c83b4b 0 1px, #fff 1px 2px);
}
.us-flag i {
    position: absolute;
    left: 0;
    top: 0;
    width: 7px;
    height: 6px;
    background: #29457b;
}
.mini-summary .confirm-heading {
    min-width: 0;
}
.mini-summary .confirm-heading h2 {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 16px;
}
.mini-summary .confirm-heading > button {
    flex: 0 0 auto;
    font-size: 13px;
}
.service-summary {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    margin-top: 16px;
}
.service-summary > div {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 8px;
    padding: 0 9px;
    border-right: 1px solid #e6e2ef;
}
.service-summary > div:first-child {
    padding-left: 4px;
}
.service-summary > div:last-child {
    border-right: 0;
}
.service-summary .confirm-icon {
    width: 38px;
    height: 38px;
    flex-basis: 38px;
    border-radius: 50%;
}
.service-summary .confirm-icon svg {
    height: 22px;
    width: 22px;
}
.service-summary p {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 2px;
    font-size: 13px;
}
.service-summary p b,
.service-summary p small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.service-summary p b {
    font-weight: 800;
}
.service-summary p small {
    font-size: 13px;
}
.confirm-theme-preview.large .preview-copy {
    width: 58%;
}
.confirm-theme-preview.large .preview-copy h3 {
    font-size: clamp(20px, 1.65vw, 28px);
}
@media (max-width: 1279px) {
    .confirm-main .confirm-step {
        display: flex !important;
        flex-direction: column;
        overflow: auto;
    }
    .confirm-main .confirm-step > .confirm-left,
    .confirm-main .confirm-step > .confirm-right {
        display: flex !important;
        flex: 0 0 auto;
        flex-direction: column;
        gap: 12px;
    }
    .confirm-left > .confirm-panel {
        flex: initial;
    }
    .confirm-left .site-summary,
    .confirm-left .admin-summary,
    .confirm-left .site-config-summary {
        min-height: auto;
    }
    .confirm-pair {
        min-height: 140px;
    }
    .confirm-main {
        min-height: 0;
    }
    .confirm-panel dl {
        margin-left: 61px;
    }
    .service-summary {
        grid-template-columns: repeat(4, minmax(0, 1fr));
    }
}
@media (max-width: 760px) {
    .confirm-pair {
        grid-template-columns: 1fr;
    }
    .mini-summary {
        min-height: 130px;
    }
    .service-summary {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        row-gap: 10px;
    }
    .service-summary > div:nth-child(2) {
        border-right: 0;
    }
    .service-summary > div {
        padding: 0 4px;
    }
    .confirm-panel dl {
        margin-left: 0;
    }
    .confirm-panel dl > div {
        grid-template-columns: 34% minmax(0, 1fr);
    }
    .mini-summary .confirm-heading h2 {
        font-size: 15px;
    }
    .mini-summary .confirm-heading > button {
        font-size: 13px;
    }
}

.onboarding .onboarding-main {
    padding: 0;
    position: relative;
}
.step-body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: clamp(18px, 2.4vw, 36px);
    scroll-padding: 20px;
}
.onboarding .step-body h2:not(.runtime-title) {
    font-size: 1.125rem;
    line-height: 1.35;
    letter-spacing: -0.02em;
}
.onboarding .step-body section,
.onboarding .confirm-panel,
.onboarding .theme-card:not(.theme-card-selected),
.onboarding .runtime-card:not(.runtime-selected) {
    border: 0;
    background: white;
    box-shadow: 0 4px 20px #32215c0c;
}
.onboarding .content-choice {
    border: 0;
    background: #f7f7fb;
    box-shadow: none;
}
.onboarding .choice-active,
.onboarding .runtime-card.runtime-selected,
.onboarding .theme-card-selected {
    border: 0;
    background: #f5f0ff;
    box-shadow: inset 0 0 0 2px #9060e9;
}
.step-body
    :is(.select-wrap, .config-select, .input-icon, .config-secret, .protocol-field, .theme-search, .theme-category, .setup-input, .config-input) {
    background: #f7f8fc;
    border: 1px solid #ebeaf3;
    box-shadow: none;
    min-width: 0;
}
.step-body :is(.select-wrap, .config-select, .theme-category) > :deep(div) {
    flex: 1;
    height: 100%;
}
.protocol-field > :deep(div) {
    width: 100px;
    flex: none;
}
.step-body :is(.input-icon, .config-secret, .protocol-field, .theme-search) input {
    padding: 0 6px;
    height: 100%;
    border: 0;
    background: transparent;
    box-shadow: none;
}
.step-body
    :is(
        .select-wrap,
        .config-select,
        .input-icon,
        .config-secret,
        .protocol-field,
        .theme-search,
        .theme-category,
        .setup-input,
        .config-input
    ):focus-within {
    border-color: #8653da;
    box-shadow: 0 0 0 3px #8653da20;
}
.step-body :is(.input-icon, .config-secret) button {
    padding: 0 4px;
}
.step-body .config-field > span:first-child {
    font-size: 14px;
    font-weight: 600;
}
.step-body .config-panel :is(.config-input, .config-select, .config-secret) {
    height: 40px;
}
.step-body .config-panel {
    height: auto;
    min-height: 0;
    padding: 20px;
}
.onboarding-main footer {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    padding: 14px clamp(16px, 2.4vw, 36px) calc(14px + env(safe-area-inset-bottom));
    background: white;
    box-shadow: 0 -4px 20px #3020550a;
    z-index: 2;
}
.onboarding-main footer button {
    height: 44px;
    font-size: 14px;
}
.onboarding-sidebar nav button {
    height: auto;
    font-size: 14px;
}
@media (max-height: 850px) {
    .onboarding-art,
    .runtime-server-art,
    .sidebar-wave {
        display: none;
    }
}
@media (max-width: 980px) {
    .config-panel > .grid {
        grid-template-columns: 1fr;
        gap: 12px;
    }
    .runtime-comparison {
        overflow-x: auto;
    }
    .runtime-table-row {
        min-width: 600px;
    }
}
@media (max-width: 760px) {
    .onboarding-sidebar > p,
    .onboarding-sidebar > div:first-child,
    .onboarding-art {
        display: none;
    }
    .onboarding .onboarding-sidebar {
        padding: 6px 12px;
    }
    .onboarding-sidebar nav {
        margin: 0;
        width: 100%;
    }
    .onboarding-sidebar nav button {
        justify-content: center;
    }
    .step-body {
        padding: 16px;
    }
    .onboarding-main footer {
        gap: 2px;
        padding-inline: 8px;
    }
    .onboarding-main footer button {
        padding-inline: 9px;
    }
    .step-body .runtime-comparison {
        min-width: 0;
    }
    .step-body .config-panel > .grid > label {
        grid-column: 1;
    }
}
.onboarding-sidebar {
    overflow-y: auto;
}
.step-body .config-status {
    flex-wrap: wrap;
}
.step-body .config-field {
    min-width: 0;
}
.step-body .theme-tabs {
    border: 0;
    background: #f3effb;
}
@media (max-width: 760px) {
    .onboarding-sidebar {
        max-height: 24dvh;
    }
    .step-body .config-panel .grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
