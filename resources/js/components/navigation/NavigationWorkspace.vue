<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import AddMenuItemsPanel from '@/components/navigation/AddMenuItemsPanel.vue';
import MenuEditorTree from '@/components/navigation/MenuEditorTree.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import {
    assignMenuLocation,
    createMenu,
    createMenuItem,
    deleteMenu,
    deleteMenuItem,
    getMenu,
    listMenuLocations,
    listMenus,
    reorderMenuItems,
    unassignMenuLocation,
    updateMenu,
    updateMenuItem,
} from '@/lib/navigation-api';
import { slugify } from '@/lib/slug';
import type {
    CreateMenuItemPayload,
    MenuItemNode,
    MenuLocationAssignment,
    NavigationMenu,
    ReorderMenuItemRow,
} from '@/types/navigation';
import { Head } from '@inertiajs/vue3';
import { ArrowDownToLine, ArrowUpFromLine, Info, Plus, Save, Settings, SlidersHorizontal, Trash2 } from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';

type WorkspaceTab = 'menus' | 'locations' | 'settings';

interface MenuOptionsState {
    autoAddPages: boolean;
    openInNewTab: boolean;
    relNofollow: boolean;
}

const props = defineProps<{
    initialMenuId?: string;
}>();


const {
    canViewNavigation,
    canCreateNavigation,
    canUpdateNavigation,
    canDeleteNavigation,
    canManageNavigationItems,
} = useCmsPermissions();

const activeTab = ref<WorkspaceTab>('menus');
const menus = ref<NavigationMenu[]>([]);
const locations = ref<MenuLocationAssignment[]>([]);
const selectedMenuId = ref<string>(props.initialMenuId ?? '');
const currentMenu = ref<NavigationMenu | null>(null);

const loading = ref(true);
const loadingMenu = ref(false);
const saving = ref(false);
const addingItems = ref(false);
const assigningLocation = ref(false);
const deleting = ref(false);
const forbidden = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);

// Draft editing state for the active menu
const draftName = ref('');
const draftTree = ref<MenuItemNode[]>([]);
const draftLocations = ref<string[]>([]);
const menuOptions = ref<MenuOptionsState>({
    autoAddPages: false,
    openInNewTab: false,
    relNofollow: false,
});
const savedMenuOptions = ref<MenuOptionsState>({
    autoAddPages: false,
    openInNewTab: false,
    relNofollow: false,
});

// Tree interaction state
const expandedItemIds = ref<string[]>([]);
const bulkMode = ref(false);
const selectedItemIds = ref<string[]>([]);
const draggedId = ref<string | null>(null);
const dropHint = ref<{ targetId: string; position: 'before' | 'after' | 'child' } | null>(null);

// Modals & import/export
const createDialogOpen = ref(false);
const manageDialogOpen = ref(false);
const creatingMenu = ref(false);
const createFieldErrors = ref<Record<string, string>>({});
const createKeyManual = ref(false);
const createForm = ref({
    name: '',
    key: '',
    description: '',
    location: '',
    is_enabled: true,
});

const settingsForm = ref({
    name: '',
    description: '',
    is_enabled: true,
});
const savingSettings = ref(false);

const importInput = ref<HTMLInputElement | null>(null);

const confirmDialog = ref<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
}>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Confirm',
    onConfirm: async () => {},
});

const canonicalLocations = [
    { key: 'primary', label: 'Primary Menu (Header)' },
    { key: 'secondary', label: 'Secondary Menu' },
    { key: 'footer', label: 'Footer Menu' },
    { key: 'mobile', label: 'Mobile Menu' },
] as const;

function cloneTree(nodes: MenuItemNode[]): MenuItemNode[] {
    return nodes.map((node) => ({
        ...node,
        children: node.children ? cloneTree(node.children) : [],
    }));
}

function flattenTree(nodes: MenuItemNode[]): MenuItemNode[] {
    const out: MenuItemNode[] = [];
    for (const node of nodes) {
        out.push(node);
        if (node.children?.length) {
            out.push(...flattenTree(node.children));
        }
    }
    return out;
}

function toReorderPayload(nodes: MenuItemNode[], parentId: string | null = null): ReorderMenuItemRow[] {
    const rows: ReorderMenuItemRow[] = [];
    nodes.forEach((node, index) => {
        rows.push({ id: node.id, parent_id: parentId, sort_order: index });
        if (node.children?.length) {
            rows.push(...toReorderPayload(node.children, node.id));
        }
    });
    return rows;
}

function optionsStorageKey(menuId: string): string {
    return `branble-menu-options:${menuId}`;
}

function loadMenuOptions(menuId: string): MenuOptionsState {
    try {
        const raw = localStorage.getItem(optionsStorageKey(menuId));
        if (raw) {
            const parsed = JSON.parse(raw) as Partial<MenuOptionsState>;
            return {
                autoAddPages: Boolean(parsed.autoAddPages),
                openInNewTab: Boolean(parsed.openInNewTab),
                relNofollow: Boolean(parsed.relNofollow),
            };
        }
    } catch {
        // Ignore invalid local storage state
    }
    return { autoAddPages: false, openInNewTab: false, relNofollow: false };
}

function persistMenuOptions(menuId: string, state: MenuOptionsState) {
    try {
        localStorage.setItem(optionsStorageKey(menuId), JSON.stringify(state));
    } catch {
        // Ignore storage errors
    }
}

function showFlash(message: string) {
    flash.value = message;
    window.setTimeout(() => {
        if (flash.value === message) {
            flash.value = null;
        }
    }, 4000);
}

const savedLocationsForCurrent = computed<string[]>(() => {
    if (!currentMenu.value) return [];
    const assigned = locations.value
        .filter((loc) => loc.menu?.id === currentMenu.value?.id)
        .map((loc) => loc.key);
    if (assigned.length > 0) return assigned;
    return currentMenu.value.locations ?? [];
});

const hasUnsavedChanges = computed(() => {
    if (!currentMenu.value) return false;
    if (draftName.value !== currentMenu.value.name) return true;

    const origLocs = [...savedLocationsForCurrent.value].sort().join(',');
    const nextLocs = [...draftLocations.value].sort().join(',');
    if (origLocs !== nextLocs) return true;

    if (
        menuOptions.value.autoAddPages !== savedMenuOptions.value.autoAddPages ||
        menuOptions.value.openInNewTab !== savedMenuOptions.value.openInNewTab ||
        menuOptions.value.relNofollow !== savedMenuOptions.value.relNofollow
    ) {
        return true;
    }

    const origOrder = JSON.stringify(toReorderPayload(currentMenu.value.items ?? []));
    const nextOrder = JSON.stringify(toReorderPayload(draftTree.value));
    if (origOrder !== nextOrder) return true;

    const origItems = new Map(flattenTree(currentMenu.value.items ?? []).map((item) => [item.id, item]));
    for (const item of flattenTree(draftTree.value)) {
        const orig = origItems.get(item.id);
        if (!orig) return true;
        if (
            item.label !== orig.label ||
            item.type !== orig.type ||
            (item.content_id ?? null) !== (orig.content_id ?? null) ||
            (item.term_id ?? null) !== (orig.term_id ?? null) ||
            (item.url ?? null) !== (orig.url ?? null) ||
            (item.target ?? '_self') !== (orig.target ?? '_self') ||
            (item.css_class ?? null) !== (orig.css_class ?? null) ||
            item.is_enabled !== orig.is_enabled
        ) {
            return true;
        }
    }

    return false;
});

