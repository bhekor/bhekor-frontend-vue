<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import MediaPicker from '@/components/media/MediaPicker.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { mediaFileUrl } from '@/lib/media-api';
import type { ContentMediaAssociation } from '@/types/media';
import type { SeoMetadata } from '@/types/seo';
import {
    Check,
    Eye,
    FolderOpen,
    ImageIcon,
    Info,
    Lightbulb,
    Link2,
    Search,
    Share2,
    Tag,
} from 'lucide-vue-next';
import { computed, ref } from 'vue';

const props = defineProps<{
    modelValue: SeoMetadata;
    contentTitle: string;
    contentExcerpt: string;
    siteName?: string;
    siteHost?: string;
    permalinkPath?: string;
    disabled?: boolean;
    errors?: Record<string, string>;
    /** Render without the outer card/title (the parent supplies its own section chrome). */
    bare?: boolean;
}>();

const emit = defineEmits<{
    'update:modelValue': [value: SeoMetadata];
}>();

const pickerOpen = ref(false);

function patch(partial: Partial<SeoMetadata>) {
    emit('update:modelValue', { ...props.modelValue, ...partial });
}

const previewTitle = computed(() => {
    const override = props.modelValue.title?.trim();
    if (override) return override;
    return props.contentTitle.trim() || 'Untitled';
});

const previewDescription = computed(() => {
    const override = props.modelValue.description?.trim();
    if (override) return override;
    return (
        props.contentExcerpt.trim() ||
        'A short description of your content will appear here in search results...'
    );
});

const socialTitle = computed(() => props.modelValue.og_title?.trim() || previewTitle.value);
const socialDescription = computed(() => {
    const override = props.modelValue.og_description?.trim();
    if (override) return override;
    return (
        props.modelValue.description?.trim() ||
        props.contentExcerpt.trim() ||
        'A short description of your content will appear here...'
    );
});

const indexable = computed(() => props.modelValue.robots_index !== false);
const followable = computed(() => props.modelValue.robots_follow !== false);

const titleLength = computed(() => (props.modelValue.title ?? '').length);
const descriptionLength = computed(() => (props.modelValue.description ?? '').length);

const siteHostLabel = computed(() => {
    if (props.siteHost?.trim()) return props.siteHost.trim();
    return 'yourwebsite.com';
});

