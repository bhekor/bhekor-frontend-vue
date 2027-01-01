<script setup lang="ts">
/**
 * Multi-step theme package upload/install dialog with explicit status.
 * Stages: select → confirm → working → success | error.
 */
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { adminUrl } from '@/lib/admin-url';
import { formatBytes } from '@/lib/format';
import { ApiClientError } from '@/lib/api';
import { installTheme } from '@/lib/themes-api';
import { notifyApiError } from '@/shared/notifications';
import type { ThemeInstallResult } from '@/types/themes';
import { Link } from '@inertiajs/vue3';
import {
    AlertTriangle,
    Check,
    CheckCircle2,
    FileArchive,
    Loader2,
    Upload,
    XCircle,
} from 'lucide-vue-next';
import { computed, onBeforeUnmount, ref, watch } from 'vue';

type FlowStep = 'select' | 'confirm' | 'working' | 'success' | 'error';
type PipelineKey = 'upload' | 'validate' | 'import' | 'register' | 'activate';
type PipelineStatus = 'pending' | 'active' | 'done' | 'error';

const props = defineProps<{
    open: boolean;
    canActivate?: boolean;
}>();

const emit = defineEmits<{
    'update:open': [open: boolean];
    installed: [result: ThemeInstallResult];
}>();

const MAX_PACKAGE_HINT = '50 MB';

const step = ref<FlowStep>('select');
const file = ref<File | null>(null);
const activateOnInstall = ref(true);
const dragging = ref(false);
const uploadPercent = ref(0);
const errorMessage = ref<string | null>(null);
const result = ref<ThemeInstallResult | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const abortController = ref<AbortController | null>(null);
const pipelineTimer = ref<ReturnType<typeof setTimeout> | null>(null);

const pipeline = ref<Record<PipelineKey, PipelineStatus>>({
    upload: 'pending',
    validate: 'pending',
    import: 'pending',
    register: 'pending',
    activate: 'pending',
});

const pipelineSteps = computed(() => {
    const rows: Array<{ key: PipelineKey; label: string; detail: string }> = [
        { key: 'upload', label: 'Upload package', detail: 'Sending ZIP to the server' },
        { key: 'validate', label: 'Validate & extract', detail: 'Checksums, paths, and manifest' },
        { key: 'import', label: 'Import templates', detail: 'Theme Builder documents and assets' },
        { key: 'register', label: 'Register theme', detail: 'Add package to the theme library' },
    ];
    if (activateOnInstall.value) {
        rows.push({ key: 'activate', label: 'Activate theme', detail: 'Make this the live site theme' });
    }
    return rows;
});

const busy = computed(() => step.value === 'working');
const canClose = computed(() => !busy.value);

const statusLabel = computed(() => {
    switch (step.value) {
        case 'select':
            return 'Choose a theme package';
        case 'confirm':
            return 'Confirm install';
        case 'working':
            return 'Installing theme…';
        case 'success':
            return 'Theme installed';
        case 'error':
            return 'Install failed';
        default:
            return 'Upload theme';
    }
});

function setOpen(open: boolean) {
    if (!open && busy.value) {
        return;
    }
    emit('update:open', open);
}

function resetState() {
    clearPipelineTimer();
    abortController.value?.abort();
    abortController.value = null;
    step.value = 'select';
    file.value = null;
    activateOnInstall.value = Boolean(props.canActivate);
    dragging.value = false;
    uploadPercent.value = 0;
    errorMessage.value = null;
    result.value = null;
    pipeline.value = {
        upload: 'pending',
        validate: 'pending',
        import: 'pending',
        register: 'pending',
        activate: 'pending',
    };
    if (fileInput.value) {
        fileInput.value.value = '';
    }
}

function clearPipelineTimer() {
    if (pipelineTimer.value) {
        clearTimeout(pipelineTimer.value);
        pipelineTimer.value = null;
    }
}

function isZip(candidate: File): boolean {
    const name = candidate.name.toLowerCase();
    return name.endsWith('.zip') || candidate.type === 'application/zip' || candidate.type === 'application/x-zip-compressed';
}

function acceptFile(candidate: File | null | undefined) {
    if (!candidate) {
        return;
    }
    if (!isZip(candidate)) {
        errorMessage.value = 'Choose a .zip theme package.';
        step.value = 'error';
        return;
    }
    file.value = candidate;
    errorMessage.value = null;
    step.value = 'confirm';
}

function clearSelectedFile() {
    file.value = null;
    step.value = 'select';
    dragging.value = false;
    if (fileInput.value) {
        fileInput.value.value = '';
    }
}

function onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    acceptFile(input.files?.[0]);
}

function onDrop(event: DragEvent) {
    event.preventDefault();
    dragging.value = false;
    if (busy.value) {
        return;
    }
    acceptFile(event.dataTransfer?.files?.[0]);
}

function markPipeline(active: PipelineKey, doneBefore: PipelineKey[] = []) {
    const next = { ...pipeline.value };
    for (const key of doneBefore) {
        next[key] = 'done';
    }
    for (const key of Object.keys(next) as PipelineKey[]) {
        if (next[key] === 'active') {
            next[key] = 'pending';
        }
    }
    next[active] = 'active';
    pipeline.value = next;
}

function scheduleServerPipeline() {
    clearPipelineTimer();
    markPipeline('validate', ['upload']);
    pipelineTimer.value = setTimeout(() => {
        markPipeline('import', ['upload', 'validate']);
        pipelineTimer.value = setTimeout(() => {
            markPipeline('register', ['upload', 'validate', 'import']);
            if (activateOnInstall.value) {
                pipelineTimer.value = setTimeout(() => {
                    markPipeline('activate', ['upload', 'validate', 'import', 'register']);
                }, 450);
            }
        }, 450);
    }, 400);
}

function finishPipelineSuccess() {
    clearPipelineTimer();
    const next = { ...pipeline.value };
    for (const key of Object.keys(next) as PipelineKey[]) {
        if (!activateOnInstall.value && key === 'activate') {
            next[key] = 'pending';
            continue;
        }
        next[key] = 'done';
    }
    pipeline.value = next;
}

function finishPipelineError() {
    clearPipelineTimer();
    const next = { ...pipeline.value };
    for (const key of Object.keys(next) as PipelineKey[]) {
        if (next[key] === 'active') {
            next[key] = 'error';
        }
    }
    pipeline.value = next;
}

async function startInstall() {
    if (!file.value || busy.value) {
        return;
    }

    step.value = 'working';
    errorMessage.value = null;
    result.value = null;
    uploadPercent.value = 0;
    pipeline.value = {
        upload: 'active',
        validate: 'pending',
        import: 'pending',
        register: 'pending',
        activate: 'pending',
    };

    const controller = new AbortController();
    abortController.value = controller;

    try {
        const installed = await installTheme(file.value, {
            activate: activateOnInstall.value && Boolean(props.canActivate),
            signal: controller.signal,
            onProgress: (percent) => {
                uploadPercent.value = percent;
                if (percent >= 100) {
                    scheduleServerPipeline();
                } else {
                    markPipeline('upload');
                }
            },
        });
        finishPipelineSuccess();
        uploadPercent.value = 100;
        result.value = installed;
        step.value = 'success';
        emit('installed', installed);
    } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
            return;
        }
        if (!(err instanceof ApiClientError && err.code === 'ABORTED')) {
            notifyApiError(err, { fallback: 'Theme installation failed.', dedupeKey: 'theme-install' });
        }
        finishPipelineError();
        if (err instanceof ApiClientError) {
            const detail = err.fields[0]?.message;
            errorMessage.value = detail && detail !== err.message ? `${err.message} ${detail}` : err.message;
        } else {
            errorMessage.value = err instanceof Error ? err.message : 'Theme installation failed.';
        }
        step.value = 'error';
    } finally {
        abortController.value = null;
    }
}

function cancelWorking() {
    abortController.value?.abort();
    abortController.value = null;
    clearPipelineTimer();
    step.value = 'confirm';
    uploadPercent.value = 0;
    pipeline.value = {
        upload: 'pending',
        validate: 'pending',
        import: 'pending',
        register: 'pending',
        activate: 'pending',
    };
}

function tryAgain() {
    errorMessage.value = null;
    result.value = null;
    uploadPercent.value = 0;
    pipeline.value = {
        upload: 'pending',
        validate: 'pending',
        import: 'pending',
        register: 'pending',
        activate: 'pending',
    };
    step.value = file.value ? 'confirm' : 'select';
}

function closeDialog() {
    if (!canClose.value) {
        return;
    }
    setOpen(false);
}

watch(
    () => props.open,
    (open) => {
        if (open) {
            resetState();
        } else {
            clearPipelineTimer();
            abortController.value?.abort();
            abortController.value = null;
        }
    },
);

onBeforeUnmount(() => {
    clearPipelineTimer();
    abortController.value?.abort();
});
</script>