function syncDraftFromMenu(menu: NavigationMenu | null) {
    if (!menu) {
        draftName.value = '';
        draftTree.value = [];
        draftLocations.value = [];
        menuOptions.value = { autoAddPages: false, openInNewTab: false, relNofollow: false };
        savedMenuOptions.value = { ...menuOptions.value };
        settingsForm.value = { name: '', description: '', is_enabled: true };
        return;
    }

    draftName.value = menu.name;
    draftTree.value = cloneTree(menu.items ?? []);
    draftLocations.value = [...savedLocationsForCurrent.value];
    const loadedOptions = loadMenuOptions(menu.id);
    menuOptions.value = { ...loadedOptions };
    savedMenuOptions.value = { ...loadedOptions };
    settingsForm.value = {
        name: menu.name,
        description: menu.description ?? '',
        is_enabled: menu.is_enabled,
    };
    expandedItemIds.value = [];
    selectedItemIds.value = [];
}

async function loadInitial() {
    if (!canViewNavigation.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;

    try {
        const [menusResult, locationRows] = await Promise.all([
            listMenus({ sort: 'name', per_page: 100 }),
            listMenuLocations(),
        ]);
        menus.value = menusResult.items;
        locations.value = locationRows;

        const targetId =
            (props.initialMenuId && menus.value.some((m) => m.id === props.initialMenuId) ? props.initialMenuId : '') ||
            (selectedMenuId.value && menus.value.some((m) => m.id === selectedMenuId.value) ? selectedMenuId.value : '') ||
            menus.value[0]?.id ||
            '';

        selectedMenuId.value = targetId;
        if (targetId) {
            await loadActiveMenu(targetId);
        } else {
            currentMenu.value = null;
            syncDraftFromMenu(null);
        }
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
            forbidden.value = true;
        } else {
            error.value = err instanceof ApiClientError ? err.message : 'Unable to load navigation menus.';
        }
    } finally {
        loading.value = false;
    }
}

async function loadActiveMenu(menuId: string) {
    if (!menuId) {
        currentMenu.value = null;
        syncDraftFromMenu(null);
        return;
    }

    loadingMenu.value = true;
    error.value = null;
    try {
        currentMenu.value = await getMenu(menuId);
        syncDraftFromMenu(currentMenu.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to load selected menu.';
    } finally {
        loadingMenu.value = false;
    }
}

async function refreshMetadataAndActiveMenu(preferredMenuId?: string) {
    const [menusResult, locationRows] = await Promise.all([
        listMenus({ sort: 'name', per_page: 100 }),
        listMenuLocations(),
    ]);
    menus.value = menusResult.items;
    locations.value = locationRows;

    const targetId = preferredMenuId ?? selectedMenuId.value ?? menus.value[0]?.id ?? '';
    selectedMenuId.value = menus.value.some((m) => m.id === targetId) ? targetId : (menus.value[0]?.id ?? '');
    if (selectedMenuId.value) {
        await loadActiveMenu(selectedMenuId.value);
    } else {
        currentMenu.value = null;
        syncDraftFromMenu(null);
    }
}

function onSelectMenuChange(menuId: string) {
    selectedMenuId.value = menuId;
    void loadActiveMenu(menuId);
}

function toggleLocationCheckbox(locationKey: string, checked: boolean | 'indeterminate') {
    if (checked === true) {
        if (!draftLocations.value.includes(locationKey)) {
            draftLocations.value = [...draftLocations.value, locationKey];
        }
    } else {
        draftLocations.value = draftLocations.value.filter((loc) => loc !== locationKey);
    }
}

function isLocationChecked(locationKey: string): boolean {
    return draftLocations.value.includes(locationKey);
}

function locationMenuHint(locationKey: string): string | null {
    const row = locations.value.find((loc) => loc.key === locationKey);
    if (!row?.menu || row.menu.id === currentMenu.value?.id) return null;
    return `Currently: ${row.menu.name}`;
}

function toggleExpandItem(itemId: string) {
    expandedItemIds.value = expandedItemIds.value.includes(itemId)
        ? expandedItemIds.value.filter((id) => id !== itemId)
        : [...expandedItemIds.value, itemId];
}

function toggleSelectItem(itemId: string, checked: boolean) {
    selectedItemIds.value = checked
        ? selectedItemIds.value.includes(itemId)
            ? selectedItemIds.value
            : [...selectedItemIds.value, itemId]
        : selectedItemIds.value.filter((id) => id !== itemId);
}

watch(bulkMode, (enabled) => {
    if (!enabled) {
        selectedItemIds.value = [];
    }
});

function updateDraftItem(itemId: string, patch: Partial<MenuItemNode>) {
    function patchList(nodes: MenuItemNode[]): MenuItemNode[] {
        return nodes.map((node) => {
            if (node.id === itemId) {
                return { ...node, ...patch };
            }
            if (node.children?.length) {
                return { ...node, children: patchList(node.children) };
            }
            return node;
        });
    }
    draftTree.value = patchList(draftTree.value);
}

function findParentList(nodes: MenuItemNode[], childId: string): MenuItemNode[] | null {
    if (nodes.some((node) => node.id === childId)) {
        return nodes;
    }
    for (const node of nodes) {
        if (node.children?.length) {
            const found = findParentList(node.children, childId);
            if (found) return found;
        }
    }
    return null;
}

function moveItem(itemId: string, direction: 'up' | 'down') {
    const next = cloneTree(draftTree.value);
    const siblings = findParentList(next, itemId);
    if (!siblings) return;
    const index = siblings.findIndex((node) => node.id === itemId);
    const target = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= siblings.length) return;
    const [row] = siblings.splice(index, 1);
    siblings.splice(target, 0, row);
    draftTree.value = next;
}

function indentItem(itemId: string) {
    const next = cloneTree(draftTree.value);
    const siblings = findParentList(next, itemId);
    if (!siblings) return;
    const index = siblings.findIndex((node) => node.id === itemId);
    if (index <= 0) return;
    const previous = siblings[index - 1];
    const [row] = siblings.splice(index, 1);
    previous.children = previous.children ?? [];
    previous.children.push(row);
    draftTree.value = next;
}

function outdentItem(itemId: string) {
    const next = cloneTree(draftTree.value);

    function outdentIn(nodes: MenuItemNode[], parentList: MenuItemNode[] | null = null, parentIndex = -1): boolean {
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            if (node.id === itemId) {
                if (!parentList || parentIndex < 0) return false;
                const [row] = nodes.splice(i, 1);
                parentList.splice(parentIndex + 1, 0, row);
                return true;
            }
            if (node.children?.length && outdentIn(node.children, nodes, i)) {
                return true;
            }
        }
        return false;
    }

    if (outdentIn(next)) {
        draftTree.value = next;
    }
}

// Drag & Drop handlers
function containsNode(node: MenuItemNode, targetId: string): boolean {
    if (node.id === targetId) return true;
    return (node.children ?? []).some((child) => containsNode(child, targetId));
}

function removeNode(nodes: MenuItemNode[], targetId: string): { removed: MenuItemNode | null; tree: MenuItemNode[] } {
    let removed: MenuItemNode | null = null;
    const tree: MenuItemNode[] = [];
    for (const node of nodes) {
        if (node.id === targetId) {
            removed = node;
            continue;
        }
        if (node.children?.length) {
            const sub = removeNode(node.children, targetId);
            if (sub.removed) removed = sub.removed;
            tree.push({ ...node, children: sub.tree });
        } else {
            tree.push(node);
        }
    }
    return { removed, tree };
}

