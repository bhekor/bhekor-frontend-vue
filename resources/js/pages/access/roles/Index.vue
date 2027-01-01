<script setup lang="ts">
/**
 * Roles command center.
 * Visual design is locked — wire behaviour without changing layout or styling.
 */
import RoleForm from '@/components/access/RoleForm.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, apiFieldErrorsToMap } from '@/lib/api';
import {
    createRole,
    deleteRole,
    getRole,
    listPermissionGroups,
    listRoles,
    syncRolePermissions,
    updateRole,
} from '@/lib/identity-api';
import { listUsers } from '@/lib/users-api';
import type { DirectoryUser, PermissionItem, RoleItem } from '@/types/identity';
import { Head, Link } from '@inertiajs/vue3';
import {
    ArrowUpFromLine,
    ChevronLeft,
    ChevronRight,
    CircleHelp,
    Copy,
    Crown,
    FileText,
    Layers3,
    Pencil,
    Plus,
    Search,
    ShieldCheck,
    Trash2,
    User,
    UserPlus,
    UsersRound,
    Zap,
} from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';

type PermissionRow = [string, string, string];
type ConfirmAction = {
    kind: 'delete' | 'save-permissions' | 'revoke-all' | 'duplicate';
    title: string;
    description: string;
    variant: 'default' | 'destructive';
    confirmLabel: string;
};

const { canViewRoles, canCreateRoles, canUpdateRoles, canDeleteRoles, canManageRolePermissions, canViewUsers } = useCmsPermissions();
const usersTotal = ref(0);

const roles = ref<RoleItem[]>([]);
const loading = ref(true);
const saving = ref(false);
const savingPermissions = ref(false);
const loadingRoleDetail = ref(false);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const forbidden = ref(false);
const fieldErrors = ref<Record<string, string>>({});
const roleSearch = ref('');
const activeRoleId = ref('');
const showForm = ref(false);
const editing = ref<RoleItem | null>(null);
const roleTab = ref<'Permissions' | 'Users' | 'Role Settings'>('Permissions');
const permissionSearch = ref('');
const rolePermissionPage = ref(1);
const rolePermissionSelected = ref<string[]>([]);
const catalogPermissions = ref<PermissionRow[]>([]);
const roleUsers = ref<DirectoryUser[]>([]);
const loadingRoleUsers = ref(false);
const confirmOpen = ref(false);
const confirmAction = ref<ConfirmAction | null>(null);

const filteredRoles = computed(() =>
    roles.value.filter((role) => `${role.name} ${role.key}`.toLowerCase().includes(roleSearch.value.toLowerCase())),
);
const activeRole = computed(() => filteredRoles.value.find((role) => role.id === activeRoleId.value) ?? filteredRoles.value[0] ?? roles.value[0] ?? null);

const filteredRolePermissions = computed(() =>
    catalogPermissions.value.filter((item) => {
        const query = permissionSearch.value.trim().toLowerCase();
        if (!query) return true;
        return item[0].toLowerCase().includes(query) || item[1].toLowerCase().includes(query) || item[2].toLowerCase().includes(query);
    }),
);
const visibleRolePermissions = computed(() => filteredRolePermissions.value.slice((rolePermissionPage.value - 1) * 10, rolePermissionPage.value * 10));
const rolePermissionPageCount = computed(() => Math.max(1, Math.ceil(filteredRolePermissions.value.length / 10)));
const rolePermissionPageItems = computed<(number | string)[]>(() => {
    const total = rolePermissionPageCount.value;
    if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
    const window = Array.from({ length: 5 }, (_, i) => i + 1);
    if (total > 5) return [...window, '…', total];
    return window;
});
const allVisibleRolePermissionsSelected = computed(() => {
    if (!visibleRolePermissions.value.length || !rolePermissionSelected.value.length) return false;
    if (visibleRolePermissions.value.every((item) => rolePermissionSelected.value.includes(item[0]))) return true;
    if (visibleRolePermissions.value.some((item) => rolePermissionSelected.value.includes(item[0]))) return 'indeterminate' as const;
    return false;
});
const permissionsDirty = computed(() => {
    const current = [...(activeRole.value?.permissions ?? [])].sort().join(',');
    const next = [...rolePermissionSelected.value].sort().join(',');
    return current !== next;
});

