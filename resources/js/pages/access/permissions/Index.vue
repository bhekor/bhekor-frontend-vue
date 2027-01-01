<script setup lang="ts">
/**
 * Permissions registry browser.
 * Visual design is locked — wire behaviour without changing layout or styling.
 */
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { listPermissionGroups, listRoles } from '@/lib/identity-api';
import { listUsers } from '@/lib/users-api';
import type { PermissionGroupItem, RoleItem } from '@/types/identity';
import { Head, Link } from '@inertiajs/vue3';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Copy,
    FileText,
    Image as ImageIcon,
    Layers3,
    Plus,
    Puzzle,
    Search,
    Settings,
    Shield,
    ShieldCheck,
    UsersRound,
    UserPlus,
    Zap,
} from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';

const CATEGORY_ICONS: Record<string, typeof Layers3> = {
    '': Layers3,
    content: FileText,
    media: ImageIcon,
    builder: Layers3,
    extensions: Puzzle,
    identity: UsersRound,
    users: UsersRound,
    settings: Settings,
    system: Shield,
};

const { canViewRoles, canViewUsers } = useCmsPermissions();

const groups = ref<PermissionGroupItem[]>([]);
const roles = ref<RoleItem[]>([]);
const usersTotal = ref(0);
const loading = ref(true);
const error = ref<string | null>(null);
const flash = ref<string | null>(null);
const forbidden = ref(false);
const q = ref('');
const groupFilter = ref('');
const selectedPermissionKey = ref('');
const permissionPage = ref(1);
const selectedPermissionKeys = ref<string[]>([]);

const permissionCategories = computed(() => {
    const allCount = groups.value.reduce((sum, group) => sum + (group.permissions?.length ?? 0), 0);
    const fromApi = groups.value.map((group) => ({
        key: group.key,
        name: group.name,
        count: group.permissions?.length ?? 0,
        icon: CATEGORY_ICONS[group.key] ?? Shield,
    }));
    return [{ key: '', name: 'All Permissions', count: allCount, icon: Layers3 }, ...fromApi];
});

const filteredGroups = computed(() => {
    const query = q.value.trim().toLowerCase();
    return groups.value
        .filter((group) => !groupFilter.value || group.key === groupFilter.value)
        .map((group) => {
            const permissions = (group.permissions ?? []).filter((permission) => {
                if (!query) return true;
                return (
                    permission.name.toLowerCase().includes(query) ||
                    permission.key.toLowerCase().includes(query) ||
                    (permission.description ?? '').toLowerCase().includes(query)
                );
            });
            return { ...group, permissions };
        })
        .filter((group) => (group.permissions?.length ?? 0) > 0 || (!query && !groupFilter.value));
});

const flatPermissions = computed(() =>
    filteredGroups.value.flatMap((group) =>
        (group.permissions ?? []).map((permission) => ({ ...permission, groupName: group.name, groupKey: group.key })),
    ),
);
const selectedPermission = computed(() => flatPermissions.value.find((permission) => permission.key === selectedPermissionKey.value) ?? null);
const permissionPageSize = 12;
const permissionPageCount = computed(() => Math.max(1, Math.ceil(flatPermissions.value.length / permissionPageSize)));
const visiblePermissions = computed(() =>
    flatPermissions.value.slice((permissionPage.value - 1) * permissionPageSize, permissionPage.value * permissionPageSize),
);
const permissionPageWindow = computed(() => {
    const total = permissionPageCount.value;
    const size = 5;
    if (total <= size) return Array.from({ length: total }, (_, i) => i + 1);
    const half = Math.floor(size / 2);
    let start = Math.max(1, permissionPage.value - half);
    let end = start + size - 1;
    if (end > total) {
        end = total;
        start = Math.max(1, end - size + 1);
    }
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
});
const showPermissionEllipsis = computed(
    () => permissionPageCount.value > 5 && (permissionPageWindow.value.at(-1) ?? 0) < permissionPageCount.value,
);

const allVisiblePermissionsSelected = computed(() => {
    if (!visiblePermissions.value.length || !selectedPermissionKeys.value.length) return false;
    if (visiblePermissions.value.every((item) => selectedPermissionKeys.value.includes(item.key))) return true;
    if (visiblePermissions.value.some((item) => selectedPermissionKeys.value.includes(item.key))) return 'indeterminate' as const;
    return false;
});

const assignedRolesForSelected = computed(() => {
    const key = selectedPermission.value?.key;
    if (!key) return [];
    return roles.value.filter((role) => (role.permissions ?? []).includes(key));
});

function togglePermission(key: string, checked: boolean | 'indeterminate') {
    selectedPermissionKeys.value = checked === true
        ? [...new Set([...selectedPermissionKeys.value, key])]
        : selectedPermissionKeys.value.filter((item) => item !== key);
}

