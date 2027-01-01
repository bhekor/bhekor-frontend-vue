/**
 * CMS admin path helpers (configurable segment, default "console").
 */

let cachedAdminPath = 'console';

export function setAdminPath(path: string): void {
    const normalized = path.replace(/^\/+|\/+$/g, '').toLowerCase();
    cachedAdminPath = normalized || 'console';
}

export function getAdminPath(): string {
    return cachedAdminPath;
}

/**
 * Build an admin-console URL from a path relative to the admin root.
 * Examples: adminUrl('/dashboard') → /console/dashboard
 */
export function adminUrl(path = ''): string {
    const clean = path.replace(/^\/+/, '');
    const base = `/${cachedAdminPath}`;

    return clean === '' ? base : `${base}/${clean}`;
}

/**
 * Strip the admin prefix from a full path/URL pathname for active-state checks.
 */
export function stripAdminPath(url: string): string {
    const pathOnly = url.startsWith('http') ? new URL(url).pathname : (url.split('?')[0] ?? url);
    const prefix = `/${cachedAdminPath}`;

    if (pathOnly === prefix) {
        return '/';
    }

    if (pathOnly.startsWith(`${prefix}/`)) {
        return pathOnly.slice(prefix.length) || '/';
    }

    return pathOnly;
}
