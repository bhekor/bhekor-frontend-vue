import { apiData } from './api';
import type { PaginationMeta } from '../types/content';
import type {
    CreateMenuItemPayload,
    CreateMenuPayload,
    MenuItemNode,
    MenuListParams,
    MenuLocationAssignment,
    NavigationMenu,
    ReorderMenuItemRow,
    UpdateMenuItemPayload,
    UpdateMenuPayload,
} from '../types/navigation';

const BASE = '/api/v1/navigation';

function toQuery(params: Record<string, unknown>): string {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') {
            return;
        }
        search.set(key, String(value));
    });
    const query = search.toString();
    return query ? `?${query}` : '';
}

export async function listMenus(params: MenuListParams = {}): Promise<{ items: NavigationMenu[]; meta: PaginationMeta }> {
    const envelope = await apiData<NavigationMenu[]>(`${BASE}/menus${toQuery({ ...params })}`);
    return {
        items: envelope.data,
        meta: envelope.meta as unknown as PaginationMeta,
    };
}

export async function getMenu(id: string): Promise<NavigationMenu> {
    const { data } = await apiData<NavigationMenu>(`${BASE}/menus/${encodeURIComponent(id)}`);
    return data;
}

export async function createMenu(payload: CreateMenuPayload): Promise<NavigationMenu> {
    const { data } = await apiData<NavigationMenu>(`${BASE}/menus`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateMenu(id: string, payload: UpdateMenuPayload): Promise<NavigationMenu> {
    const { data } = await apiData<NavigationMenu>(`${BASE}/menus/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deleteMenu(id: string): Promise<void> {
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/menus/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}

export async function listMenuItems(menuId: string): Promise<MenuItemNode[]> {
    const { data } = await apiData<MenuItemNode[]>(`${BASE}/menus/${encodeURIComponent(menuId)}/items`);
    return data;
}

export async function createMenuItem(menuId: string, payload: CreateMenuItemPayload): Promise<MenuItemNode> {
    const { data } = await apiData<MenuItemNode>(`${BASE}/menus/${encodeURIComponent(menuId)}/items`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function updateMenuItem(menuId: string, itemId: string, payload: UpdateMenuItemPayload): Promise<MenuItemNode> {
    const { data } = await apiData<MenuItemNode>(`${BASE}/menus/${encodeURIComponent(menuId)}/items/${encodeURIComponent(itemId)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
    });
    return data;
}

export async function deleteMenuItem(menuId: string, itemId: string): Promise<void> {
    await apiData<{ id: string; deleted: boolean }>(`${BASE}/menus/${encodeURIComponent(menuId)}/items/${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
    });
}

export async function reorderMenuItems(menuId: string, items: ReorderMenuItemRow[]): Promise<NavigationMenu> {
    const { data } = await apiData<NavigationMenu>(`${BASE}/menus/${encodeURIComponent(menuId)}/items/reorder`, {
        method: 'PUT',
        body: JSON.stringify({ items }),
    });
    return data;
}

export async function listMenuLocations(): Promise<MenuLocationAssignment[]> {
    const { data } = await apiData<MenuLocationAssignment[]>(`${BASE}/locations`);
    return data;
}

export async function assignMenuLocation(location: string, menuId: string): Promise<MenuLocationAssignment> {
    const { data } = await apiData<MenuLocationAssignment>(`${BASE}/locations/${encodeURIComponent(location)}`, {
        method: 'PUT',
        body: JSON.stringify({ menu_id: menuId }),
    });
    return data;
}

export async function unassignMenuLocation(location: string): Promise<{ key: string; menu: null; unassigned: boolean }> {
    const { data } = await apiData<{ key: string; menu: null; unassigned: boolean }>(`${BASE}/locations/${encodeURIComponent(location)}`, {
        method: 'DELETE',
    });
    return data;
}
