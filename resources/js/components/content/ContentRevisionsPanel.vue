<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/api';
import { getRevision, listRevisions, restoreRevision } from '@/lib/content-api';
import { formatDateTime } from '@/lib/datetime';
import { notifyApiError } from '@/shared/notifications';
import type { ContentItem, ContentRevision } from '@/types/content';
import { onMounted, ref, watch } from 'vue';

const props = defineProps<{
    contentId: string;
    canRestore?: boolean;
    /** Render without the outer card/title (the parent supplies its own section chrome). */
    bare?: boolean;
}>();

const emit = defineEmits<{
    restored: [content: ContentItem];
}>();

const revisions = ref<ContentRevision[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const busy = ref(false);

const inspecting = ref<ContentRevision | null>(null);
const inspectOpen = ref(false);

async function load() {
    loading.value = true;
    error.value = null;
    try {
        const result = await listRevisions(props.contentId, { per_page: 50 });
        revisions.value = result.items;
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to load revisions.';
    } finally {
        loading.value = false;
    }
}

async function inspect(revisionNumber: number) {
    busy.value = true;
    error.value = null;
    try {
        inspecting.value = await getRevision(props.contentId, revisionNumber);
        inspectOpen.value = true;
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to load revision.';
        notifyApiError(err, { fallback: 'Unable to load revision.', dedupeKey: 'content-revision-inspect' });
    } finally {
        busy.value = false;
    }
}

async function restore(revisionNumber: number) {
    if (!window.confirm('Restore this revision? A new revision will be created with the restored content. History is not deleted.')) {
        return;
    }

    busy.value = true;
    error.value = null;
    try {
        const content = await restoreRevision(props.contentId, revisionNumber);
        emit('restored', content);
        inspectOpen.value = false;
        await load();
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to restore revision.';
        notifyApiError(err, { fallback: 'Unable to restore revision.', dedupeKey: 'content-revision-restore' });
    } finally {
        busy.value = false;
    }
}

onMounted(load);
watch(() => props.contentId, load);
</script>

<template>
    <section :class="bare ? 'space-y-4' : 'space-y-4 rounded-xl border border-sidebar-border/70 bg-card p-4 dark:border-sidebar-border'">
        <div v-if="!bare" class="space-y-1">
            <h3 class="text-sm font-semibold">Revision history</h3>
            <p class="text-sm text-muted-foreground">Restoring a revision creates a new revision. Earlier history is kept.</p>
        </div>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

        <div v-if="loading" class="space-y-2">
            <Skeleton class="h-10 w-full" />
            <Skeleton class="h-10 w-full" />
        </div>

        <ul v-else-if="revisions.length" class="divide-y divide-border rounded-lg border">
            <li
                v-for="revision in revisions"
                :key="revision.revision_number"
                class="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
                <div class="min-w-0">
                    <p class="text-sm font-medium">Revision {{ revision.revision_number }}</p>
                    <p class="text-xs text-muted-foreground">
                        {{ formatDateTime(revision.created_at) }}
                        <span v-if="revision.created_by?.name"> · {{ revision.created_by.name }}</span>
                        <span v-if="revision.note"> · {{ revision.note }}</span>
                    </p>
                </div>
                <div class="flex shrink-0 gap-2">
                    <Button type="button" variant="outline" size="sm" :disabled="busy" @click="inspect(revision.revision_number)"> Inspect </Button>
                    <Button v-if="canRestore" type="button" variant="secondary" size="sm" :disabled="busy" @click="restore(revision.revision_number)">
                        Restore
                    </Button>
                </div>
            </li>
        </ul>

        <p v-else class="text-sm text-muted-foreground">No revisions yet.</p>
    </section>

    <Dialog v-model:open="inspectOpen">
        <DialogContent class="max-h-[85vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
                <DialogTitle> Revision {{ inspecting?.revision_number }} </DialogTitle>
                <DialogDescription>
                    Snapshot from {{ formatDateTime(inspecting?.created_at) }}. Restoring creates a new revision rather than deleting history.
                </DialogDescription>
            </DialogHeader>

            <pre class="overflow-x-auto rounded-md bg-muted p-3 text-xs">{{ JSON.stringify(inspecting?.snapshot ?? {}, null, 2) }}</pre>

            <DialogFooter>
                <Button type="button" variant="outline" @click="inspectOpen = false">Close</Button>
                <Button v-if="canRestore && inspecting" type="button" :disabled="busy" @click="restore(inspecting.revision_number)">
                    Restore this revision
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
