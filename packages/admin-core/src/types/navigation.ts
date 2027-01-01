/**
 * TypeScript contracts for the Navigation API (`/api/v1/navigation`).
 */

export type MenuItemType = 'content' | 'external' | 'custom' | 'taxonomy';

/** Core keys are 'primary' | 'footer' | 'mobile' | 'secondary'; themes may declare more. */
export type MenuLocationKey = string;

export interface MenuContentRef {
    id: string | null;
    title: string | null;
    slug: string | null;
    status: string | null;
    content_type: string | null;
    available: boolean;
}

export interface MenuTermRef {
    id: string | null;
    name: string | null;
    slug: string | null;
    taxonomy: string | null;
    available: boolean;
}

export interface MenuItemNode {
    id: string;
    parent_id: string | null;
    label: string;
    type: MenuItemType;
    content_id: string | null;
    content?: MenuContentRef | null;
    term_id?: string | null;
    term?: MenuTermRef | null;
    url: string | null;
    target: string | null;
    css_class: string | null;
    sort_order: number;
    is_enabled: boolean;
    children?: MenuItemNode[];
    created_at: string | null;
    updated_at: string | null;
}

export interface NavigationMenu {
    id: string;
    key: string;
    name: string;
    description: string | null;
    location: string | null;
    locations?: string[];
    is_enabled: boolean;
    items_count?: number;
    items?: MenuItemNode[];
    created_at: string | null;
    updated_at: string | null;
}

export interface MenuLocationAssignment {
    key: MenuLocationKey;
    label: string;
    description: string;
    source?: 'core' | 'theme' | 'core+theme' | string;
    theme_id?: string | null;
    theme_name?: string | null;
    menu: {
        id: string;
        key: string;
        name: string;
        is_enabled: boolean;
    } | null;
}

export interface MenuListParams {
    page?: number;
    per_page?: number;
    q?: string;
    sort?: string;
    enabled?: boolean | number;
    location?: string;
}

export interface CreateMenuPayload {
    key: string;
    name: string;
    description?: string | null;
    location?: string | null;
    is_enabled?: boolean;
}

export interface UpdateMenuPayload {
    key?: string;
    name?: string;
    description?: string | null;
    location?: string | null;
    is_enabled?: boolean;
}

export interface CreateMenuItemPayload {
    label: string;
    type: MenuItemType;
    parent_id?: string | null;
    content_id?: string | null;
    term_id?: string | null;
    url?: string | null;
    target?: string | null;
    css_class?: string | null;
    sort_order?: number;
    is_enabled?: boolean;
}

export interface UpdateMenuItemPayload {
    label?: string;
    type?: MenuItemType;
    parent_id?: string | null;
    content_id?: string | null;
    term_id?: string | null;
    url?: string | null;
    target?: string | null;
    css_class?: string | null;
    sort_order?: number;
    is_enabled?: boolean;
}

export interface ReorderMenuItemRow {
    id: string;
    parent_id: string | null;
    sort_order: number;
}