function toggleVisiblePermissions(checked: boolean | 'indeterminate') {
    const keys = visiblePermissions.value.map((item) => item.key);
    selectedPermissionKeys.value = checked === true
        ? [...new Set([...selectedPermissionKeys.value, ...keys])]
        : selectedPermissionKeys.value.filter((key) => !keys.includes(key));
}

function notifyRegistryOnly() {
    flash.value = 'Permissions are registered by the system and cannot be created here. Assign them from Roles.';
    window.setTimeout(() => {
        if (flash.value?.includes('registered by the system')) flash.value = null;
    }, 4000);
}

function copySelectedPermissions() {
    const keys = selectedPermissionKeys.value.length
        ? selectedPermissionKeys.value
        : selectedPermission.value
            ? [selectedPermission.value.key]
            : [];
    if (!keys.length) return;
    void navigator.clipboard?.writeText(keys.join('\n'));
    flash.value = 'Permission keys copied.';
    window.setTimeout(() => {
        if (flash.value === 'Permission keys copied.') flash.value = null;
    }, 2500);
}

watch([q, groupFilter], () => { permissionPage.value = 1; });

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
        const tasks: Promise<void>[] = [
            listPermissionGroups().then((items) => {
                groups.value = items;
            }),
            listRoles({ per_page: 100, sort: 'name' }).then((result) => {
                roles.value = result.items;
            }),
        ];
        if (canViewUsers.value) {
            tasks.push(
                listUsers({ per_page: 1 }).then((result) => {
                    usersTotal.value = result.meta.total;
                }),
            );
        }
        await Promise.all(tasks);
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
        else error.value = err instanceof ApiClientError ? err.message : 'Unable to load permissions.';
    } finally {
        loading.value = false;
    }
}

onMounted(load);
</script>