function insertNode(
    nodes: MenuItemNode[],
    targetId: string,
    position: 'before' | 'after' | 'child',
    nodeToInsert: MenuItemNode,
): MenuItemNode[] {
    const out: MenuItemNode[] = [];
    for (const node of nodes) {
        if (node.id === targetId) {
            if (position === 'before') {
                out.push(nodeToInsert, node);
            } else if (position === 'after') {
                out.push(node, nodeToInsert);
            } else {
                out.push({
                    ...node,
                    children: [...(node.children ?? []), nodeToInsert],
                });
            }
            continue;
        }
        if (node.children?.length) {
            out.push({
                ...node,
                children: insertNode(node.children, targetId, position, nodeToInsert),
            });
        } else {
            out.push(node);
        }
    }
    return out;
}

function findNode(nodes: MenuItemNode[], id: string): MenuItemNode | null {
    for (const node of nodes) {
        if (node.id === id) return node;
        if (node.children?.length) {
            const found = findNode(node.children, id);
            if (found) return found;
        }
    }
    return null;
}

function onDragStart(itemId: string) {
    draggedId.value = itemId;
}

function onDragOver(targetId: string, position: 'before' | 'after' | 'child') {
    if (!draggedId.value || draggedId.value === targetId) return;
    const sourceNode = findNode(draftTree.value, draggedId.value);
    if (sourceNode && containsNode(sourceNode, targetId)) {
        dropHint.value = null;
        return;
    }
    dropHint.value = { targetId, position };
}

function onDragEnd() {
    draggedId.value = null;
    dropHint.value = null;
}

function onDrop(targetId: string, position: 'before' | 'after' | 'child') {
    if (!draggedId.value || draggedId.value === targetId) {
        onDragEnd();
        return;
    }
    const sourceNode = findNode(draftTree.value, draggedId.value);
    if (!sourceNode || containsNode(sourceNode, targetId)) {
        onDragEnd();
        return;
    }

    const extracted = removeNode(cloneTree(draftTree.value), draggedId.value);
    if (extracted.removed) {
        draftTree.value = insertNode(extracted.tree, targetId, position, extracted.removed);
    }
    onDragEnd();
}

// Add items from AddMenuItemsPanel
async function onAddItems(payloads: CreateMenuItemPayload[]) {
    if (!currentMenu.value || !canManageNavigationItems.value || payloads.length === 0) return;

    addingItems.value = true;
    error.value = null;

    try {
        // Persist existing reorder changes first if any, so appending stays consistent
        if (hasUnsavedChanges.value && currentMenu.value.items?.length) {
            const origOrder = JSON.stringify(toReorderPayload(currentMenu.value.items));
            const nextOrder = JSON.stringify(toReorderPayload(draftTree.value));
            if (origOrder !== nextOrder) {
                await reorderMenuItems(currentMenu.value.id, toReorderPayload(draftTree.value));
            }
        }

        const created: MenuItemNode[] = [];
        for (const payload of payloads) {
            const node = await createMenuItem(currentMenu.value.id, payload);
            created.push({ ...node, children: node.children ?? [] });
        }

        currentMenu.value = await getMenu(currentMenu.value.id);
        draftTree.value = cloneTree(currentMenu.value.items ?? []);
        showFlash(created.length === 1 ? `Added “${created[0].label}” to menu.` : `Added ${created.length} items to menu.`);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to add menu items.';
    } finally {
        addingItems.value = false;
    }
}

// Delete single or bulk items
function requestRemoveItem(item: MenuItemNode) {
    if (!currentMenu.value || !canManageNavigationItems.value) return;
    confirmDialog.value = {
        open: true,
        title: 'Remove menu item?',
        description: `Remove “${item.label}” from this menu? Any nested sub-items will be moved up one level.`,
        confirmLabel: 'Remove item',
        onConfirm: async () => {
            if (!currentMenu.value) return;
            await deleteMenuItem(currentMenu.value.id, item.id);
            await refreshMetadataAndActiveMenu(currentMenu.value.id);
            showFlash(`Removed “${item.label}”.`);
        },
    };
}

function requestBulkDelete() {
    if (!currentMenu.value || !canManageNavigationItems.value || selectedItemIds.value.length === 0) return;
    const count = selectedItemIds.value.length;
    confirmDialog.value = {
        open: true,
        title: `Delete ${count} selected ${count === 1 ? 'item' : 'items'}?`,
        description: `Remove ${count} selected menu ${count === 1 ? 'item' : 'items'} from “${currentMenu.value.name}”?`,
        confirmLabel: 'Delete Selected',
        onConfirm: async () => {
            if (!currentMenu.value) return;
            // Delete deepest items first so child re-parenting never collides
            const flat = flattenTree(draftTree.value).reverse();
            const toDelete = flat.filter((item) => selectedItemIds.value.includes(item.id));
            for (const item of toDelete) {
                await deleteMenuItem(currentMenu.value.id, item.id);
            }
            selectedItemIds.value = [];
            bulkMode.value = false;
            await refreshMetadataAndActiveMenu(currentMenu.value.id);
            showFlash(`Removed ${count} menu ${count === 1 ? 'item' : 'items'}.`);
        },
    };
}

async function runConfirmAction() {
    deleting.value = true;
    error.value = null;
    try {
        await confirmDialog.value.onConfirm();
        confirmDialog.value.open = false;
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Action failed.';
    } finally {
        deleting.value = false;
    }
}

// Save & Discard Menu
function onDiscardChanges() {
    if (!currentMenu.value) return;
    syncDraftFromMenu(currentMenu.value);
    error.value = null;
    showFlash('Unsaved changes discarded.');
}

