/**
 * Shared SEO metadata contracts for content, taxonomies, and terms.
 */

export interface SeoMetadata {
    title: string | null;
    description: string | null;
    canonical_url: string | null;
    robots_index: boolean | null;
    robots_follow: boolean | null;
    focus_keyword: string | null;
    additional_meta_tags: string | null;
    og_title: string | null;
    og_description: string | null;
    og_image_media_id: string | null;
}

export interface ContentTypeSeoDefaults {
    title_template: string | null;
    default_description: string | null;
    default_robots_index: boolean | null;
    default_robots_follow: boolean | null;
}

export function emptySeoMetadata(): SeoMetadata {
    return {
        title: null,
        description: null,
        canonical_url: null,
        robots_index: null,
        robots_follow: null,
        focus_keyword: null,
        additional_meta_tags: null,
        og_title: null,
        og_description: null,
        og_image_media_id: null,
    };
}

export function normalizeSeoMetadata(raw?: Partial<SeoMetadata> | null): SeoMetadata {
    const base = emptySeoMetadata();
    if (!raw) {
        return base;
    }
    return {
        title: raw.title ?? null,
        description: raw.description ?? null,
        canonical_url: raw.canonical_url ?? null,
        robots_index: raw.robots_index ?? null,
        robots_follow: raw.robots_follow ?? null,
        focus_keyword: raw.focus_keyword ?? null,
        additional_meta_tags: raw.additional_meta_tags ?? null,
        og_title: raw.og_title ?? null,
        og_description: raw.og_description ?? null,
        og_image_media_id: raw.og_image_media_id ?? null,
    };
}
