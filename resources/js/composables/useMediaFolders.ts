import { computed, ref, type Ref } from 'vue';
import type { MediaCategoryCounts, MediaItem } from '@/types/media';

export type MediaFolderInfo = { name: string; count: number };

export const MEDIA_FOLDER_LIST_KEY = 'bhekor.cms.media.folders';
export const MEDIA_FOLDER_MAP_KEY = 'bhekor.cms.media.folderMap';
export const MEDIA_DEFAULT_FOLDERS = [
    'All Files',
    'Uncategorized',
    'Website',
    'Blog',
    'Pages',
    'Themes',
    'Uploads',
    'Temp',
    'Trash',
] as const;

export function loadMediaFolderNames(): string[] {
    try {
        const raw = localStorage.getItem(MEDIA_FOLDER_LIST_KEY);
        if (!raw) {
            return [...MEDIA_DEFAULT_FOLDERS];
        }
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) {
            return [...MEDIA_DEFAULT_FOLDERS];
        }
        const names = parsed.map(String).filter(Boolean);
        const merged: string[] = [...MEDIA_DEFAULT_FOLDERS];
        names.forEach((name) => {
            if (!merged.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
                merged.splice(merged.length - 1, 0, name);
            }
        });
        return merged;
    } catch {
        return [...MEDIA_DEFAULT_FOLDERS];
    }
}

export function loadMediaFolderMap(): Record<string, string> {
    try {
        const raw = localStorage.getItem(MEDIA_FOLDER_MAP_KEY);
        if (!raw) {
            return {};
        }
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== 'object') {
            return {};
        }
        return parsed as Record<string, string>;
    } catch {
        return {};
    }
}

/**
 * Client-side folder assignments shared with the Media Library admin screen
 * (localStorage). Trash is API-backed via `deleted=1`; named folders are local only.
 */
export function useMediaFolders(options: {
    categoryCounts: Ref<MediaCategoryCounts>;
    total: Ref<number>;
}) {
    const folderMap = ref<Record<string, string>>(loadMediaFolderMap());
    const folders = ref<MediaFolderInfo[]>(loadMediaFolderNames().map((name) => ({ name, count: 0 })));
    const activeFolder = ref('All Files');

    const assignableFolderNames = computed(() =>
        folders.value.map((folder) => folder.name).filter((name) => !['All Files', 'Trash'].includes(name)),
    );

    function persistFolders() {
        const defaults = new Set<string>(MEDIA_DEFAULT_FOLDERS);
        const custom = folders.value.map((folder) => folder.name).filter((name) => !defaults.has(name));
        localStorage.setItem(
            MEDIA_FOLDER_LIST_KEY,
            JSON.stringify([...MEDIA_DEFAULT_FOLDERS.slice(0, -1), ...custom, 'Trash']),
        );
    }

    function persistFolderMap() {
        localStorage.setItem(MEDIA_FOLDER_MAP_KEY, JSON.stringify(folderMap.value));
    }

    function refreshFolderCounts() {
        const counts: Record<string, number> = {};
        folders.value.forEach((folder) => {
            counts[folder.name] = 0;
        });

        const all = options.categoryCounts.value.all ?? options.total.value;
        const trash = options.categoryCounts.value.trash ?? 0;
        counts['All Files'] = all;
        counts.Trash = trash;

        let assigned = 0;
        Object.values(folderMap.value).forEach((folderName) => {
            if (!folderName || folderName === 'Uncategorized') {
                return;
            }
            counts[folderName] = (counts[folderName] ?? 0) + 1;
            assigned += 1;
        });
        counts.Uncategorized = Math.max(0, all - assigned);

        folders.value = folders.value.map((folder) => ({
            ...folder,
            count: counts[folder.name] ?? 0,
        }));
    }

    function folderFor(item: MediaItem): string {
        return folderMap.value[item.id] || 'Uncategorized';
    }

    function filterItemsByFolder(items: MediaItem[]): MediaItem[] {
        if (activeFolder.value === 'Trash' || activeFolder.value === 'All Files') {
            return items;
        }
        if (activeFolder.value === 'Uncategorized') {
            return items.filter((item) => folderFor(item) === 'Uncategorized');
        }
        return items.filter((item) => folderFor(item) === activeFolder.value);
    }

    function createFolder(name: string): string | null {
        const trimmed = name.trim();
        if (!trimmed) {
            return 'Folder name is required.';
        }
        if (folders.value.some((folder) => folder.name.toLowerCase() === trimmed.toLowerCase())) {
            return 'A folder with that name already exists.';
        }
        folders.value.splice(folders.value.length - 1, 0, { name: trimmed, count: 0 });
        persistFolders();
        refreshFolderCounts();
        return null;
    }

    function assignFolder(mediaId: string, folderName: string) {
        if (folderName === 'Uncategorized' || folderName === 'All Files' || folderName === 'Trash') {
            const next = { ...folderMap.value };
            delete next[mediaId];
            folderMap.value = next;
        } else {
            folderMap.value = { ...folderMap.value, [mediaId]: folderName };
        }
        persistFolderMap();
        refreshFolderCounts();
    }

    function assignMany(mediaIds: string[], folderName: string) {
        mediaIds.forEach((id) => assignFolder(id, folderName));
    }

    return {
        folders,
        folderMap,
        activeFolder,
        assignableFolderNames,
        refreshFolderCounts,
        folderFor,
        filterItemsByFolder,
        createFolder,
        assignFolder,
        assignMany,
        persistFolders,
        persistFolderMap,
    };
}