function roleIcon(key: string) {
    if (key === 'administrator') return Crown;
    if (key === 'shop_manager') return Layers3;
    if (key === 'author') return User;
    if (key === 'contributor') return Pencil;
    if (key === 'subscriber') return UsersRound;
    return FileText;
}

function formatDateTime(value: string | null | undefined): string {
    if (!value) return '—';
    return new Intl.DateTimeFormat('en', {
        month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
    }).format(new Date(value));
}

function toggleRolePermission(key: string, checked: boolean | 'indeterminate') {
    if (!canManageRolePermissions.value) return;
    rolePermissionSelected.value = checked === true
        ? [...new Set([...rolePermissionSelected.value, key])]
        : rolePermissionSelected.value.filter((item) => item !== key);
}

function toggleVisibleRolePermissions(checked: boolean | 'indeterminate') {
    if (!canManageRolePermissions.value) return;
    const keys = visibleRolePermissions.value.map((item) => item[0]);
    rolePermissionSelected.value = checked === true
        ? [...new Set([...rolePermissionSelected.value, ...keys])]
        : rolePermissionSelected.value.filter((key) => !keys.includes(key));
}

async function load() {
    if (!canViewRoles.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }

    loading.value = true;
    error.value = null;
    forbidden.value = false;

    try {
        const [rolesResult, groups] = await Promise.all([
            listRoles({ per_page: 100, sort: 'name' }),
            listPermissionGroups().catch(() => []),
        ]);
        roles.value = rolesResult.items;
        catalogPermissions.value = groups.flatMap((group) =>
            (group.permissions ?? []).map((permission: PermissionItem): PermissionRow => [
                permission.key,
                permission.description || permission.name,
                group.name,
            ]),
        );
        if (!activeRoleId.value && roles.value[0]) activeRoleId.value = roles.value[0].id;
        else if (activeRoleId.value && !roles.value.some((role) => role.id === activeRoleId.value)) {
            activeRoleId.value = roles.value[0]?.id ?? '';
        }
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
        else error.value = err instanceof ApiClientError ? err.message : 'Unable to load roles.';
        roles.value = [];
    } finally {
        loading.value = false;
    }
}

async function loadUsersTotal() {
    if (!canViewUsers.value) return;
    try {
        const result = await listUsers({ per_page: 1 });
        usersTotal.value = result.meta.total;
    } catch {
        usersTotal.value = 0;
    }
}

let detailRequest = 0;
async function loadActiveRoleDetail() {
    const request = ++detailRequest;
    loadingRoleDetail.value = false;
    const role = activeRole.value;
    if (!role) {
        rolePermissionSelected.value = [];
        roleUsers.value = [];
        return;
    }

    loadingRoleDetail.value = true;
    try {
        const detail = await getRole(role.id);
        if (request !== detailRequest || activeRole.value?.id !== role.id) return;
        roles.value = roles.value.map((item) => (item.id === detail.id ? { ...item, ...detail } : item));
        rolePermissionSelected.value = [...(detail.permissions ?? [])];
    } catch (err) {
        if (request !== detailRequest || activeRole.value?.id !== role.id) return;
        error.value = err instanceof ApiClientError ? err.message : 'Unable to load role details.';
    } finally {
        if (request === detailRequest) loadingRoleDetail.value = false;
    }
}

async function loadRoleUsers() {
    const role = activeRole.value;
    if (!role || !canViewUsers.value) {
        roleUsers.value = [];
        return;
    }
    loadingRoleUsers.value = true;
    try {
        const result = await listUsers({ role: role.key, per_page: 50, sort: 'name' });
        roleUsers.value = result.items;
        roles.value = roles.value.map((item) =>
            item.id === role.id ? { ...item, users_count: result.meta.total } : item,
        );
    } catch {
        roleUsers.value = [];
    } finally {
        loadingRoleUsers.value = false;
    }
}

