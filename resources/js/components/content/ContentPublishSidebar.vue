<script setup lang="ts">
import ContentStatusLabel from '@/components/content/ContentStatusLabel.vue';
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/datetime';
import type { ContentStatus } from '@/types/content';
import { computed, ref, watch } from 'vue';

const props = defineProps<{
    status: ContentStatus | string;
    authorName?: string | null;
    updatedAt?: string | null;
    publishedAt?: string | null;
    scheduledPublishAt?: string | null;
    isNew?: boolean;
    saving?: boolean;
    canUpdate?: boolean;
    canSubmitForReview?: boolean;
    canReview?: boolean;
    canPublish?: boolean;
    canSchedule?: boolean;
    canUnpublish?: boolean;
    canArchive?: boolean;
    canDelete?: boolean;
    errors?: Record<string, string>;
}>();

const emit = defineEmits<{
    save: [];
    submitForReview: [note?: string];
    rejectReview: [note?: string];
    publish: [];
    schedule: [iso: string];
    unpublish: [];
    archive: [];
    restoreArchived: [];
    delete: [];
}>();

const scheduleLocal = ref(toDateTimeLocalValue(props.scheduledPublishAt));
const note = ref('');

watch(
    () => props.scheduledPublishAt,
    (value) => {
        scheduleLocal.value = toDateTimeLocalValue(value);
    },
);

const scheduleIso = computed(() => fromDateTimeLocalValue(scheduleLocal.value));

const primaryLabel = computed(() => {
    if (props.isNew) {
        return 'Save draft';
    }
    return 'Save draft';
});

const showSubmit = computed(() => !props.isNew && props.canSubmitForReview && props.status === 'draft');
const showReject = computed(() => !props.isNew && props.canReview && props.status === 'pending_review');
const showPublish = computed(
    () => !props.isNew && props.canPublish && (props.status === 'draft' || props.status === 'pending_review' || props.status === 'scheduled'),
);
const showSchedule = computed(
    () =>
        !props.isNew &&
        props.canSchedule &&
        (props.status === 'draft' || props.status === 'pending_review' || props.status === 'scheduled' || props.status === 'published'),
);
const showUnpublish = computed(() => !props.isNew && props.canUnpublish && (props.status === 'published' || props.status === 'scheduled'));
const showArchive = computed(() => !props.isNew && props.canArchive && props.status !== 'archived');
const showRestoreArchived = computed(() => !props.isNew && props.canArchive && props.status === 'archived');
</script>

<template>
    <aside class="space-y-6 rounded-xl border border-sidebar-border/70 bg-card p-4 dark:border-sidebar-border">
        <div class="space-y-1">
            <h3 class="text-sm font-semibold">Publishing</h3>
            <p class="text-sm text-muted-foreground">Editorial status and workflow actions.</p>
        </div>

        <div class="space-y-3 text-sm">
            <div class="flex items-center justify-between gap-3">
                <span class="text-muted-foreground">Status</span>
                <ContentStatusLabel :status="status" />
            </div>
            <div class="flex items-center justify-between gap-3">
                <span class="text-muted-foreground">Author</span>
                <span class="truncate font-medium">{{ authorName || '—' }}</span>
            </div>
            <div class="flex items-center justify-between gap-3">
                <span class="text-muted-foreground">Updated</span>
                <span class="truncate">{{ updatedAt || '—' }}</span>
            </div>
            <div class="flex items-center justify-between gap-3">
                <span class="text-muted-foreground">Published</span>
                <span class="truncate">{{ publishedAt || '—' }}</span>
            </div>
            <div v-if="scheduledPublishAt" class="flex items-center justify-between gap-3">
                <span class="text-muted-foreground">Scheduled</span>
                <span class="truncate">{{ scheduledPublishAt }}</span>
            </div>
        </div>

        <div class="grid gap-2">
            <Label for="workflow-note">Editorial note (optional)</Label>
            <Textarea id="workflow-note" v-model="note" :rows="2" :disabled="saving" placeholder="Reason or note for reviewers" />
        </div>

        <div v-if="showSchedule" class="grid gap-2">
            <Label for="schedule-at">Schedule for</Label>
            <Input id="schedule-at" v-model="scheduleLocal" type="datetime-local" :disabled="saving || !canSchedule" />
            <InputError :message="errors?.scheduled_publish_at" />
            <Button
                type="button"
                variant="outline"
                class="w-full"
                :disabled="saving || !canSchedule || !scheduleIso"
                @click="scheduleIso && emit('schedule', scheduleIso)"
            >
                Schedule publication
            </Button>
        </div>

        <div class="flex flex-col gap-2">
            <Button type="button" class="w-full" :disabled="saving || !canUpdate" @click="emit('save')">
                {{ saving ? 'Saving…' : primaryLabel }}
            </Button>

            <Button
                v-if="showSubmit"
                type="button"
                variant="secondary"
                class="w-full"
                :disabled="saving"
                @click="emit('submitForReview', note || undefined)"
            >
                Submit for review
            </Button>

            <Button
                v-if="showReject"
                type="button"
                variant="outline"
                class="w-full"
                :disabled="saving"
                @click="emit('rejectReview', note || undefined)"
            >
                Reject review
            </Button>

            <Button v-if="showPublish" type="button" variant="secondary" class="w-full" :disabled="saving" @click="emit('publish')">
                Publish now
            </Button>

            <Button v-if="showUnpublish" type="button" variant="outline" class="w-full" :disabled="saving" @click="emit('unpublish')">
                Unpublish
            </Button>

            <Button v-if="showArchive" type="button" variant="outline" class="w-full" :disabled="saving" @click="emit('archive')"> Archive </Button>

            <Button v-if="showRestoreArchived" type="button" variant="secondary" class="w-full" :disabled="saving" @click="emit('restoreArchived')">
                Restore to draft
            </Button>

            <Button v-if="!isNew && canDelete" type="button" variant="destructive" class="w-full" :disabled="saving" @click="emit('delete')">
                Delete
            </Button>
        </div>
    </aside>
</template>