async function onSaveMenu() {
    if (!currentMenu.value) return;
    const trimmedName = draftName.value.trim();
    if (!trimmedName) {
        error.value = 'Menu Name is required.';
        return;
    }

    saving.value = true;
    error.value = null;

    try {
        // 1. Update menu name if changed
        if (canUpdateNavigation.value && trimmedName !== currentMenu.value.name) {
            await updateMenu(currentMenu.value.id, { name: trimmedName });
        }

        // 2. Update any edited menu items
        if (canManageNavigationItems.value) {
            const origById = new Map(flattenTree(currentMenu.value.items ?? []).map((item) => [item.id, item]));
            const draftItemsFlat = flattenTree(draftTree.value);

            for (const item of draftItemsFlat) {
                const orig = origById.get(item.id);
                if (!orig) continue;
                const changed =
                    item.label !== orig.label ||
                    item.type !== orig.type ||
                    (item.content_id ?? null) !== (orig.content_id ?? null) ||
                    (item.term_id ?? null) !== (orig.term_id ?? null) ||
                    (item.url ?? null) !== (orig.url ?? null) ||
                    (item.target ?? '_self') !== (orig.target ?? '_self') ||
                    (item.css_class ?? null) !== (orig.css_class ?? null) ||
                    item.is_enabled !== orig.is_enabled;

                if (changed) {
                    const payload: Record<string, unknown> = {
                        label: item.label.trim() || orig.label,
                        type: item.type,
                        target: item.target ?? '_self',
                        css_class: item.css_class || null,
                        is_enabled: item.is_enabled,
                    };
                    if (item.type === 'content') {
                        payload.content_id = item.content_id;
                    } else if (item.type === 'taxonomy') {
                        payload.term_id = item.term_id;
                    } else {
                        payload.url = item.url ?? '/';
                    }
                    await updateMenuItem(currentMenu.value.id, item.id, payload);
                }
            }

            // 3. Persist tree order & hierarchy if changed
            const origOrder = JSON.stringify(toReorderPayload(currentMenu.value.items ?? []));
            const nextOrder = JSON.stringify(toReorderPayload(draftTree.value));
            if (origOrder !== nextOrder && draftItemsFlat.length > 0) {
                await reorderMenuItems(currentMenu.value.id, toReorderPayload(draftTree.value));
            }
        }

        // 4. Persist location assignments if changed
        if (canUpdateNavigation.value) {
            const previouslyAssigned = savedLocationsForCurrent.value;
            for (const loc of canonicalLocations) {
                const isNowChecked = draftLocations.value.includes(loc.key);
                const wasChecked = previouslyAssigned.includes(loc.key);
                if (isNowChecked && !wasChecked) {
                    await assignMenuLocation(loc.key, currentMenu.value.id);
                } else if (!isNowChecked && wasChecked) {
                    await unassignMenuLocation(loc.key);
                }
            }
        }

        // 5. Persist UI menu options
        persistMenuOptions(currentMenu.value.id, menuOptions.value);
        savedMenuOptions.value = { ...menuOptions.value };

        await refreshMetadataAndActiveMenu(currentMenu.value.id);
        showFlash('Menu saved successfully.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to save menu changes.';
    } finally {
        saving.value = false;
    }
}

// Create New Menu
function openCreateMenuDialog() {
    createForm.value = { name: '', key: '', description: '', location: '', is_enabled: true };
    createKeyManual.value = false;
    createFieldErrors.value = {};
    createDialogOpen.value = true;
}

function onCreateNameInput(value: string) {
    createForm.value.name = value;
    if (!createKeyManual.value) {
        createForm.value.key = slugify(value).replace(/-/g, '_').slice(0, 64);
    }
}

async function onCreateMenuSubmit() {
    if (!canCreateNavigation.value) return;
    creatingMenu.value = true;
    createFieldErrors.value = {};
    error.value = null;

    try {
        const created = await createMenu({
            name: createForm.value.name.trim(),
            key: createForm.value.key.trim(),
            description: createForm.value.description.trim() || null,
            location: createForm.value.location || null,
            is_enabled: createForm.value.is_enabled,
        });
        if (createForm.value.location) {
            await assignMenuLocation(createForm.value.location, created.id);
        }
        createDialogOpen.value = false;
        activeTab.value = 'menus';
        await refreshMetadataAndActiveMenu(created.id);
        showFlash(`Created menu “${created.name}”.`);
    } catch (err) {
        if (err instanceof ApiClientError) {
            createFieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to create menu.';
        }
    } finally {
        creatingMenu.value = false;
    }
}

// Menu Locations tab actions
async function onAssignLocationFromTab(locationKey: string, menuId: string) {
    if (!canUpdateNavigation.value) return;
    assigningLocation.value = true;
    error.value = null;
    try {
        if (!menuId) {
            await unassignMenuLocation(locationKey);
            showFlash(`Unassigned ${locationKey} location.`);
        } else {
            await assignMenuLocation(locationKey, menuId);
            showFlash(`Assigned menu to ${locationKey}.`);
        }
        await refreshMetadataAndActiveMenu(selectedMenuId.value);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to update location assignment.';
    } finally {
        assigningLocation.value = false;
    }
}

// Settings tab & Manage Menus actions
async function onSaveSettingsTab() {
    if (!currentMenu.value || !canUpdateNavigation.value) return;
    savingSettings.value = true;
    error.value = null;
    try {
        await updateMenu(currentMenu.value.id, {
            name: settingsForm.value.name.trim(),
            description: settingsForm.value.description.trim() || null,
            is_enabled: settingsForm.value.is_enabled,
        });
        await refreshMetadataAndActiveMenu(currentMenu.value.id);
        showFlash('Menu settings updated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to update menu settings.';
    } finally {
        savingSettings.value = false;
    }
}

function requestDeleteMenu(menu: NavigationMenu) {
    if (!canDeleteNavigation.value) return;
    confirmDialog.value = {
        open: true,
        title: `Delete “${menu.name}”?`,
        description: `This will permanently delete the “${menu.name}” menu and all of its items.`,
        confirmLabel: 'Delete Menu',
        onConfirm: async () => {
            await deleteMenu(menu.id);
            manageDialogOpen.value = false;
            const nextId = menus.value.find((m) => m.id !== menu.id)?.id ?? '';
            await refreshMetadataAndActiveMenu(nextId);
            showFlash(`Deleted menu “${menu.name}”.`);
        },
    };
}

// Export & Import JSON
function onExportMenu() {
    if (!currentMenu.value) return;
    const payload = {
        schema: 'branble-navigation-menu/v1',
        exported_at: new Date().toISOString(),
        menu: {
            key: currentMenu.value.key,
            name: draftName.value || currentMenu.value.name,
            description: currentMenu.value.description,
            locations: draftLocations.value,
            is_enabled: currentMenu.value.is_enabled,
            items: draftTree.value,
        },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = `${currentMenu.value.key || 'navigation-menu'}.json`;
    anchor.click();
    URL.revokeObjectURL(href);
    showFlash(`Exported “${currentMenu.value.name}”.`);
}

async function importItemsRecursive(menuId: string, items: MenuItemNode[], parentId: string | null = null) {
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const payload: CreateMenuItemPayload = {
            label: item.label || 'Untitled',
            type: item.type || 'custom',
            parent_id: parentId,
            target: item.target || '_self',
            css_class: item.css_class || null,
            sort_order: i,
            is_enabled: item.is_enabled ?? true,
        };
        if (item.type === 'content' && item.content_id) {
            payload.content_id = item.content_id;
        } else if (item.type === 'taxonomy' && item.term_id) {
            payload.term_id = item.term_id;
        } else {
            payload.type = item.type === 'external' ? 'external' : 'custom';
            payload.url = item.url || '/';
        }

        const created = await createMenuItem(menuId, payload);
        if (item.children?.length) {
            await importItemsRecursive(menuId, item.children, created.id);
        }
    }
}

async function onImportMenuFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !canCreateNavigation.value) return;

    error.value = null;
    try {
        const parsed = JSON.parse(await file.text()) as {
            menu?: {
                key?: string;
                name?: string;
                description?: string | null;
                is_enabled?: boolean;
                items?: MenuItemNode[];
            };
        };
        const menuData = parsed.menu;
        if (!menuData || !menuData.name) {
            throw new Error('The selected file is not a valid Branble menu export.');
        }

        const suffix = Math.random().toString(36).slice(2, 6);
        const baseKey = slugify(menuData.key || menuData.name).replace(/-/g, '_') || 'imported_menu';
        const uniqueKey = menus.value.some((m) => m.key === baseKey) ? `${baseKey.slice(0, 56)}_${suffix}` : baseKey;
        const uniqueName = menus.value.some((m) => m.name === menuData.name) ? `${menuData.name} (Imported)` : menuData.name;

        const created = await createMenu({
            key: uniqueKey,
            name: uniqueName,
            description: menuData.description ?? null,
            is_enabled: menuData.is_enabled ?? true,
        });

        if (Array.isArray(menuData.items) && menuData.items.length > 0 && canManageNavigationItems.value) {
            await importItemsRecursive(created.id, menuData.items);
        }

        await refreshMetadataAndActiveMenu(created.id);
        activeTab.value = 'menus';
        showFlash(`Imported menu “${created.name}”.`);
    } catch (err) {
        error.value = err instanceof Error ? err.message : 'Unable to import menu file.';
    } finally {
        input.value = '';
    }
}