function openCreate() {
    editing.value = null;
    showForm.value = true;
    fieldErrors.value = {};
    flash.value = null;
}

function openEdit(role: RoleItem) {
    editing.value = role;
    showForm.value = false;
    activeRoleId.value = role.id;
    roleTab.value = 'Role Settings';
    fieldErrors.value = {};
    flash.value = null;
}

async function onSubmit(payload: { key: string; name: string; description: string | null }) {
    saving.value = true;
    error.value = null;
    fieldErrors.value = {};
    flash.value = null;

    try {
        const target = editing.value ?? (showForm.value ? null : activeRole.value);
        if (target) {
            const updated = await updateRole(target.id, {
                name: payload.name,
                description: payload.description,
            });
            roles.value = roles.value.map((role) => (role.id === updated.id ? { ...role, ...updated } : role));
            flash.value = 'Role updated.';
        } else {
            const created = await createRole(payload);
            flash.value = 'Role created.';
            await load();
            activeRoleId.value = created.id;
        }
        showForm.value = false;
        editing.value = null;
    } catch (err) {
        if (err instanceof ApiClientError) {
            fieldErrors.value = apiFieldErrorsToMap(err);
            error.value = err.message;
        } else {
            error.value = 'Unable to save role.';
        }
    } finally {
        saving.value = false;
    }
}

function requestRemove(role: RoleItem) {
    if (!canDeleteRoles.value || role.is_system) return;
    confirmAction.value = {
        kind: 'delete',
        title: `Delete role “${role.name}”?`,
        description: 'This cannot be undone. Users currently assigned this role will lose it.',
        variant: 'destructive',
        confirmLabel: 'Delete role',
    };
    confirmOpen.value = true;
}

function requestSavePermissions() {
    if (!activeRole.value || !canManageRolePermissions.value || !permissionsDirty.value) return;
    confirmAction.value = {
        kind: 'save-permissions',
        title: 'Save role permissions?',
        description: `Replace permissions for “${activeRole.value.name}” with the selected set.`,
        variant: 'default',
        confirmLabel: 'Save permissions',
    };
    confirmOpen.value = true;
}

function requestRevokeAll() {
    if (!activeRole.value || !canManageRolePermissions.value) return;
    confirmAction.value = {
        kind: 'revoke-all',
        title: 'Revoke all permissions?',
        description: `Remove every permission from “${activeRole.value.name}”.`,
        variant: 'destructive',
        confirmLabel: 'Revoke all',
    };
    confirmOpen.value = true;
}

function requestDuplicate() {
    if (!activeRole.value || !canCreateRoles.value) return;
    confirmAction.value = {
        kind: 'duplicate',
        title: 'Duplicate role?',
        description: `Create a custom copy of “${activeRole.value.name}” with the same permissions.`,
        variant: 'default',
        confirmLabel: 'Duplicate',
    };
    confirmOpen.value = true;
}

async function runConfirmedAction() {
    if (!confirmAction.value || !activeRole.value) return;
    const role = activeRole.value;
    error.value = null;
    flash.value = null;

    try {
        if (confirmAction.value.kind === 'delete') {
            await deleteRole(role.id);
            flash.value = 'Role deleted.';
            confirmOpen.value = false;
            confirmAction.value = null;
            roles.value = roles.value.filter((item) => item.id !== role.id);
            await load();
            return;
        }

        if (confirmAction.value.kind === 'duplicate') {
            saving.value = true;
            const keyBase = `${role.key}_copy`.slice(0, 48);
            const created = await createRole({
                key: keyBase,
                name: `${role.name} Copy`,
                description: role.description,
                permissions: [...(role.permissions ?? rolePermissionSelected.value)],
            });
            flash.value = 'Role duplicated.';
            confirmOpen.value = false;
            confirmAction.value = null;
            await load();
            activeRoleId.value = created.id;
            return;
        }

        savingPermissions.value = true;
        const nextPermissions = confirmAction.value.kind === 'revoke-all' ? [] : rolePermissionSelected.value;
        const updated = await syncRolePermissions(role.id, nextPermissions);
        roles.value = roles.value.map((item) => (item.id === updated.id ? { ...item, ...updated } : item));
        if (activeRole.value?.id === updated.id) rolePermissionSelected.value = [...(updated.permissions ?? nextPermissions)];
        flash.value = confirmAction.value.kind === 'revoke-all' ? 'All permissions revoked.' : 'Role permissions updated.';
        confirmOpen.value = false;
        confirmAction.value = null;
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Unable to complete that action.';
    } finally {
        saving.value = false;
        savingPermissions.value = false;
    }
}

