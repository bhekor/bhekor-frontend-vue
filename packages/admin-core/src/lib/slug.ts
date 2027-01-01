/**
 * Normalize toward a URL-safe slug while typing (keeps a trailing hyphen).
 */
export function slugifyInput(value: string): string {
    return value
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-{2,}/g, '-')
        .replace(/^-+/, '')
        .slice(0, 255);
}

/**
 * Generate a finalized URL-safe slug (no leading/trailing hyphens).
 */
export function slugify(value: string): string {
    return slugifyInput(value).replace(/-+$/g, '');
}
