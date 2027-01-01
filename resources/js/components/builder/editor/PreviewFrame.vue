<script setup lang="ts">
import { fontLinks } from '@/lib/google-fonts';
import { Skeleton } from '@/components/ui/skeleton';
import { computed } from 'vue';

const props = defineProps<{
    html: string;
    css: string;
    loading?: boolean;
    error?: string | null;
    width: number | null;
    warnings?: string[];
}>();

const srcdoc = computed(() => {
    const css = props.css || '';
    const body = props.html || '<p style="color:#71717a;font-family:Manrope,ui-sans-serif,system-ui,sans-serif">Nothing to preview yet.</p>';
    return `<!DOCTYPE html><html><head><meta charset="utf-8">${fontLinks(css)}<link rel="preconnect" href="https://fonts.bunny.net"><link href="https://fonts.bunny.net/css?family=manrope:400,500,600,700&display=swap" rel="stylesheet"><style>
body{margin:0;padding:24px;font-family:Manrope,ui-sans-serif,system-ui,sans-serif;color:#18181b;background:#fff}
img{max-width:100%;height:auto}
${css}
</style></head><body>${body}</body></html>`;
});
</script>

<template>
    <div class="flex h-full flex-col">
        <div v-if="warnings?.length" class="border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            {{ warnings.length }} preview warning(s). Check renderer diagnostics.
        </div>
        <div class="flex flex-1 justify-center overflow-auto bg-muted/30 p-6">
            <div
                class="min-h-[480px] w-full overflow-hidden rounded-xl border border-sidebar-border/70 bg-white shadow-sm"
                :style="width ? { maxWidth: `${width}px` } : { maxWidth: '1100px' }"
            >
                <div v-if="error && !html" class="p-4 text-sm text-destructive">{{ error }}</div>
                <div v-else class="relative">
                    <div
                        v-if="loading"
                        class="absolute inset-x-0 top-0 z-10 border-b border-sidebar-border/70 bg-background/90 px-3 py-1.5 text-xs text-muted-foreground"
                    >
                        Updating preview…
                    </div>
                    <div v-if="error" class="border-b border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive">
                        {{ error }}
                    </div>
                    <iframe class="h-[70vh] w-full border-0" title="Builder preview" sandbox="" :srcdoc="srcdoc" />
                    <div v-if="!html && loading" class="space-y-2 p-4">
                        <Skeleton class="h-8 w-1/2" />
                        <Skeleton class="h-40 w-full" />
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