function exportRoles() {
    const rows = roles.value.map((role) =>
        `${JSON.stringify(role.name)},${JSON.stringify(role.key)},${role.is_system ? 'System' : 'Custom'},${role.users_count ?? 0},${JSON.stringify(role.description ?? '')}`,
    );
    const csv = ['Name,Key,Type,Users,Description', ...rows].join('\n');
    const href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = 'branble-roles.csv';
    anchor.click();
    URL.revokeObjectURL(href);
}

function copyRoleKey() {
    if (!activeRole.value?.key) return;
    void navigator.clipboard?.writeText(activeRole.value.key);
    flash.value = 'Role key copied.';
    window.setTimeout(() => {
        if (flash.value === 'Role key copied.') flash.value = null;
    }, 2000);
}

watch(permissionSearch, () => { rolePermissionPage.value = 1; });
watch(() => activeRole.value?.id, () => {
    if (!editing.value) roleTab.value = 'Permissions';
    rolePermissionPage.value = 1;
    showForm.value = false;
    void loadActiveRoleDetail();
    if (roleTab.value === 'Users') void loadRoleUsers();
});
watch(roleTab, (tab) => {
    if (tab === 'Users') void loadRoleUsers();
});

onMounted(async () => {
    await Promise.all([load(), loadUsersTotal()]);

});
</script>