onMounted(loadInitial);
</script>

<template>
    <Head title="Navigation Menus" />

    <AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <!-- Topbar (matches dashboard & admin pages) -->
            <main class="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-6 md:px-7">
                <!-- Page Header Row -->
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-3.5">
                        <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#efe7ff] text-[#6d28d9]">
                            <SlidersHorizontal class="size-[22px] stroke-[2]" />
                        </span>
                        <div>
                            <h1 class="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#11101b]">
                                Navigation Menus
                            </h1>
                            <p class="mt-0.5 text-[13.5px] text-[#4e4a63]">
                                Create, manage and assign navigation menus for your website.
                            </p>
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2.5">
                        <input ref="importInput" type="file" accept="application/json,.json" class="hidden" @change="onImportMenuFile" />
                        <Button
                            v-if="canCreateNavigation"
                            type="button"
                            variant="outline"
                            class="h-[40px] rounded-[10px] border-[#dcd8e8] bg-white px-4 text-[13px] font-semibold text-[#171628] shadow-none hover:bg-[#faf8fe]"
                            @click="importInput?.click()"
                        >
                            <ArrowDownToLine class="size-4" />
                            Import Menu
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            class="h-[40px] rounded-[10px] border-[#dcd8e8] bg-white px-4 text-[13px] font-semibold text-[#171628] shadow-none hover:bg-[#faf8fe]"
                            :disabled="!currentMenu"
                            @click="onExportMenu"
                        >
                            <ArrowUpFromLine class="size-4" />
                            Export Menu
                        </Button>
                        <Button
                            v-if="canCreateNavigation"
                            type="button"
                            class="h-[40px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white shadow-none hover:from-[#9748f5] hover:to-[#7125e4]"
                            @click="openCreateMenuDialog"
                        >
                            <Plus class="size-4" />
                            Add New Menu
                        </Button>
                    </div>
                </section>

                <!-- Permission / Status Banners -->
                <div
                    v-if="forbidden"
                    class="rounded-[12px] border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900"
                >
                    You do not have permission to view navigation menus.
                </div>

                <template v-else>
                    <div
                        v-if="error"
                        class="rounded-[10px] border border-red-200 bg-red-50 px-4 py-2.5 text-[13px] font-medium text-red-700"
                    >
                        {{ error }}
                    </div>
                    <div
                        v-if="flash"
                        class="rounded-[10px] border border-violet-200 bg-violet-50 px-4 py-2.5 text-[13px] font-medium text-violet-800"
                    >
                        {{ flash }}
                    </div>

                    <!-- Top Navigation Tabs -->
                    <nav
                        aria-label="Navigation sections"
                        class="inline-flex items-center gap-1 rounded-[12px] border border-[#e5e2ef] bg-white p-1 shadow-[0_1px_2px_rgba(22,18,42,0.03)]"
                    >
                        <button
                            v-for="tab in (
                                [
                                    { key: 'menus', label: 'Menus' },
                                    { key: 'locations', label: 'Menu Locations' },
                                    { key: 'settings', label: 'Settings' },
                                ] as const
                            )"
                            :key="tab.key"
                            type="button"
                            class="rounded-[9px] px-5 py-2 text-[13px] font-semibold transition-all"
                            :class="
                                activeTab === tab.key
                                    ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white shadow-sm'
                                    : 'text-[#232136] hover:bg-[#f6f3fc] hover:text-[#6d28d9]'
                            "
                            @click="activeTab = tab.key"
                        >
                            {{ tab.label }}
                        </button>
                    </nav>

                    <!-- Loading Skeleton -->
                    <div v-if="loading" class="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)_320px]">
                        <Skeleton class="h-[480px] rounded-[14px]" />
                        <Skeleton class="h-[480px] rounded-[14px]" />
                        <Skeleton class="h-[480px] rounded-[14px]" />
                    </div>

                    <!-- Empty state when there are zero menus -->
                    <div
                        v-else-if="menus.length === 0 && activeTab === 'menus'"
                        class="rounded-[14px] border border-dashed border-[#d8d3e8] bg-white p-12 text-center"
                    >
                        <div class="mx-auto flex size-12 items-center justify-center rounded-[12px] bg-[#efe7ff] text-[#6d28d9]">
                            <SlidersHorizontal class="size-6" />
                        </div>
                        <h2 class="mt-4 text-[17px] font-bold text-[#141326]">No navigation menus yet</h2>
                        <p class="mx-auto mt-1 max-w-md text-[13.5px] text-[#5c5872]">
                            Create your first navigation menu to organize pages, posts, categories, and custom links for your site header or footer.
                        </p>
                        <div class="mt-5 flex justify-center gap-3">
                            <Button
                                v-if="canCreateNavigation"
                                type="button"
                                class="h-[40px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold text-white"
                                @click="openCreateMenuDialog"
                            >
                                <Plus class="size-4" />
                                Add New Menu
                            </Button>
                        </div>
                    </div>

                    <!-- TAB 1: MENUS (3-Column Workspace matching Figma) -->
                    <div
                        v-else-if="activeTab === 'menus'"
                        class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[290px_minmax(0,1fr)_310px] xl:grid-cols-[310px_minmax(0,1fr)_330px]"
                    >
                        <!-- Left Column: Add Menu Items -->
                        <AddMenuItemsPanel
                            :disabled="!currentMenu || !canManageNavigationItems"
                            :adding="addingItems"
                            :default-new-tab="menuOptions.openInNewTab"
                            @add="onAddItems"
                        />

                        <!-- Center Column: Edit Menu -->
                        <section class="flex flex-col rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
                            <!-- Card Top Header -->
                            <div class="flex flex-wrap items-center gap-3 pb-4">
                                <h2 class="text-[15px] font-bold tracking-[-0.015em] text-[#141326]">Edit Menu</h2>

                                <div class="flex items-center gap-2 sm:ml-4">
                                    <label for="menu-selector" class="text-[13px] font-medium text-[#2d2b42]">Menu:</label>
                                    <select
                                        id="menu-selector"
                                        :value="selectedMenuId"
                                        class="h-[34px] min-w-[175px] rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13px] font-medium text-[#171628] outline-none focus:border-[#8b5cf6]"
                                        @change="onSelectMenuChange(($event.target as HTMLSelectElement).value)"
                                    >
                                        <option v-for="m in menus" :key="m.id" :value="m.id">{{ m.name }}</option>
                                    </select>
                                </div>

                                <button
                                    type="button"
                                    class="ml-auto text-[13px] font-semibold text-[#6d28d9] hover:underline"
                                    @click="manageDialogOpen = true"
                                >
                                    Manage Menus
                                </button>
                            </div>

                            <!-- Menu Name Input Row -->
                            <div class="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                                <label for="active-menu-name" class="shrink-0 text-[13px] font-semibold text-[#232136]">
                                    Menu Name <span class="text-[#ef4444]">*</span>
                                </label>
                                <input
                                    id="active-menu-name"
                                    v-model="draftName"
                                    type="text"
                                    :disabled="!canUpdateNavigation || loadingMenu"
                                    placeholder="Main Menu"
                                    class="h-[38px] w-full flex-1 rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13.5px] font-medium text-[#171628] outline-none placeholder:text-[#86819c] focus:border-[#8b5cf6] focus:ring-2 focus:ring-violet-100 disabled:bg-slate-50"
                                />
                            </div>

                            <p class="mt-3 mb-3.5 text-[12px] text-[#64607b]">
                                Drag and drop items to reorder. Click the arrow to configure each item.
                            </p>

                            <!-- Tree Area -->
                            <div class="min-h-[260px] flex-1">
                                <div v-if="loadingMenu" class="space-y-2.5">
                                    <Skeleton v-for="n in 5" :key="n" class="h-[44px] w-full rounded-[9px]" />
                                </div>

                                <div
                                    v-else-if="draftTree.length === 0"
                                    class="flex min-h-[240px] flex-col items-center justify-center rounded-[10px] border border-dashed border-[#ded9ec] bg-[#fcfbfe] px-6 py-10 text-center"
                                >
                                    <p class="text-[13.5px] font-semibold text-[#2a2740]">This menu has no items yet</p>
                                    <p class="mt-1 max-w-sm text-[12px] text-[#6a6580]">
                                        Select pages, posts, categories, or custom links from the panel on the left and click “Add to Menu”.
                                    </p>
                                </div>

                                <MenuEditorTree
                                    v-else
                                    :items="draftTree"
                                    :can-manage="canManageNavigationItems && !saving"
                                    :bulk-mode="bulkMode"
                                    :selected-ids="selectedItemIds"
                                    :expanded-ids="expandedItemIds"
                                    :dragged-id="draggedId"
                                    :drop-hint="dropHint"
                                    @toggle-expand="toggleExpandItem"
                                    @toggle-select="toggleSelectItem"
                                    @update-item="updateDraftItem"
                                    @remove-item="requestRemoveItem"
                                    @move="moveItem"
                                    @indent="indentItem"
                                    @outdent="outdentItem"
                                    @drag-start="onDragStart"
                                    @drag-over="onDragOver"
                                    @drag-end="onDragEnd"
                                    @drop="onDrop"
                                />
                            </div>

                            <!-- Bottom Bulk Select + Delete Selected Row -->
                            <div class="mt-6 flex flex-wrap items-center justify-between gap-3 pt-2">
                                <label class="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[#232136]">
                                    <Checkbox
                                        size="sm"
                                        :checked="bulkMode"
                                        :disabled="!canManageNavigationItems || draftTree.length === 0"
                                        @update:checked="bulkMode = $event === true"
                                    />
                                    Bulk Select
                                </label>

                                <button
                                    type="button"
                                    class="inline-flex h-[36px] items-center gap-1.5 rounded-[8px] border border-[#f2c4c4] bg-white px-3.5 text-[12.5px] font-semibold text-[#dc2626] transition-colors hover:bg-[#fef2f2] disabled:cursor-not-allowed disabled:opacity-45"
                                    :disabled="!canManageNavigationItems || selectedItemIds.length === 0"
                                    @click="requestBulkDelete"
                                >
                                    <Trash2 class="size-3.5" />
                                    Delete Selected<span v-if="selectedItemIds.length > 0"> ({{ selectedItemIds.length }})</span>
                                </button>
                            </div>
                        </section>

                        <!-- Right Column: Menu Settings -->
                        <aside class="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
                            <div class="flex items-center gap-2.5">
                                <span class="flex size-[30px] items-center justify-center rounded-[8px] bg-[#efe7ff] text-[#6d28d9]">
                                    <Settings class="size-[17px]" />
                                </span>
                                <h2 class="text-[15px] font-bold tracking-[-0.015em] text-[#141326]">Menu Settings</h2>
                            </div>

                            <!-- Display Location -->
                            <div class="mt-4">
                                <h3 class="text-[13.5px] font-bold text-[#171628]">Display Location</h3>
                                <p class="mt-0.5 text-[12px] text-[#64607b]">Choose where this menu should appear.</p>

                                <div class="mt-2.5 space-y-2.5">
                                    <label
                                        v-for="loc in canonicalLocations"
                                        :key="loc.key"
                                        class="flex cursor-pointer items-center justify-between gap-2 text-[13px] font-medium text-[#1e1c30]"
                                    >
                                        <span class="flex items-center gap-2.5">
                                            <Checkbox
                                                size="sm"
                                                :checked="isLocationChecked(loc.key)"
                                                :disabled="!canUpdateNavigation || !currentMenu"
                                                @update:checked="toggleLocationCheckbox(loc.key, $event)"
                                            />
                                            <span>{{ loc.label }}</span>
                                        </span>
                                        <span
                                            v-if="locationMenuHint(loc.key)"
                                            class="truncate text-[10.5px] text-[#7a7591]"
                                            :title="locationMenuHint(loc.key) || ''"
                                        >
                                            {{ locationMenuHint(loc.key) }}
                                        </span>
                                    </label>
                                </div>
                            </div>

                            <!-- Menu Options -->
                            <div class="mt-5">
                                <h3 class="text-[13.5px] font-bold text-[#171628]">Menu Options</h3>
                                <div class="mt-2.5 space-y-2.5">
                                    <label class="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1e1c30]">
                                        <Checkbox
                                            size="sm"
                                            :checked="menuOptions.autoAddPages"
                                            :disabled="!canUpdateNavigation || !currentMenu"
                                            @update:checked="menuOptions.autoAddPages = $event === true"
                                        />
                                        <span>Automatically add new top-level pages</span>
                                    </label>
                                    <label class="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1e1c30]">
                                        <Checkbox
                                            size="sm"
                                            :checked="menuOptions.openInNewTab"
                                            :disabled="!canUpdateNavigation || !currentMenu"
                                            @update:checked="menuOptions.openInNewTab = $event === true"
                                        />
                                        <span>Open links in a new tab</span>
                                    </label>
                                    <label class="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1e1c30]">
                                        <Checkbox
                                            size="sm"
                                            :checked="menuOptions.relNofollow"
                                            :disabled="!canUpdateNavigation || !currentMenu"
                                            @update:checked="menuOptions.relNofollow = $event === true"
                                        />
                                        <span>Add rel="nofollow" to links</span>
                                    </label>
                                </div>
                            </div>

                            <!-- Menu Tips -->
                            <div class="mt-5 rounded-[11px] border border-[#e3d9fb] bg-[#f7f4ff] p-3.5">
                                <div class="flex items-center gap-2">
                                    <Info class="size-[17px] shrink-0 text-[#7c2ae8]" />
                                    <h3 class="text-[13.5px] font-bold text-[#171628]">Menu Tips</h3>
                                </div>
                                <ul class="mt-2 list-disc space-y-1 pl-4 text-[12px] leading-[1.45] text-[#2a2740]">
                                    <li>Drag and drop items to reorder.</li>
                                    <li>Drag items right to create sub-menus.</li>
                                    <li>Use Custom Links for external URLs.</li>
                                    <li>Assign this menu to a display location to make it visible on your site.</li>
                                </ul>
                            </div>

                            <!-- Footer Buttons -->
                            <div class="mt-5 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    class="h-[38px] rounded-[9px] border border-[#dcd8e8] bg-white px-4 text-[13px] font-semibold text-[#171628] transition-colors hover:bg-[#faf8fe] disabled:cursor-not-allowed disabled:opacity-50"
                                    :disabled="saving || !hasUnsavedChanges"
                                    @click="onDiscardChanges"
                                >
                                    Discard Changes
                                </button>
                                <button
                                    type="button"
                                    class="inline-flex h-[38px] items-center gap-1.5 rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white transition-all hover:from-[#9748f5] hover:to-[#7125e4] disabled:cursor-not-allowed disabled:opacity-55"
                                    :disabled="saving || !currentMenu || (!canUpdateNavigation && !canManageNavigationItems)"
                                    @click="onSaveMenu"
                                >
                                    <Save class="size-4" />
                                    {{ saving ? 'Saving…' : 'Save Menu' }}
                                </button>
                            </div>
                        </aside>
                    </div>

                    <!-- TAB 2: MENU LOCATIONS -->
                    <section
                        v-else-if="activeTab === 'locations'"
                        class="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]"
                    >
                        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 class="text-[16px] font-bold text-[#141326]">Theme Display Locations</h2>
                                <p class="mt-0.5 text-[13px] text-[#5c5872]">
                                    Each location can display one active menu. The same menu may be assigned to multiple locations.
                                </p>
                            </div>
                        </div>

                        <div class="grid gap-3.5 md:grid-cols-2">
                            <div
                                v-for="loc in locations"
                                :key="loc.key"
                                class="flex flex-col justify-between gap-3 rounded-[11px] border border-[#e2dfed] bg-[#fcfbfe] p-4"
                            >
                                <div class="flex items-start justify-between gap-3">
                                    <div>
                                        <h3 class="text-[14px] font-bold text-[#171628]">{{ loc.label }}</h3>
                                        <p class="mt-0.5 text-[12.5px] text-[#5e5a75]">{{ loc.description }}</p>
                                        <p
                                            v-if="loc.theme_name || (loc.source && loc.source !== 'core')"
                                            class="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#6b6784]"
                                        >
                                            <span v-if="loc.theme_name" class="font-semibold">{{ loc.theme_name }}</span>
                                            <span
                                                v-if="loc.source"
                                                class="rounded-full bg-[#f1eff7] px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#4b4663]"
                                            >
                                                {{ loc.source }}
                                            </span>
                                        </p>
                                    </div>
                                    <span
                                        class="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                        :class="
                                            loc.menu
                                                ? 'bg-[#e2f7eb] text-[#15803d]'
                                                : 'bg-[#fef3c7] text-[#92400e]'
                                        "
                                    >
                                        {{ loc.menu ? 'Assigned' : 'Unassigned' }}
                                    </span>
                                </div>

                                <div class="flex items-center gap-2">
                                    <select
                                        class="h-[38px] flex-1 rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13px] font-medium text-[#171628] outline-none focus:border-[#8b5cf6]"
                                        :disabled="!canUpdateNavigation || assigningLocation"
                                        :value="loc.menu?.id ?? ''"
                                        @change="onAssignLocationFromTab(loc.key, ($event.target as HTMLSelectElement).value)"
                                    >
                                        <option value="">No menu assigned</option>
                                        <option v-for="menu in menus" :key="menu.id" :value="menu.id">{{ menu.name }}</option>
                                    </select>
                                    <Button
                                        v-if="loc.menu"
                                        type="button"
                                        variant="outline"
                                        class="h-[38px] rounded-[8px] border-[#dcd8e8] bg-white px-3 text-[12.5px] font-semibold"
                                        @click="
                                            selectedMenuId = loc.menu.id;
                                            activeTab = 'menus';
                                            void loadActiveMenu(loc.menu.id);
                                        "
                                    >
                                        Edit Menu
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- TAB 3: SETTINGS & ALL MENUS -->
                    <div v-else class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                        <section class="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
                            <h2 class="text-[16px] font-bold text-[#141326]">Active Menu Settings</h2>
                            <p v-if="!currentMenu" class="mt-2 text-[13px] text-[#5c5872]">Select or create a menu to configure its settings.</p>
                            <form v-else class="mt-4 space-y-4" @submit.prevent="onSaveSettingsTab">
                                <div class="space-y-1.5">
                                    <label class="block text-[12.5px] font-semibold text-[#232136]">Menu Name</label>
                                    <input
                                        v-model="settingsForm.name"
                                        type="text"
                                        required
                                        :disabled="!canUpdateNavigation"
                                        class="h-[38px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                                    />
                                </div>
                                <div class="space-y-1.5">
                                    <label class="block text-[12.5px] font-semibold text-[#232136]">Machine Key</label>
                                    <input
                                        :value="currentMenu.key"
                                        type="text"
                                        disabled
                                        class="h-[38px] w-full rounded-[8px] border border-[#e5e2ef] bg-[#f8f7fb] px-3 font-mono text-[12.5px] text-[#5c5872]"
                                    />
                                </div>
                                <div class="space-y-1.5">
                                    <label class="block text-[12.5px] font-semibold text-[#232136]">Description</label>
                                    <textarea
                                        v-model="settingsForm.description"
                                        rows="3"
                                        :disabled="!canUpdateNavigation"
                                        placeholder="Optional description of where and how this menu is used"
                                        class="w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 py-2 text-[13px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                                    />
                                </div>
                                <label class="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#1e1c30]">
                                    <Checkbox
                                        size="sm"
                                        :checked="settingsForm.is_enabled"
                                        :disabled="!canUpdateNavigation"
                                        @update:checked="settingsForm.is_enabled = $event === true"
                                    />
                                    Menu enabled on public site
                                </label>
                                <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
                                    <Button
                                        v-if="canDeleteNavigation"
                                        type="button"
                                        variant="outline"
                                        class="h-[38px] rounded-[9px] border-[#f2c4c4] text-[13px] font-semibold text-[#dc2626] hover:bg-[#fef2f2]"
                                        @click="requestDeleteMenu(currentMenu)"
                                    >
                                        <Trash2 class="size-4" />
                                        Delete Menu
                                    </Button>
                                    <Button
                                        v-if="canUpdateNavigation"
                                        type="submit"
                                        class="ml-auto h-[38px] rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[13px] font-semibold text-white"
                                        :disabled="savingSettings"
                                    >
                                        {{ savingSettings ? 'Saving…' : 'Save Settings' }}
                                    </Button>
                                </div>
                            </form>
                        </section>

                        <section class="rounded-[14px] border border-[#e4e1ed] bg-white p-5 shadow-[0_1px_3px_rgba(22,18,42,0.03)]">
                            <div class="mb-4 flex items-center justify-between gap-2">
                                <div>
                                    <h2 class="text-[16px] font-bold text-[#141326]">All Menus</h2>
                                    <p class="mt-0.5 text-[12.5px] text-[#5c5872]">Overview of all navigation menus and assigned locations.</p>
                                </div>
                                <Button
                                    v-if="canCreateNavigation"
                                    type="button"
                                    size="sm"
                                    class="h-[34px] rounded-[8px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-3 text-[12px] font-semibold text-white"
                                    @click="openCreateMenuDialog"
                                >
                                    <Plus class="size-3.5" />
                                    New Menu
                                </Button>
                            </div>

                            <div class="overflow-x-auto rounded-[10px] border border-[#e5e2ef]">
                                <table class="w-full text-left text-[13px]">
                                    <thead class="border-b border-[#e5e2ef] bg-[#faf8fd] text-[12px] font-semibold text-[#4e4a63]">
                                        <tr>
                                            <th class="px-3.5 py-2.5">Menu</th>
                                            <th class="px-3.5 py-2.5">Locations</th>
                                            <th class="px-3.5 py-2.5">Items</th>
                                            <th class="px-3.5 py-2.5 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-[#efedf5]">
                                        <tr v-for="menu in menus" :key="menu.id" class="hover:bg-[#fcfbfe]">
                                            <td class="px-3.5 py-2.5">
                                                <div class="font-semibold text-[#171628]">{{ menu.name }}</div>
                                                <code class="text-[11px] text-[#6d6884]">{{ menu.key }}</code>
                                            </td>
                                            <td class="px-3.5 py-2.5">
                                                <div v-if="(menu.locations ?? []).length" class="flex flex-wrap gap-1">
                                                    <span
                                                        v-for="loc in menu.locations"
                                                        :key="loc"
                                                        class="rounded-full bg-[#efe7ff] px-2 py-0.5 text-[11px] font-semibold text-[#6d28d9]"
                                                    >
                                                        {{ loc }}
                                                    </span>
                                                </div>
                                                <span v-else class="text-xs text-[#8a859e]">—</span>
                                            </td>
                                            <td class="px-3.5 py-2.5 tabular-nums text-[#2d2b42]">{{ menu.items_count ?? 0 }}</td>
                                            <td class="px-3.5 py-2.5 text-right">
                                                <div class="inline-flex items-center gap-1.5">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        class="h-7 rounded-[7px] border-[#dcd8e8] px-2.5 text-[11.5px]"
                                                        @click="
                                                            selectedMenuId = menu.id;
                                                            activeTab = 'menus';
                                                            void loadActiveMenu(menu.id);
                                                        "
                                                    >
                                                        Edit
                                                    </Button>
                                                    <Button
                                                        v-if="canDeleteNavigation"
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        class="h-7 rounded-[7px] px-2 text-[11.5px] text-[#dc2626] hover:bg-red-50 hover:text-[#dc2626]"
                                                        @click="requestDeleteMenu(menu)"
                                                    >
                                                        Delete
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </div>
                </template>
            </main>
        </div>

        <!-- Add New Menu Modal -->
        <Dialog :open="createDialogOpen" @update:open="createDialogOpen = $event">
            <DialogContent class="rounded-[14px] border-[#e5e1ed] sm:max-w-md">
                <DialogHeader>
                    <DialogTitle class="text-[#141326]">Create New Menu</DialogTitle>
                    <DialogDescription class="text-[13px] text-[#5c5872]">
                        Give your navigation menu a name and optionally assign it to a theme location.
                    </DialogDescription>
                </DialogHeader>

                <form class="space-y-4 pt-1" @submit.prevent="onCreateMenuSubmit">
                    <div class="space-y-1.5">
                        <label for="new-menu-name" class="block text-[12.5px] font-semibold text-[#232136]">
                            Menu Name <span class="text-[#ef4444]">*</span>
                        </label>
                        <input
                            id="new-menu-name"
                            :value="createForm.name"
                            type="text"
                            required
                            placeholder="e.g. Main Menu"
                            class="h-[38px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                            @input="onCreateNameInput(($event.target as HTMLInputElement).value)"
                        />
                        <InputError :message="createFieldErrors.name" />
                    </div>

                    <div class="space-y-1.5">
                        <label for="new-menu-key" class="block text-[12.5px] font-semibold text-[#232136]">
                            Machine Key <span class="text-[#ef4444]">*</span>
                        </label>
                        <input
                            id="new-menu-key"
                            v-model="createForm.key"
                            type="text"
                            required
                            placeholder="main_menu"
                            class="h-[38px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 font-mono text-[12.5px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                            @input="createKeyManual = true"
                        />
                        <InputError :message="createFieldErrors.key" />
                    </div>

                    <div class="space-y-1.5">
                        <label for="new-menu-location" class="block text-[12.5px] font-semibold text-[#232136]">
                            Display Location (optional)
                        </label>
                        <select
                            id="new-menu-location"
                            v-model="createForm.location"
                            class="h-[38px] w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 text-[13px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                        >
                            <option value="">Unassigned</option>
                            <option v-for="loc in canonicalLocations" :key="loc.key" :value="loc.key">{{ loc.label }}</option>
                        </select>
                    </div>

                    <div class="space-y-1.5">
                        <label for="new-menu-desc" class="block text-[12.5px] font-semibold text-[#232136]">Description</label>
                        <textarea
                            id="new-menu-desc"
                            v-model="createForm.description"
                            rows="2"
                            placeholder="Optional notes"
                            class="w-full rounded-[8px] border border-[#dcd8e8] bg-white px-3 py-2 text-[13px] text-[#171628] outline-none focus:border-[#8b5cf6]"
                        />
                    </div>

                    <DialogFooter class="gap-2 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            class="rounded-[9px] border-[#dcd8e8]"
                            :disabled="creatingMenu"
                            @click="createDialogOpen = false"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            class="rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                            :disabled="creatingMenu"
                        >
                            {{ creatingMenu ? 'Creating…' : 'Create Menu' }}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>

        <!-- Manage Menus Quick Modal -->
        <Dialog :open="manageDialogOpen" @update:open="manageDialogOpen = $event">
            <DialogContent class="rounded-[14px] border-[#e5e1ed] sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle class="text-[#141326]">Manage Menus</DialogTitle>
                    <DialogDescription class="text-[13px] text-[#5c5872]">
                        Switch between menus, inspect assigned locations, or remove unused menus.
                    </DialogDescription>
                </DialogHeader>

                <div class="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                    <div
                        v-for="menu in menus"
                        :key="menu.id"
                        class="flex items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5"
                        :class="menu.id === selectedMenuId ? 'border-[#8b5cf6] bg-[#faf7ff]' : 'border-[#e5e2ef] bg-white'"
                    >
                        <div class="min-w-0 flex-1">
                            <p class="truncate text-[13.5px] font-bold text-[#171628]">{{ menu.name }}</p>
                            <p class="text-[11.5px] text-[#64607b]">
                                <code>{{ menu.key }}</code> · {{ menu.items_count ?? 0 }} items
                                <span v-if="(menu.locations ?? []).length"> · {{ (menu.locations ?? []).join(', ') }}</span>
                            </p>
                        </div>
                        <div class="flex shrink-0 items-center gap-1.5">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                class="h-8 rounded-[8px] border-[#dcd8e8] text-[12px]"
                                @click="
                                    onSelectMenuChange(menu.id);
                                    manageDialogOpen = false;
                                "
                            >
                                {{ menu.id === selectedMenuId ? 'Selected' : 'Edit' }}
                            </Button>
                            <Button
                                v-if="canDeleteNavigation"
                                type="button"
                                variant="ghost"
                                size="sm"
                                class="h-8 rounded-[8px] px-2 text-[#dc2626] hover:bg-red-50 hover:text-[#dc2626]"
                                @click="requestDeleteMenu(menu)"
                            >
                                <Trash2 class="size-3.5" />
                            </Button>
                        </div>
                    </div>
                </div>

                <DialogFooter class="justify-between gap-2 pt-2 sm:justify-between">
                    <Button
                        v-if="canCreateNavigation"
                        type="button"
                        class="rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white"
                        @click="
                            manageDialogOpen = false;
                            openCreateMenuDialog();
                        "
                    >
                        <Plus class="size-4" />
                        Add New Menu
                    </Button>
                    <Button type="button" variant="outline" class="rounded-[9px] border-[#dcd8e8]" @click="manageDialogOpen = false">
                        Close
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        <!-- Confirm Dialog -->
        <ConfirmDialog
            :open="confirmDialog.open"
            :title="confirmDialog.title"
            :description="confirmDialog.description"
            :confirm-label="confirmDialog.confirmLabel"
            variant="destructive"
            :loading="deleting"
            @update:open="confirmDialog.open = $event"
            @confirm="runConfirmAction"
        />
    </AppLayout>
</template>