const slugLabel = computed(() => {
    const path = props.permalinkPath?.replace(/^\//, '') || '';
    const segment = path.split('/').filter(Boolean).pop();
    return segment || (props.contentTitle.trim() ? props.contentTitle.trim().toLowerCase().replace(/\s+/g, '-') : 'untitled');
});

const searchPath = computed(() => `${siteHostLabel.value} › ${slugLabel.value}`);

const socialImageUrl = computed(() =>
    props.modelValue.og_image_media_id ? mediaFileUrl(props.modelValue.og_image_media_id) : null,
);

const selectedMedia = computed<ContentMediaAssociation[]>(() =>
    props.modelValue.og_image_media_id
        ? [
              {
                  id: props.modelValue.og_image_media_id,
                  role: 'attachment',
                  sort_order: 0,
              },
          ]
        : [],
);

type Suggestion = { id: string; label: string; done: boolean };

const suggestions = computed<Suggestion[]>(() => {
    const title = props.modelValue.title?.trim() || '';
    const description = props.modelValue.description?.trim() || '';
    const keyword = props.modelValue.focus_keyword?.trim() || '';
    return [
        {
            id: 'title',
            label: 'Add an SEO title (50 – 60 characters).',
            done: title.length >= 50 && title.length <= 60,
        },
        {
            id: 'description',
            label: 'Write a meta description (120 – 160 characters).',
            done: description.length >= 120 && description.length <= 160,
        },
        {
            id: 'keyword',
            label: 'Set a focus keyword for better relevance.',
            done: keyword.length > 0,
        },
        {
            id: 'image',
            label: 'Add a social sharing image (1200 x 630 px) for richer previews.',
            done: !!props.modelValue.og_image_media_id,
        },
    ];
});

function onMediaConfirm(items: ContentMediaAssociation[]) {
    const item = items[0];
    patch({ og_image_media_id: item?.id ?? null });
    pickerOpen.value = false;
}

function clearSocialImage() {
    patch({ og_image_media_id: null });
}
</script>

<template>
    <section :class="bare ? 'space-y-5' : 'space-y-5 rounded-[13px] bg-white p-5 shadow-[0_1px_3px_rgba(42,33,72,0.05)] ring-1 ring-[#ebe7f2]/80'">
        <div v-if="!bare">
            <h2 class="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">SEO & Sharing</h2>
            <p class="mt-1 text-[13px] text-[#6F6A80]">
                Control how this content appears in search results and when shared on social networks.
            </p>
        </div>

        <div class="grid items-start gap-5 xl:grid-cols-2">
            <div class="space-y-5">
                <div class="overflow-hidden rounded-[14px] bg-[#faf9fd]">
                    <header class="flex items-center gap-2.5 px-5 pb-1 pt-5">
                        <span class="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                            <Search class="size-4" />
                        </span>
                        <h3 class="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">Search Engine (SEO)</h3>
                    </header>

                    <div class="space-y-4 px-5 py-5">
                        <div class="grid gap-2">
                            <div class="flex items-center justify-between gap-3">
                                <Label for="seo-title" class="text-[13px] font-semibold text-[#3A3550]">SEO Title</Label>
                                <span
                                    class="text-[12px] font-medium tabular-nums"
                                    :class="titleLength > 60 ? 'text-amber-600' : 'text-[#655F76]'"
                                >
                                    {{ titleLength }}/60
                                </span>
                            </div>
                            <Input
                                id="seo-title"
                                :model-value="modelValue.title ?? ''"
                                class="h-11 rounded-[10px] border-[#ebe7f2] bg-white"
                                :disabled="disabled"
                                placeholder="Default to content title"
                                @update:model-value="patch({ title: String($event || '') || null })"
                            />
                            <p class="text-[12px] text-[#655F76]">Recommended: 50 – 60 characters</p>
                            <InputError :message="errors?.['seo.title']" />
                        </div>

                        <div class="grid gap-2">
                            <div class="flex items-center justify-between gap-3">
                                <Label for="seo-description" class="text-[13px] font-semibold text-[#3A3550]">Meta Description</Label>
                                <span
                                    class="text-[12px] font-medium tabular-nums"
                                    :class="descriptionLength > 160 ? 'text-amber-600' : 'text-[#655F76]'"
                                >
                                    {{ descriptionLength }}/160
                                </span>
                            </div>
                            <Textarea
                                id="seo-description"
                                :model-value="modelValue.description ?? ''"
                                class="min-h-[96px] rounded-[10px] border-[#ebe7f2] bg-white"
                                :disabled="disabled"
                                :rows="3"
                                placeholder="Enter a short description for search results..."
                                @update:model-value="patch({ description: String($event || '') || null })"
                            />
                            <p class="text-[12px] text-[#655F76]">Recommended: 120 – 160 characters</p>
                            <InputError :message="errors?.['seo.description']" />
                        </div>

                        <div class="grid gap-2">
                            <Label for="seo-canonical" class="text-[13px] font-semibold text-[#3A3550]">Canonical URL</Label>
                            <div class="relative">
                                <Link2 class="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#655F76]" />
                                <Input
                                    id="seo-canonical"
                                    :model-value="modelValue.canonical_url ?? ''"
                                    class="h-11 rounded-[10px] border-[#ebe7f2] bg-white pl-10"
                                    :disabled="disabled"
                                    placeholder="https://example.com/original-url"
                                    @update:model-value="patch({ canonical_url: String($event || '') || null })"
                                />
                            </div>
                            <InputError :message="errors?.['seo.canonical_url']" />
                        </div>

                        <div class="flex flex-wrap gap-x-6 gap-y-3 rounded-[10px] bg-white/70 px-3.5 py-3">
                            <label class="flex items-center gap-2.5 text-[13px] font-medium text-[#3A3550]">
                                <Checkbox
                                    aria-label="Allow indexing" :checked="indexable"
                                    :disabled="disabled"
                                    @update:checked="patch({ robots_index: $event === true ? null : false })"
                                />
                                Allow indexing (search engines can find this page)
                            </label>
                            <label class="flex items-center gap-2.5 text-[13px] font-medium text-[#3A3550]">
                                <Checkbox
                                    aria-label="Allow following links" :checked="followable"
                                    :disabled="disabled"
                                    @update:checked="patch({ robots_follow: $event === true ? null : false })"
                                />
                                Follow links on this page
                            </label>
                        </div>

                        <div class="grid gap-2">
                            <div class="flex items-center gap-1.5">
                                <Label for="seo-focus-keyword" class="text-[13px] font-semibold text-[#3A3550]">Focus Keyword</Label>
                                <span
                                    class="inline-flex text-[#655F76]"
                                    title="The primary keyword you want this page to rank for in search results."
                                >
                                    <Info class="size-3.5" />
                                </span>
                            </div>
                            <div class="relative">
                                <Tag class="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#655F76]" />
                                <Input
                                    id="seo-focus-keyword"
                                    :model-value="modelValue.focus_keyword ?? ''"
                                    class="h-11 rounded-[10px] border-[#ebe7f2] bg-white pl-10"
                                    :disabled="disabled"
                                    placeholder="Enter your target keyword..."
                                    @update:model-value="patch({ focus_keyword: String($event || '') || null })"
                                />
                            </div>
                            <InputError :message="errors?.['seo.focus_keyword']" />
                        </div>

                        <div class="grid gap-2">
                            <Label for="seo-additional-meta" class="text-[13px] font-semibold text-[#3A3550]">Additional Meta Tags</Label>
                            <Input
                                id="seo-additional-meta"
                                :model-value="modelValue.additional_meta_tags ?? ''"
                                class="h-11 rounded-[10px] border-[#ebe7f2] bg-white"
                                :disabled="disabled"
                                placeholder="Optional custom tags"
                                @update:model-value="patch({ additional_meta_tags: String($event || '') || null })"
                            />
                            <InputError :message="errors?.['seo.additional_meta_tags']" />
                        </div>
                    </div>
                </div>

                <div class="overflow-hidden rounded-[14px] bg-[#faf9fd]">
                    <header class="flex items-center gap-2.5 px-5 pb-1 pt-5">
                        <span class="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                            <Share2 class="size-4" />
                        </span>
                        <h3 class="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">Social Sharing</h3>
                    </header>

                    <div class="space-y-3 px-5 py-5">
                        <Label class="text-[13px] font-semibold text-[#3A3550]">Social Sharing Image</Label>
                        <div class="flex items-center gap-4 rounded-[12px] bg-white p-3.5">
                            <div
                                class="flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[#f0e7ff] text-[#7C3AED]"
                            >
                                <img
                                    v-if="socialImageUrl"
                                    :src="socialImageUrl"
                                    alt="Social sharing"
                                    class="size-full object-cover"
                                />
                                <ImageIcon v-else class="size-7" />
                            </div>
                            <div class="min-w-0 flex-1 space-y-2">
                                <div class="flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        class="h-9 rounded-[10px] border-[#e8e4f0] bg-[#faf9fd] px-3.5 text-[13px]"
                                        :disabled="disabled"
                                        @click="pickerOpen = true"
                                    >
                                        <FolderOpen class="size-4" />
                                        Select Media
                                    </Button>
                                    <Button
                                        v-if="modelValue.og_image_media_id"
                                        type="button"
                                        variant="ghost"
                                        class="h-9 rounded-[10px] px-3 text-[13px]"
                                        :disabled="disabled"
                                        @click="clearSocialImage"
                                    >
                                        Remove
                                    </Button>
                                </div>
                                <p class="text-[12px] leading-5 text-[#655F76]">
                                    The image shown when this content is shared on social media.
                                </p>
                            </div>
                        </div>
                        <InputError :message="errors?.['seo.og_image_media_id']" />
                    </div>
                </div>
            </div>

            <div class="space-y-5">
                <div class="overflow-hidden rounded-[14px] bg-[#faf9fd]">
                    <header class="flex items-center gap-2.5 px-5 pb-1 pt-5">
                        <span class="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                            <Eye class="size-4" />
                        </span>
                        <h3 class="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">Preview</h3>
                    </header>

                    <div class="space-y-5 px-5 py-5">
                        <div class="space-y-1.5">
                            <p class="truncate text-[12px] text-[#5f6368]">{{ searchPath }}</p>
                            <p class="truncate text-[18px] font-medium leading-snug text-[#1a0dab]">{{ previewTitle }}</p>
                            <p class="line-clamp-2 text-[13px] leading-5 text-[#4d5156]">{{ previewDescription }}</p>
                        </div>

                        <div class="overflow-hidden rounded-[12px] bg-white shadow-[0_2px_10px_rgba(42,33,72,0.06)]">
                            <div class="relative h-[140px] overflow-hidden bg-gradient-to-br from-[#c4b5fd] via-[#a78bfa] to-[#7c3aed]">
                                <img
                                    v-if="socialImageUrl"
                                    :src="socialImageUrl"
                                    alt=""
                                    class="absolute inset-0 size-full object-cover"
                                />
                                <svg
                                    v-else
                                    class="absolute inset-0 size-full opacity-40"
                                    viewBox="0 0 400 200"
                                    preserveAspectRatio="xMidYMid slice"
                                    aria-hidden="true"
                                >
                                    <defs>
                                        <linearGradient id="seo-social-sky" x1="0" y1="0" x2="1" y2="1">
                                            <stop offset="0%" stop-color="#ddd6fe" />
                                            <stop offset="100%" stop-color="#8b5cf6" />
                                        </linearGradient>
                                    </defs>
                                    <rect width="400" height="200" fill="url(#seo-social-sky)" />
                                    <path d="M0 140 L80 90 L140 120 L220 70 L300 110 L400 60 L400 200 L0 200 Z" fill="#6d28d9" opacity="0.55" />
                                    <path d="M0 160 L100 120 L180 145 L280 95 L400 130 L400 200 L0 200 Z" fill="#4c1d95" opacity="0.45" />
                                </svg>
                            </div>
                            <div class="space-y-1 px-4 py-3.5">
                                <p class="truncate text-[14px] font-bold text-[#1B1730]">{{ socialTitle }}</p>
                                <p class="line-clamp-2 text-[12px] leading-5 text-[#6F6A80]">{{ socialDescription }}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="overflow-hidden rounded-[14px] bg-[#faf9fd]">
                    <header class="flex items-center gap-2.5 px-5 pb-1 pt-5">
                        <span class="flex size-8 items-center justify-center rounded-[10px] bg-[#f3ecff] text-[#7C3AED]">
                            <Lightbulb class="size-4" />
                        </span>
                        <h3 class="text-[15px] font-bold tracking-[-0.01em] text-[#1B1730]">SEO Suggestions</h3>
                    </header>

                    <ul class="space-y-3 px-5 py-5">
                        <li v-for="item in suggestions" :key="item.id" class="flex items-start gap-3">
                            <span
                                class="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full"
                                :class="item.done ? 'bg-[#7C3AED] text-white' : 'bg-[#ebe7f2] text-transparent'"
                            >
                                <Check class="size-3" stroke-width="3" />
                            </span>
                            <span class="text-[13px] leading-5" :class="item.done ? 'text-[#3A3550]' : 'text-[#6F6A80]'">
                                {{ item.label }}
                            </span>
                        </li>
                    </ul>
                </div>
            </div>
        </div>

        <MediaPicker
            :open="pickerOpen"
            :multiple="false"
            :selected="selectedMedia"
            @update:open="pickerOpen = $event"
            @confirm="onMediaConfirm"
        />
    </section>
</template>