<template>
    <Dialog :open="open" @update:open="setOpen">
        <DialogContent class="gap-0 rounded-[13px] border-[#e5e1ed] p-0 sm:max-w-lg">
            <DialogHeader class="space-y-1 border-b border-[#efeaf8] px-6 py-5 text-left">
                <DialogTitle class="text-[18px] font-extrabold tracking-tight text-[#171626]">{{ statusLabel }}</DialogTitle>
                <DialogDescription class="text-[13px] text-slate-600">
                    Upload a Branble theme ZIP. Packages are validated before templates are imported.
                </DialogDescription>
            </DialogHeader>

            <div
                class="space-y-4 px-6 pb-5"
                :class="file && (step === 'select' || step === 'confirm') ? 'pt-3' : 'pt-5'"
            >
                <ol v-if="step === 'working' || step === 'success' || step === 'error'" class="space-y-2.5">
                    <li
                        v-for="row in pipelineSteps"
                        :key="row.key"
                        class="flex items-start gap-3 rounded-[10px] border px-3 py-2.5"
                        :class="{
                            'border-violet-200 bg-[#f8f4ff]': pipeline[row.key] === 'active',
                            'border-emerald-200 bg-emerald-50/60': pipeline[row.key] === 'done',
                            'border-red-200 bg-red-50/70': pipeline[row.key] === 'error',
                            'border-[#ece8f3] bg-white': pipeline[row.key] === 'pending',
                        }"
                    >
                        <span class="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full"
                            :class="{
                                'bg-violet-600 text-white': pipeline[row.key] === 'active',
                                'bg-emerald-500 text-white': pipeline[row.key] === 'done',
                                'bg-red-500 text-white': pipeline[row.key] === 'error',
                                'bg-[#efeaf8] text-slate-500': pipeline[row.key] === 'pending',
                            }"
                        >
                            <Loader2 v-if="pipeline[row.key] === 'active'" class="size-3.5 animate-spin" />
                            <Check v-else-if="pipeline[row.key] === 'done'" class="size-3.5" />
                            <XCircle v-else-if="pipeline[row.key] === 'error'" class="size-3.5" />
                            <span v-else class="size-1.5 rounded-full bg-slate-400" />
                        </span>
                        <div class="min-w-0">
                            <p class="text-[13px] font-semibold text-[#171626]">{{ row.label }}</p>
                            <p class="text-[12px] text-slate-500">{{ row.detail }}</p>
                            <div v-if="row.key === 'upload' && step === 'working'" class="mt-2">
                                <div class="h-1.5 overflow-hidden rounded-full bg-[#ebe6f5]">
                                    <div
                                        class="h-full rounded-full bg-gradient-to-r from-[#8b35f2] to-[#641ddb] transition-[width] duration-200"
                                        :style="{ width: `${uploadPercent}%` }"
                                    />
                                </div>
                                <p class="mt-1 text-[11px] font-medium text-slate-500">{{ uploadPercent }}% uploaded</p>
                            </div>
                        </div>
                    </li>
                </ol>

                <template v-if="step === 'select' || step === 'confirm'">
                    <input
                        ref="fileInput"
                        type="file"
                        accept=".zip,application/zip,application/x-zip-compressed"
                        class="hidden"
                        @change="onFileChange"
                    />

                    <div
                        v-if="!file"
                        class="rounded-[12px] border border-dashed px-4 py-8 text-center transition"
                        :class="dragging ? 'border-violet-500 bg-[#f7f2ff]' : 'border-[#d9d3e7] bg-[#fcfbfe]'"
                        @dragenter.prevent="dragging = true"
                        @dragover.prevent="dragging = true"
                        @dragleave.prevent="dragging = false"
                        @drop="onDrop"
                    >
                        <div class="mx-auto mb-3 grid size-12 place-items-center rounded-[12px] bg-[#efe6ff] text-violet-700">
                            <Upload class="size-6" />
                        </div>
                        <p class="text-[14px] font-semibold text-[#171626]">Drop a theme ZIP here</p>
                        <p class="mt-1 text-[12px] text-slate-500">or choose a file · max {{ MAX_PACKAGE_HINT }} · .zip only</p>
                        <Button
                            type="button"
                            variant="outline"
                            class="mt-4 h-10 rounded-[10px] border-[#d9d5e7]"
                            @click="fileInput?.click()"
                        >
                            Choose file
                        </Button>
                    </div>

                    <div
                        v-else
                        class="flex items-center gap-3 rounded-[11px] border border-[#e5e1ed] bg-white px-3.5 py-3"
                    >
                        <span class="grid size-10 place-items-center rounded-[10px] bg-[#f3ecff] text-violet-700">
                            <FileArchive class="size-5" />
                        </span>
                        <div class="min-w-0 flex-1">
                            <p class="truncate text-[13px] font-semibold text-[#171626]">{{ file.name }}</p>
                            <p class="text-[12px] text-slate-500">{{ formatBytes(file.size) }} · ZIP theme package</p>
                        </div>
                        <Button type="button" variant="outline" class="h-8 rounded-[8px] px-2.5 text-xs" @click="clearSelectedFile">
                            Change
                        </Button>
                    </div>

                    <label
                        v-if="file && canActivate"
                        class="flex cursor-pointer items-start gap-3 rounded-[11px] border border-[#e5e1ed] bg-[#fbfaff] px-3.5 py-3"
                    >
                        <Checkbox v-model:checked="activateOnInstall" class="mt-0.5" />
                        <span>
                            <span class="block text-[13px] font-semibold text-[#171626]">Activate after install</span>
                            <span class="mt-0.5 block text-[12px] text-slate-500">
                                Replaces the current active theme. You can activate later from the theme details page.
                            </span>
                        </span>
                    </label>
                </template>

                <div
                    v-if="step === 'success' && result"
                    class="rounded-[12px] border border-emerald-200 bg-emerald-50/70 px-4 py-3"
                >
                    <div class="flex items-start gap-3">
                        <CheckCircle2 class="mt-0.5 size-5 shrink-0 text-emerald-600" />
                        <div class="min-w-0">
                            <p class="text-[14px] font-bold text-emerald-900">{{ result.theme.name }}</p>
                            <p class="mt-0.5 text-[12px] text-emerald-800/80">
                                v{{ result.theme.version }}
                                <span v-if="result.report?.templates_imported != null">
                                    · {{ result.report.templates_imported }} templates imported
                                </span>
                                <span v-if="result.theme.is_active"> · activated</span>
                                <span v-else> · installed inactive</span>
                            </p>
                            <ul
                                v-if="result.compatibility?.warnings?.length"
                                class="mt-2 space-y-1 text-[12px] text-amber-800"
                            >
                                <li v-for="(warning, index) in result.compatibility.warnings.slice(0, 3)" :key="index" class="flex gap-1.5">
                                    <AlertTriangle class="mt-0.5 size-3.5 shrink-0" />
                                    <span>{{ warning.message }}</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div
                    v-if="step === 'error' && errorMessage"
                    class="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3"
                >
                    <div class="flex items-start gap-3">
                        <XCircle class="mt-0.5 size-5 shrink-0 text-red-600" />
                        <div>
                            <p class="text-[13px] font-semibold text-red-900">Could not install this package</p>
                            <p class="mt-1 text-[12px] leading-5 text-red-800">{{ errorMessage }}</p>
                        </div>
                    </div>
                </div>
            </div>

            <DialogFooter class="gap-2 border-t border-[#efeaf8] px-6 py-4 sm:justify-end">
                <template v-if="step === 'select'">
                    <Button type="button" variant="outline" class="rounded-[10px] border-[#d9d5e7]" @click="closeDialog">Cancel</Button>
                </template>

                <template v-else-if="step === 'confirm'">
                    <Button type="button" variant="outline" class="rounded-[10px] border-[#d9d5e7]" @click="closeDialog">Cancel</Button>
                    <Button
                        type="button"
                        class="rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] shadow-none"
                        :disabled="!file"
                        @click="startInstall"
                    >
                        Install theme
                    </Button>
                </template>

                <template v-else-if="step === 'working'">
                    <Button type="button" variant="outline" class="rounded-[10px] border-[#d9d5e7]" @click="cancelWorking">
                        Cancel upload
                    </Button>
                </template>

                <template v-else-if="step === 'success' && result">
                    <Button type="button" variant="outline" class="rounded-[10px] border-[#d9d5e7]" @click="closeDialog">Done</Button>
                    <Button as-child class="rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] shadow-none">
                        <Link :href="adminUrl(`/themes/${result.theme.id}`)">View theme</Link>
                    </Button>
                </template>

                <template v-else-if="step === 'error'">
                    <Button type="button" variant="outline" class="rounded-[10px] border-[#d9d5e7]" @click="closeDialog">Close</Button>
                    <Button
                        type="button"
                        class="rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] shadow-none"
                        @click="tryAgain"
                    >
                        Try again
                    </Button>
                </template>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