<template>
    <Head title="Roles" />
    <AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="space-y-4 p-4 md:p-5">
                <div class="flex flex-wrap items-center justify-between gap-4"><div class="flex items-center gap-3"><Link :href="adminUrl('/users')" class="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#ded9ec] bg-white"><ChevronLeft class="size-5"/></Link><span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#eee5ff] text-violet-700"><UsersRound class="size-[22px]"/></span><div><h1 class="text-[22px] font-extrabold tracking-tight">Roles</h1><p class="text-[14px]">Create and manage roles, and assign permissions to control access across the system.</p></div></div><div class="flex gap-2"><Button variant="outline" class="h-11 rounded-[10px] border-[#dad5e9] bg-white" @click="exportRoles"><ArrowUpFromLine class="size-4"/>Export Roles</Button><Button v-if="canCreateRoles" type="button" class="h-11 rounded-[10px] border border-[#5716cf] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold text-white shadow-none transition-colors hover:from-[#9748f5] hover:to-[#7125e4] active:from-[#7426dc] active:to-[#5714c7] focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" @click="openCreate"><Plus class="size-[18px]"/>Add Role</Button></div></div>
                <nav class="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec]/80 bg-white/80 p-1"><Link :href="adminUrl('/users')" class="flex h-[38px] items-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold">Users<span class="rounded-full bg-[#f0eef5] px-2 py-0.5 text-[11px]">{{ usersTotal }}</span></Link><Link :href="adminUrl('/access/roles')" class="flex h-[38px] items-center gap-2 rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[14px] font-semibold text-white">Roles<span class="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">{{ roles.length }}</span></Link><Link :href="adminUrl('/access/permissions')" class="flex h-[38px] items-center rounded-[10px] px-4 text-[14px] font-semibold">Permissions</Link><Link :href="adminUrl('/users?tab=logs')" class="flex h-[38px] items-center rounded-[10px] px-4 text-[14px] font-semibold">Access Logs</Link></nav>
                <p v-if="error || forbidden" class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{{ error || 'You do not have permission to view roles.' }}</p><p v-if="flash" class="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{{ flash }}</p>
                <section v-if="showForm && !editing" class="rounded-[12px] border border-[#e2dfeb] bg-white p-4"><h2 class="mb-3 font-bold">Create role</h2><RoleForm mode="create" :saving="saving" :errors="fieldErrors" @submit="onSubmit" @cancel="showForm = false; editing = null"/></section>
                <div v-if="loading" class="grid gap-4 xl:grid-cols-[330px_minmax(480px,1fr)_320px]"><div v-for="i in 3" :key="i" class="h-[620px] animate-pulse rounded-[13px] bg-white"/></div>
                <div v-else-if="!forbidden" class="grid items-stretch gap-3 xl:grid-cols-[330px_minmax(480px,1fr)_320px]">
                    <section class="sticky top-[74px] h-[calc(100vh-90px)] overflow-y-auto rounded-[13px] border border-[#e2dff0] bg-white p-3">
                        <h2 class="mb-3 text-[17px] font-extrabold">Roles ({{ roles.length }})</h2>
                        <div class="relative mb-3"><Search class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#323047]"/><input v-model="roleSearch" class="h-[38px] w-full rounded-[9px] border border-[#d8d4e8] bg-white pl-9 pr-3 text-[12px] outline-none focus:ring-2 focus:ring-violet-300" placeholder="Search roles..." aria-label="Search roles"/></div>
                        <div v-if="!filteredRoles.length" class="rounded-[10px] border border-dashed border-[#e2dff0] p-6 text-center text-[12px] text-[#6d6a80]">No roles found.</div>
                        <div v-else class="space-y-1">
                            <button v-for="role in filteredRoles" :key="role.id" class="flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2.5 text-left" :class="(activeRole?.id ?? '')===role.id?'bg-gradient-to-b from-[#8d2cff] to-[#5c00ed] text-white':'hover:bg-[#f8f5ff]'" @click="activeRoleId=role.id">
                                <span class="flex size-10 shrink-0 items-center justify-center rounded-[9px]" :class="activeRole?.id===role.id?'bg-white/15':'bg-[#f3eaff] text-violet-700'"><component :is="roleIcon(role.key)" class="size-6"/></span>
                                <span class="min-w-0 flex-1"><b class="block text-[14px]">{{ role.name }}</b><small class="block truncate text-[11px] opacity-80">{{ role.description }}</small></span>
                                <span class="rounded-full px-2 py-0.5 text-[10px]" :class="activeRole?.id===role.id?'bg-white/20':'bg-[#f0e7ff] text-violet-700'">{{ role.is_system?'System':'Custom' }}</span>
                            </button>
                        </div>
                    </section>

                    <section class="min-w-0 overflow-hidden rounded-[13px] border border-[#e2dff0] bg-white">
                        <template v-if="activeRole">
                            <div class="flex flex-wrap items-center gap-3 border-b border-[#eeebf4] p-3">
                                <span class="flex size-12 items-center justify-center rounded-[10px] bg-[#f0e6ff] text-violet-700"><component :is="roleIcon(activeRole.key)" class="size-7"/></span>
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-2"><h2 class="text-[20px] font-extrabold">{{ activeRole.name }}</h2><span class="rounded-full bg-[#eee5ff] px-2.5 py-1 text-[10px] font-bold text-violet-800">{{ activeRole.is_system?'System Role':'Custom Role' }}</span></div>
                                    <p class="text-[12px]">{{ activeRole.description }}</p>
                                </div>
                                <Button v-if="canUpdateRoles" variant="outline" class="h-10 rounded-[9px] border-[#ddd8eb]" @click="openEdit(activeRole)"><Pencil class="size-4"/>Edit Role</Button>
                            </div>
                            <div class="flex items-center gap-1.5 border-b border-[#eeebf4] px-2 py-1">
                                <button v-for="tab in (['Permissions','Users','Role Settings'] as const)" :key="tab" class="rounded-[9px] px-4 py-2 text-[13px] font-semibold" :class="roleTab===tab?'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white':'hover:bg-violet-50'" @click="roleTab=tab">
                                    {{ tab }}<span v-if="tab==='Users'" class="ml-2 rounded-full px-2 py-0.5 text-[10px]" :class="roleTab===tab?'bg-white/20':'bg-[#f0eef6]'">{{ activeRole.users_count ?? roleUsers.length }}</span>
                                </button>
                            </div>

                            <template v-if="roleTab === 'Permissions'">
                                <div class="flex flex-wrap items-center gap-2 p-3">
                                    <div class="mr-auto"><h3 class="text-[16px] font-extrabold">Role Permissions</h3><p class="text-[11px]">Permissions granted to this role across the system.</p></div>
                                    <label class="relative"><Search class="absolute left-3 top-1/2 size-4 -translate-y-1/2"/><input v-model="permissionSearch" class="h-9 w-[200px] rounded-[9px] border border-[#d8d4e8] bg-white pl-9 pr-2 text-[11px] outline-none focus:ring-2 focus:ring-violet-300" placeholder="Search permissions..." aria-label="Search permissions"/></label>
                                    <span class="rounded-[9px] bg-[#f1edff] px-3 py-2 text-center text-[11px]"><b class="block text-[15px]">{{ catalogPermissions.length }}</b>Total</span>
                                    <span class="rounded-[9px] bg-[#e6f8eb] px-3 py-2 text-center text-[11px] text-green-800"><b class="block text-[15px]">{{ rolePermissionSelected.length }}</b>Granted</span>
                                    <Button v-if="canManageRolePermissions" class="h-9 rounded-[9px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-[11px] text-white shadow-none" :disabled="!permissionsDirty || savingPermissions || loadingRoleDetail" @click="requestSavePermissions">Save Changes</Button>
                                </div>
                                <div class="mx-3 overflow-x-auto rounded-[10px] border border-[#e3dff0]">
                                    <div v-if="loadingRoleDetail" class="space-y-2 p-4"><div v-for="i in 6" :key="i" class="h-8 animate-pulse rounded bg-[#f4f2fa]"/></div>
                                    <table v-else class="w-full min-w-[550px] text-left text-[11px]">
                                        <thead class="bg-[#f4f2fa] font-bold"><tr><th class="w-10 px-3 py-2"><Checkbox :checked="allVisibleRolePermissionsSelected" aria-label="Select all role permissions" @update:checked="toggleVisibleRolePermissions"/></th><th class="px-3 py-2">Permission ↕</th><th class="px-3 py-2">Description</th><th class="px-3 py-2">Module ↕</th></tr></thead>
                                        <tbody>
                                            <tr v-for="row in visibleRolePermissions" :key="row[0]" class="border-t border-[#e9e5f2]">
                                                <td class="px-3 py-1.5"><Checkbox :checked="rolePermissionSelected.includes(row[0])" :aria-label="`Select ${row[0]}`" :disabled="!canManageRolePermissions" @update:checked="(value)=>toggleRolePermission(row[0],value)"/></td>
                                                <td class="px-3 py-1.5"><code class="rounded-full bg-[#efe5ff] px-2.5 py-1 font-bold text-violet-800">{{ row[0] }}</code></td>
                                                <td class="px-3 py-1.5">{{ row[1] }}</td>
                                                <td class="px-3 py-1.5"><span class="rounded-full bg-[#eee7ff] px-2.5 py-1 text-violet-800">▤ {{ row[2] }}</span></td>
                                            </tr>
                                            <tr v-if="!visibleRolePermissions.length"><td colspan="4" class="px-4 py-8 text-center text-[#6d6a80]">No permissions match your search.</td></tr>
                                        </tbody>
                                    </table>
                                </div>
                                <footer class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#eeeaf4] px-3 py-3 text-[11px]">
                                    <label class="flex items-center gap-2"><Checkbox :checked="allVisibleRolePermissionsSelected" @update:checked="toggleVisibleRolePermissions"/>Select All ({{ catalogPermissions.length }})</label>
                                    <span>Showing {{ filteredRolePermissions.length ? (rolePermissionPage-1)*10+1 : 0 }}–{{ Math.min(rolePermissionPage*10,filteredRolePermissions.length) }} of {{ filteredRolePermissions.length }}</span>
                                    <div class="flex h-[36px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1">
                                        <button class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40" :disabled="rolePermissionPage<=1" aria-label="Previous permission page" @click="rolePermissionPage=Math.max(1,rolePermissionPage-1)"><ChevronLeft class="size-4"/></button>
                                        <button v-for="item in rolePermissionPageItems" :key="item" :disabled="item==='…'" class="size-8 rounded-md text-[11px]" :class="item===rolePermissionPage?'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white':item==='…'?'cursor-default':'hover:bg-[#f2eaff]'" @click="typeof item==='number'&&(rolePermissionPage=item)">{{ item }}</button>
                                        <button class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40" :disabled="rolePermissionPage>=rolePermissionPageCount" aria-label="Next permission page" @click="rolePermissionPage=Math.min(rolePermissionPageCount,rolePermissionPage+1)"><ChevronRight class="size-4"/></button>
                                    </div>
                                </footer>
                            </template>

                            <template v-else-if="roleTab === 'Users'">
                                <div class="p-3">
                                    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <div><h3 class="text-[16px] font-extrabold">Assigned Users</h3><p class="text-[11px]">Users currently assigned the {{ activeRole.name }} role.</p></div>
                                        <Button as-child variant="outline" class="h-9 rounded-[9px] border-[#ddd8eb] text-[11px]"><Link :href="adminUrl(`/users?role=${encodeURIComponent(activeRole.key)}`)"><UserPlus class="size-3.5"/>Assign Users</Link></Button>
                                    </div>
                                    <div v-if="loadingRoleUsers" class="space-y-2"><div v-for="i in 4" :key="i" class="h-12 animate-pulse rounded-lg bg-[#f4f2fa]"/></div>
                                    <div v-else-if="!roleUsers.length" class="rounded-[10px] border border-dashed border-[#e2dff0] p-8 text-center text-[12px] text-[#6d6a80]">No users are assigned this role yet.</div>
                                    <div v-else class="overflow-x-auto rounded-[10px] border border-[#e3dff0]">
                                        <table class="w-full min-w-[480px] text-left text-[12px]">
                                            <thead class="bg-[#f4f2fa] font-bold"><tr><th class="px-3 py-2">User</th><th class="px-3 py-2">Status</th><th class="px-3 py-2">Joined</th><th class="px-3 py-2"></th></tr></thead>
                                            <tbody>
                                                <tr v-for="user in roleUsers" :key="user.id" class="border-t border-[#e9e5f2]">
                                                    <td class="px-3 py-2.5"><div class="min-w-0"><Link :href="adminUrl(`/users/${user.id}`)" class="block truncate font-semibold hover:text-violet-700">{{ user.name }}</Link><p class="truncate text-[11px] text-[#6d6a80]">{{ user.email }}</p></div></td>
                                                    <td class="px-3 py-2.5"><span class="rounded-full px-2.5 py-1 text-[11px] font-semibold" :class="user.is_active?'bg-[#e2f7e9] text-[#12652d]':'bg-[#efedf5] text-[#555267]'">{{ user.is_active?'Active':'Inactive' }}</span></td>
                                                    <td class="px-3 py-2.5 text-[11px]">{{ formatDateTime(user.created_at) }}</td>
                                                    <td class="px-3 py-2.5 text-right"><Link :href="adminUrl(`/users/${user.id}/access`)" class="text-[11px] font-semibold text-violet-700 hover:underline">Manage access</Link></td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </template>

                            <template v-else>
                                <div class="p-4">
                                    <h3 class="mb-3 text-[16px] font-extrabold">Role Settings</h3>
                                    <RoleForm
                                        v-if="canUpdateRoles"
                                        mode="edit"
                                        :initial="{ key: activeRole.key, name: activeRole.name, description: activeRole.description }"
                                        :system-locked="!!activeRole.is_system"
                                        :saving="saving"
                                        :errors="fieldErrors"
                                        @submit="onSubmit"
                                        @cancel="roleTab = 'Permissions'"
                                    />
                                    <p v-else class="text-[12px] text-[#6d6a80]">You do not have permission to edit this role.</p>
                                </div>
                            </template>
                        </template>
                        <div v-else class="flex min-h-[420px] items-center justify-center p-8 text-sm text-[#6d6a80]">Select a role to manage permissions.</div>
                    </section>

                    <aside class="space-y-3">
                        <section class="rounded-[13px] border border-[#e2dff0] bg-white p-3.5">
                            <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold"><span class="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700"><CircleHelp class="size-5"/></span>Role Information</h2>
                            <dl v-if="activeRole" class="space-y-3 text-[12px]">
                                <div class="flex justify-between gap-3"><dt>Name</dt><dd class="font-semibold">{{ activeRole.name }}</dd></div>
                                <div class="flex justify-between gap-3"><dt>Slug</dt><dd class="rounded-full bg-[#efe5ff] px-2 text-violet-800">{{ activeRole.key }} <button type="button" class="inline align-middle" aria-label="Copy role key" @click="copyRoleKey"><Copy class="inline size-3"/></button></dd></div>
                                <div class="flex justify-between gap-3"><dt>Type</dt><dd class="font-semibold">{{ activeRole.is_system?'System Role':'Custom Role' }}</dd></div>
                                <div><dt class="mb-1">Description</dt><dd class="rounded-lg border border-[#e0daf0] bg-[#faf8ff] p-2">{{ activeRole.description || '—' }}</dd></div>
                                <div class="flex justify-between gap-3"><dt>Created</dt><dd>{{ formatDateTime(activeRole.created_at) }}</dd></div>
                                <div class="flex justify-between gap-3"><dt>Updated</dt><dd>{{ formatDateTime(activeRole.updated_at) }}</dd></div>
                            </dl>
                        </section>
                        <section class="rounded-[13px] border border-[#e2dff0] bg-white p-3.5">
                            <h2 class="mb-2 flex items-center gap-2 text-[16px] font-extrabold"><span class="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700"><Zap class="size-5"/></span>Role Actions</h2>
                            <div class="divide-y divide-[#efedf3]">
                                <Link v-if="activeRole" :href="adminUrl(`/users?role=${encodeURIComponent(activeRole.key)}`)" class="flex h-[46px] w-full items-center gap-3 text-left text-[12px]"><UserPlus class="size-5 text-violet-700"/>Assign Users<ChevronRight class="ml-auto size-4"/></Link>
                                <button type="button" class="flex h-[46px] w-full items-center gap-3 text-left text-[12px]" :disabled="!canCreateRoles || !activeRole" @click="requestDuplicate"><Copy class="size-5 text-violet-700"/>Duplicate Role<ChevronRight class="ml-auto size-4"/></button>
                                <button type="button" class="flex h-[46px] w-full items-center gap-3 text-left text-[12px]" :disabled="!canManageRolePermissions || !activeRole" @click="requestRevokeAll"><ShieldCheck class="size-5 text-violet-700"/>Revoke All Permissions<ChevronRight class="ml-auto size-4"/></button>
                                <button v-if="canDeleteRoles && activeRole && !activeRole.is_system" type="button" class="flex h-[46px] w-full items-center gap-3 text-left text-[12px] text-red-700" @click="requestRemove(activeRole)"><Trash2 class="size-5"/>Delete Role<ChevronRight class="ml-auto size-4"/></button>
                            </div>
                        </section>
                    </aside>
                </div>
            </main>
        </div>

        <ConfirmDialog
            v-model:open="confirmOpen"
            :title="confirmAction?.title"
            :description="confirmAction?.description"
            :confirm-label="confirmAction?.confirmLabel"
            :variant="confirmAction?.variant ?? 'default'"
            :loading="saving || savingPermissions"
            @confirm="runConfirmedAction"
        />
    </AppLayout>
</template>