<template>
    <Head title="Permissions" />
    <AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="space-y-4 p-4 md:p-5">
                <div class="flex flex-wrap items-center justify-between gap-4"><div class="flex items-center gap-3"><Link :href="adminUrl('/users')" class="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#ded9ec] bg-white"><ChevronLeft class="size-5"/></Link><span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#eee5ff] text-violet-700"><ShieldCheck class="size-[22px]"/></span><div><h1 class="text-[22px] font-extrabold tracking-tight">Permissions</h1><p class="text-[14px]">Control what users and roles can do across your website.</p></div></div><div class="flex gap-2"><Button type="button" class="inline-flex h-11 flex-row items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-[#5716cf] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold leading-none text-white shadow-none transition-colors hover:from-[#9748f5] hover:to-[#7125e4] active:from-[#7426dc] active:to-[#5714c7] focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" @click="notifyRegistryOnly"><Plus class="size-[18px] shrink-0"/><span class="whitespace-nowrap">Add Permission</span></Button></div></div>
                <nav class="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-[13px] border border-[#e3dfec]/80 bg-white/80 p-1"><Link :href="adminUrl('/users')" class="flex h-[38px] items-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold">Users<span class="rounded-full bg-[#f0eef5] px-2 py-0.5 text-[11px]">{{ usersTotal }}</span></Link><Link :href="adminUrl('/access/roles')" class="flex h-[38px] items-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold">Roles<span class="rounded-full bg-[#f0eef5] px-2 py-0.5 text-[11px]">{{ roles.length }}</span></Link><Link :href="adminUrl('/access/permissions')" class="flex h-[38px] items-center rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[14px] font-semibold text-white">Permissions</Link><Link :href="adminUrl('/users?tab=logs')" class="flex h-[38px] items-center rounded-[10px] px-4 text-[14px] font-semibold">Access Logs</Link></nav>

                <p v-if="flash" class="rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-violet-800">{{ flash }}</p>

                <div
                    v-if="forbidden"
                    class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100"
                >
                    You do not have permission to view the permission registry.
                </div>

                <div v-else-if="loading" class="space-y-3">
                    <Skeleton class="h-10 w-full" />
                    <Skeleton class="h-48 w-full" />
                </div>

                <template v-else>
                    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

                    <div class="grid items-stretch gap-3 xl:grid-cols-[270px_minmax(500px,1fr)_350px]">
                        <aside class="rounded-[13px] border border-[#e2dff0] bg-white p-3 xl:sticky xl:top-[74px] xl:h-[calc(100vh-90px)] xl:overflow-y-auto">
                            <h2 class="mb-3 text-[16px] font-extrabold">Permission Groups</h2>
                            <div class="space-y-1">
                                <button v-for="item in permissionCategories" :key="item.key" class="flex h-[42px] w-full items-center gap-3 rounded-[9px] px-2.5 text-left text-[13px] font-semibold" :class="groupFilter===item.key?'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white':'hover:bg-[#f8f5ff]'" @click="groupFilter=item.key">
                                    <component :is="item.icon" class="size-[18px]"/><span>{{ item.name }}</span>
                                    <span class="ml-auto rounded-full px-2 py-0.5 text-[10px]" :class="groupFilter===item.key?'bg-white/20':'bg-[#f0eef6] text-[#4f4d62]'">{{ item.count }}</span>
                                </button>
                            </div>
                        </aside>

                        <section class="flex min-w-0 flex-col overflow-hidden rounded-[13px] border border-[#e2dff0] bg-white">
                            <div class="flex flex-wrap items-center gap-3 border-b border-[#ebe8f2] p-3">
                                <div class="mr-auto"><h2 class="text-[17px] font-extrabold">All Permissions</h2><p class="text-[12px]">Manage all available permissions in the system.</p></div>
                                <label class="relative"><Search class="absolute left-3 top-1/2 size-4 -translate-y-1/2"/><input v-model="q" class="h-9 w-[220px] rounded-[9px] border border-[#d8d4e8] bg-white pl-9 pr-2 text-[12px] outline-none focus:ring-2 focus:ring-violet-300" placeholder="Search permissions..." aria-label="Search permissions"/></label>
                            </div>
                            <div v-if="!flatPermissions.length" class="p-8 text-center text-sm text-[#6d6a80]">No permissions match your filters.</div>
                            <div v-else class="min-h-[470px] overflow-auto px-2.5 pt-2">
                                <table class="w-full min-w-[540px] text-left text-[11px]">
                                    <thead class="bg-[#f4f2fa] font-bold"><tr><th class="w-10 rounded-l-lg px-3 py-2"><Checkbox :checked="allVisiblePermissionsSelected" aria-label="Select visible permissions" @update:checked="toggleVisiblePermissions"/></th><th class="px-3 py-2">Permission ↕</th><th class="px-3 py-2">Description</th><th class="rounded-r-lg px-3 py-2">Type ↕</th></tr></thead>
                                    <tbody>
                                        <tr v-for="permission in visiblePermissions" :key="permission.key" class="cursor-pointer border-b border-[#e9e5f2] hover:bg-[#fbf9ff]" :class="selectedPermissionKey===permission.key?'bg-[#f7f2ff]':''" @click="selectedPermissionKey=permission.key">
                                            <td class="px-3 py-1.5" @click.stop><Checkbox :checked="selectedPermissionKeys.includes(permission.key)" :aria-label="`Select ${permission.key}`" @update:checked="(value)=>togglePermission(permission.key,value)"/></td>
                                            <td class="px-3 py-1.5"><code class="rounded-full bg-[#efe5ff] px-2.5 py-1 font-bold text-violet-800">{{ permission.key }}</code></td>
                                            <td class="px-3 py-1.5">{{ permission.description || permission.name }}</td>
                                            <td class="px-3 py-1.5"><span class="rounded-full bg-[#eee7ff] px-2.5 py-1 text-violet-800">▤ {{ permission.groupName }}</span></td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <footer class="mt-auto flex flex-wrap items-center gap-3 border-t border-[#ebe8f2] px-3 py-3 text-[11px]">
                                <label class="flex items-center gap-2"><Checkbox :checked="allVisiblePermissionsSelected" @update:checked="toggleVisiblePermissions"/>{{ selectedPermissionKeys.length }} selected</label>
                                <Button variant="outline" class="h-9 rounded-[8px] text-[11px]" :disabled="!selectedPermissionKeys.length" as-child>
                                    <Link :href="adminUrl('/access/roles')">Assign to Role <ChevronDown class="size-3"/></Link>
                                </Button>
                                <Button variant="outline" class="h-9 rounded-[8px] text-[11px]" :disabled="!selectedPermissionKeys.length" as-child>
                                    <Link :href="adminUrl('/access/roles')">Remove from Role <ChevronDown class="size-3"/></Link>
                                </Button>
                                <span class="ml-auto whitespace-nowrap">Showing {{ flatPermissions.length ? (permissionPage-1)*permissionPageSize+1 : 0 }}–{{ Math.min(permissionPage*permissionPageSize, flatPermissions.length) }} of {{ flatPermissions.length }}</span>
                                <div class="flex h-[36px] items-center rounded-[10px] border border-[#d9d5e7]/75 bg-white px-1">
                                    <button class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40" :disabled="permissionPage<=1" aria-label="Previous permission page" @click="permissionPage=Math.max(1,permissionPage-1)"><ChevronLeft class="size-4"/></button>
                                    <button v-for="number in permissionPageWindow" :key="number" class="size-8 rounded-md text-[11px]" :class="permissionPage===number?'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] font-semibold text-white':'hover:bg-[#f2eaff]'" @click="permissionPage=number">{{ number }}</button>
                                    <span v-if="showPermissionEllipsis" class="px-1">…</span>
                                    <button v-if="showPermissionEllipsis" type="button" class="size-8 rounded-md text-[11px] hover:bg-[#f2eaff]" @click="permissionPage=permissionPageCount">{{ permissionPageCount }}</button>
                                    <button class="flex size-8 items-center justify-center rounded-md hover:bg-violet-50 disabled:opacity-40" :disabled="permissionPage>=permissionPageCount" aria-label="Next permission page" @click="permissionPage=Math.min(permissionPageCount,permissionPage+1)"><ChevronRight class="size-4"/></button>
                                </div>
                            </footer>
                        </section>

                        <aside class="space-y-3">
                            <section class="min-h-[190px] rounded-[13px] border border-[#e2dff0] bg-white p-3.5">
                                <h2 class="mb-3 flex items-center gap-2 text-[16px] font-extrabold"><span class="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700"><ShieldCheck class="size-5"/></span>Permission Details</h2>
                                <div v-if="selectedPermission" class="space-y-3 text-[12px]">
                                    <div><span class="text-[#66637a]">Permission</span><p class="mt-1"><code class="rounded-full bg-[#efe5ff] px-2.5 py-1 font-bold text-violet-800">{{ selectedPermission.key }}</code></p></div>
                                    <div><span class="text-[#66637a]">Description</span><p class="mt-1 font-medium">{{ selectedPermission.description || selectedPermission.name }}</p></div>
                                    <div class="flex justify-between"><span class="text-[#66637a]">Group</span><b>{{ selectedPermission.groupName }}</b></div>
                                    <div class="flex justify-between"><span class="text-[#66637a]">Assigned Roles</span><b>{{ assignedRolesForSelected.length }} role{{ assignedRolesForSelected.length === 1 ? '' : 's' }}</b></div>
                                    <ul v-if="assignedRolesForSelected.length" class="space-y-1 rounded-[9px] bg-[#faf8ff] p-2">
                                        <li v-for="role in assignedRolesForSelected" :key="role.id"><Link :href="adminUrl('/access/roles')" class="text-violet-800 hover:underline">{{ role.name }}</Link></li>
                                    </ul>
                                </div>
                                <div v-else class="flex min-h-[120px] flex-col items-center justify-center text-center text-[12px] text-[#55516d]"><span class="mb-2 flex size-[62px] items-center justify-center rounded-[14px] bg-[#eee7ff] text-violet-700"><ShieldCheck class="size-8"/></span>Select a permission from the list to view its details, usage, and assigned roles.</div>
                            </section>
                            <section class="rounded-[13px] border border-[#e2dff0] bg-white p-3.5">
                                <h2 class="mb-2 flex items-center gap-2 text-[16px] font-extrabold"><span class="flex size-9 items-center justify-center rounded-[9px] bg-[#f0e6ff] text-violet-700"><Zap class="size-5"/></span>Quick Actions</h2>
                                <div class="divide-y divide-[#efedf3]">
                                    <button type="button" class="flex h-[39px] w-full items-center gap-3 text-left text-[12px]" @click="notifyRegistryOnly"><Plus class="size-[18px] text-violet-700"/>Create Permission<ChevronRight class="ml-auto size-4"/></button>
                                    <Link :href="adminUrl('/access/roles')" class="flex h-[39px] w-full items-center gap-3 text-left text-[12px]"><UserPlus class="size-[18px] text-violet-700"/>Assign Permissions to Role<ChevronRight class="ml-auto size-4"/></Link>
                                    <button type="button" class="flex h-[39px] w-full items-center gap-3 text-left text-[12px]" @click="copySelectedPermissions"><Copy class="size-[18px] text-violet-700"/>Copy Permissions<ChevronRight class="ml-auto size-4"/></button>
                                    <Link :href="adminUrl('/access/roles')" class="flex h-[39px] w-full items-center gap-3 text-left text-[12px]"><ShieldCheck class="size-[18px] text-violet-700"/>Reset to Defaults<ChevronRight class="ml-auto size-4"/></Link>
                                </div>
                            </section>
                            <section class="rounded-[13px] border border-[#e2dff0] bg-white p-3">
                                <div class="rounded-[9px] bg-[#f0e7ff] p-3">
                                    <h2 class="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Zap class="size-5 text-violet-700"/>About Permissions</h2>
                                    <p class="text-[12px] leading-5">Permissions define specific actions users can perform in Branble CMS. They are grouped by feature areas and can be assigned to roles.</p>
                                    <Link :href="adminUrl('/access/roles')" class="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-violet-800 underline">Learn more about permissions ↗</Link>
                                </div>
                            </section>
                        </aside>
                    </div>
                </template>
            </main>
        </div>
    </AppLayout>
</template>
