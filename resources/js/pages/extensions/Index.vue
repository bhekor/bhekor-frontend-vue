<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError } from '@/lib/api';
import { collectPages } from '@/lib/collect-pages';
import { activateExtension, deactivateExtension, listExtensions, uninstallExtension } from '@/lib/extensions-api';
import { notifyApiError, toast } from '@/shared/notifications';
import type { ExtensionPackage } from '@/types/extensions';
import { Head, Link } from '@inertiajs/vue3';
import {
    BarChart3,
    ChevronRight,
    CircleHelp,
    ExternalLink,
    FileUp,
    Grid2X2,
    Layers3,
    List,
    MoreVertical,
    PauseCircle,
    PlayCircle,
    Puzzle,
    Search,
    Settings,
    Shield,
    ShoppingCart,
} from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';

const { canViewMarketplace, canViewExtensions, canInstallExtensions, canActivateExtensions, canDeactivateExtensions, canDeleteExtensions } =
    useCmsPermissions();

const items = ref<ExtensionPackage[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const error = ref('');
const actingId = ref<string | null>(null);
const selectedId = ref('');
const search = ref('');
const statusFilter = ref('');
const typeFilter = ref('');
const viewMode = ref<'grid' | 'list'>('grid');
const visiblePlugins = computed(() => {
    const rows = items.value;
    const query = search.value.trim().toLowerCase();
    return rows.filter(
        (item) =>
            (!query || `${item.name} ${item.extension_id} ${item.description ?? ''}`.toLowerCase().includes(query)) &&
            (!statusFilter.value || (statusFilter.value === 'active' ? item.is_active : !item.is_active)) &&
            (!typeFilter.value || (typeFilter.value === 'universal' ? item.package_type === 'universal' : item.package_type === 'native')),
    );
});
const selectedPlugin = computed(() => visiblePlugins.value.find((item) => item.id === selectedId.value) ?? visiblePlugins.value[0]);

function pluginIcon(id: string) {
    if (id.includes('form') || id.includes('redis')) return Layers3;
    if (id.includes('seo')) return Search;
    if (id.includes('analytics')) return BarChart3;
    if (id.includes('commerce')) return ShoppingCart;
    if (id.includes('security')) return Shield;
    return Puzzle;
}

function iconFor(item: ExtensionPackage) {
    return pluginIcon(item.extension_id);
}
function runtimeLabel(item: ExtensionPackage) {
    if (item.package_type === 'universal') return 'Universal';
    if (item.runtime_target === 'all') return 'Runtime (All)';
    const target = item.runtime_target || 'Native';
    return `Runtime (${target.charAt(0).toUpperCase()}${target.slice(1)})`;
}
function selectPlugin(item: ExtensionPackage) {
    selectedId.value = item.id;
}

async function load() {
    if (!canViewExtensions.value) {
        forbidden.value = true;
        loading.value = false;
        return;
    }
    loading.value = true;
    error.value = '';
    try {
        items.value = await collectPages((page) => listExtensions(page, 100));
        forbidden.value = false;
    } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) forbidden.value = true;
        else error.value = err instanceof ApiClientError ? err.message : 'Unable to load extensions.';
    } finally {
        loading.value = false;
    }
}

async function activate(id: string) {
    actingId.value = id;
    try {
        await activateExtension(id);
        await load();
        toast.success('Plugin activated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Activation failed.';
        notifyApiError(err, { fallback: 'Activation failed.', dedupeKey: 'extension-activate' });
    } finally {
        actingId.value = null;
    }
}
async function deactivate(id: string) {
    actingId.value = id;
    try {
        await deactivateExtension(id);
        await load();
        toast.success('Plugin deactivated.');
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Deactivation failed.';
        notifyApiError(err, { fallback: 'Deactivation failed.', dedupeKey: 'extension-deactivate' });
    } finally {
        actingId.value = null;
    }
}
async function remove(item: ExtensionPackage) {
    if (!window.confirm(`Uninstall ${item.name}? Content it created will be preserved.`)) return;
    actingId.value = item.id;
    try {
        await uninstallExtension(item.id);
        await load();
        toast.success(`“${item.name}” uninstalled.`);
    } catch (err) {
        error.value = err instanceof ApiClientError ? err.message : 'Uninstall failed.';
        notifyApiError(err, { fallback: 'Uninstall failed.', dedupeKey: 'extension-uninstall' });
    } finally {
        actingId.value = null;
    }
}
onMounted(() => {
    void load();
});
</script>

<template>
    <Head title="Plugins" />
    <AppLayout>
        <div class="min-h-full bg-[#f8f7fb] text-[#171626]">
            <main class="mx-auto max-w-[1700px] space-y-5 px-5 pb-8 pt-5 md:px-7">
                <section class="flex flex-wrap items-center justify-between gap-4">
                    <div class="flex items-center gap-4">
                        <span class="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                            ><Puzzle class="size-[22px]"
                        /></span>
                        <div>
                            <h1 class="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101126]">Plugins</h1>
                            <p class="mt-1 text-[15px] text-[#25243e]">
                                Install, activate, and manage plugins and extensions for your Branble CMS website.
                            </p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                        <Button
                            v-if="canInstallExtensions"
                            as-child
                            variant="outline"
                            class="h-[44px] rounded-[10px] border-[#d9d5e7] bg-white px-4 text-[13px]"
                            ><Link :href="adminUrl('/extensions/install')"><FileUp class="size-4" />Upload Plugin</Link></Button
                        ><Button
                            v-if="canViewMarketplace"
                            as-child
                            class="h-[44px] rounded-[10px] border border-[#5716cf] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-5 text-[13px] font-semibold text-white shadow-none hover:from-[#9748f5] hover:to-[#7125e4]"
                            ><Link :href="adminUrl('/marketplace?type=extension')"
                                ><ShoppingCart class="size-[18px]" />Browse Marketplace</Link
                            ></Button
                        >
                    </div>
                </section>
                <div v-if="error" class="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                    {{ error }} <button class="underline" @click="load">Reload plugins</button>
                </div>
                <div v-if="forbidden" class="rounded-[13px] border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                    You do not have permission to view plugins.
                </div>
                <template v-else-if="!error">
                    <h2 class="font-semibold">Installed Plugins ({{ items.length }})</h2>
                    <div class="flex flex-wrap items-center gap-3">
                        <label class="relative min-w-[210px] max-w-[360px] flex-1"
                            ><Search class="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#17172b]" /><Input
                                v-model="search"
                                placeholder="Search plugins..."
                                aria-label="Search plugins"
                                class="h-[40px] rounded-[10px] border-[#d9d5e7]/80 bg-white pl-11 text-[13px]" /></label
                        ><select
                            aria-label="Filter by extension status"
                            v-model="statusFilter"
                            class="h-[40px] min-w-[140px] rounded-[10px] border border-[#d9d5e7]/80 bg-white px-3 text-[12px]"
                        >
                            <option value="">All Statuses</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option></select
                        ><select
                            aria-label="Filter by extension type"
                            v-model="typeFilter"
                            class="h-[40px] min-w-[140px] rounded-[10px] border border-[#d9d5e7]/80 bg-white px-3 text-[12px]"
                        >
                            <option value="">All Types</option>
                            <option value="universal">Universal</option>
                            <option value="native">Native</option>
                        </select>
                        <div class="ml-auto flex h-[40px] items-center gap-1 rounded-[9px] border border-[#d9d5e7] bg-white p-0.5">
                            <button
                                aria-label="Grid view"
                                class="flex size-[34px] items-center justify-center rounded-[7px]"
                                :class="viewMode === 'grid' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-700'"
                                @click="viewMode = 'grid'"
                            >
                                <Grid2X2 class="size-[18px]" /></button
                            ><button
                                aria-label="List view"
                                class="flex size-[34px] items-center justify-center rounded-[7px]"
                                :class="viewMode === 'list' ? 'bg-gradient-to-b from-[#8b35f2] to-[#641ddb] text-white' : 'text-slate-700'"
                                @click="viewMode = 'list'"
                            >
                                <List class="size-[18px]" />
                            </button>
                        </div>
                    </div>

                    <div v-if="loading" class="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                        <div v-for="n in 6" :key="n" class="h-[215px] animate-pulse rounded-[13px] bg-white" />
                    </div>
                    <div v-else class="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_350px]">
                        <div class="min-w-0">
                            <div v-if="viewMode === 'grid'" class="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                                <article
                                    v-for="item in visiblePlugins"
                                    :key="item.id"
                                    class="cursor-pointer rounded-[13px] border bg-white p-3.5 transition-colors"
                                    :class="
                                        selectedPlugin?.id === item.id
                                            ? 'border-violet-600 ring-1 ring-violet-500'
                                            : 'border-[#e2dfeb]/90 hover:border-[#cbb3ef]'
                                    "
                                    @click="selectPlugin(item)"
                                >
                                    <div class="mb-2">
                                        <span
                                            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold"
                                            :class="item.is_active ? 'bg-[#dcf7e4] text-[#18823e]' : 'bg-[#efedf5] text-[#5d5a70]'"
                                            ><span class="size-2 rounded-full" :class="item.is_active ? 'bg-[#20a64a]' : 'bg-[#aaa7b7]'"></span
                                            >{{ item.is_active ? 'Active' : 'Inactive' }}</span
                                        >
                                    </div>
                                    <div class="flex items-center gap-2.5">
                                        <span
                                            class="flex size-[48px] shrink-0 items-center justify-center rounded-[10px] bg-[#f0e7ff] text-violet-700"
                                            ><component :is="iconFor(item)" class="size-[30px]"
                                        /></span>
                                        <div class="min-w-0">
                                            <h2 class="truncate text-[16px] font-extrabold tracking-tight">{{ item.name }}</h2>
                                            <div class="mt-1 flex flex-wrap gap-1.5">
                                                <span class="rounded-full bg-[#f0eef6] px-2.5 py-1 text-[10px] font-semibold"
                                                    >v{{ item.version }}</span
                                                ><span class="rounded-full bg-[#eee4ff] px-2.5 py-1 text-[10px] font-semibold text-violet-800">{{
                                                    runtimeLabel(item)
                                                }}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <p class="mt-3 line-clamp-2 min-h-[38px] text-[12px] leading-[19px] text-[#26243c]">
                                        {{ item.description || 'No description provided.' }}
                                    </p>
                                    <div class="mt-2 flex items-center justify-between border-t border-[#eeebf3] pt-2">
                                        <div class="flex items-center divide-x divide-[#e7e3ec] text-[11px] font-semibold">
                                            <Link
                                                :href="adminUrl(`/extensions/${item.id}`)"
                                                class="flex items-center gap-1.5 px-2 text-[#26243c] hover:text-violet-700"
                                                @click.stop
                                                ><Settings class="size-4" />Settings</Link
                                            ><button
                                                v-if="item.is_active && canDeactivateExtensions"
                                                class="flex items-center gap-1.5 px-2 text-[#26243c] hover:text-violet-700"
                                                :disabled="actingId === item.id"
                                                @click.stop="deactivate(item.id)"
                                            >
                                                <PauseCircle class="size-4" />Deactivate</button
                                            ><button
                                                v-else-if="!item.is_active && canActivateExtensions"
                                                class="flex items-center gap-1.5 px-2 text-[#26243c] hover:text-violet-700"
                                                :disabled="actingId === item.id"
                                                @click.stop="activate(item.id)"
                                            >
                                                <PlayCircle class="size-4" />Activate
                                            </button>
                                        </div>
                                        <DropdownMenu
                                            ><DropdownMenuTrigger as-child
                                                ><button
                                                    class="rounded-[8px] border border-[#e7e3ec] p-1.5 hover:bg-[#f8f6fc]"
                                                    aria-label="More plugin actions"
                                                    @click.stop
                                                >
                                                    <MoreVertical class="size-4" /></button></DropdownMenuTrigger
                                            ><DropdownMenuContent align="end"
                                                ><DropdownMenuItem @select="selectPlugin(item)">View details</DropdownMenuItem
                                                ><DropdownMenuItem
                                                    v-if="canDeleteExtensions && !item.is_active"
                                                    class="text-red-600"
                                                    @select="remove(item)"
                                                    >Delete plugin</DropdownMenuItem
                                                ></DropdownMenuContent
                                            ></DropdownMenu
                                        >
                                    </div>
                                </article>
                            </div>
                            <div v-else class="overflow-x-auto rounded-[13px] border border-[#e2dfeb]/90 bg-white">
                                <table class="w-full min-w-[700px] text-left text-[12px]">
                                    <thead class="bg-[#f7f6fb] font-bold">
                                        <tr>
                                            <th class="px-3 py-3">Plugin</th>
                                            <th class="px-3 py-3">Version</th>
                                            <th class="px-3 py-3">Type</th>
                                            <th class="px-3 py-3">Status</th>
                                            <th class="px-3 py-3">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr
                                            v-for="item in visiblePlugins"
                                            :key="item.id"
                                            class="border-t border-[#efedf3] hover:bg-[#fcfbfe]"
                                            @click="selectPlugin(item)"
                                        >
                                            <td class="px-3 py-3">
                                                <div class="flex items-center gap-3">
                                                    <span class="flex size-9 items-center justify-center rounded-lg bg-[#f0e7ff] text-violet-700"
                                                        ><component :is="iconFor(item)" class="size-5" /></span
                                                    ><span
                                                        ><b class="block">{{ item.name }}</b
                                                        ><small>{{ item.description }}</small></span
                                                    >
                                                </div>
                                            </td>
                                            <td class="px-3">v{{ item.version }}</td>
                                            <td class="px-3">{{ runtimeLabel(item) }}</td>
                                            <td class="px-3">{{ item.is_active ? 'Active' : 'Inactive' }}</td>
                                            <td class="px-3">
                                                <Button
                                                    v-if="item.is_active && canDeactivateExtensions"
                                                    :disabled="!!actingId"
                                                    variant="outline"
                                                    size="sm"
                                                    @click.stop="deactivate(item.id)"
                                                    >Deactivate</Button
                                                ><Button
                                                    v-else-if="!item.is_active && canActivateExtensions"
                                                    :disabled="!!actingId"
                                                    size="sm"
                                                    @click.stop="activate(item.id)"
                                                    >Activate</Button
                                                >
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <div
                                v-if="visiblePlugins.length === 0"
                                class="rounded-[13px] border border-dashed border-[#ddd8e8] bg-white p-10 text-center text-sm text-[#67647a]"
                            >
                                {{ items.length ? 'No plugins match these filters.' : 'No plugins installed.' }}
                            </div>
                            <section
                                v-if="canViewMarketplace"
                                class="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-[13px] border border-[#e2dfeb]/90 bg-white p-3"
                            >
                                <div class="flex items-center gap-4">
                                    <span class="flex size-[90px] items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                                        ><ShoppingCart class="size-12"
                                    /></span>
                                    <div>
                                        <h2 class="text-[20px] font-extrabold">Extend Your Website</h2>
                                        <p class="max-w-[530px] text-[12px] leading-5">
                                            Discover more plugins in the Branble Marketplace. Add new features, integrations and powerful tools to
                                            your website.
                                        </p>
                                    </div>
                                </div>
                                <Button
                                    as-child
                                    class="h-[42px] rounded-[10px] bg-gradient-to-b from-[#8b35f2] to-[#641ddb] px-4 text-[12px] font-semibold text-white shadow-none hover:from-[#9748f5] hover:to-[#7125e4]"
                                    ><Link :href="adminUrl('/marketplace?type=extension')"
                                        ><ShoppingCart class="size-4" />Browse Plugin Marketplace<ChevronRight class="size-4" /></Link
                                ></Button>
                            </section>
                        </div>
                        <aside v-if="selectedPlugin" class="space-y-3 xl:sticky xl:top-[74px]">
                            <section class="rounded-[13px] border border-[#e2dfeb]/90 bg-white p-4">
                                <div class="flex items-center gap-3">
                                    <span class="flex size-[70px] items-center justify-center rounded-[12px] bg-[#f0e7ff] text-violet-700"
                                        ><component :is="iconFor(selectedPlugin)" class="size-10"
                                    /></span>
                                    <div class="min-w-0">
                                        <h2 class="text-[21px] font-extrabold leading-tight">{{ selectedPlugin.name }}</h2>
                                        <span
                                            class="mt-1 inline-flex rounded-full px-3 py-1 text-[11px] font-bold"
                                            :class="selectedPlugin.is_active ? 'bg-[#dcf7e4] text-[#18823e]' : 'bg-[#efedf5] text-[#5d5a70]'"
                                            >{{ selectedPlugin.is_active ? 'Active' : 'Inactive' }}</span
                                        >
                                    </div>
                                </div>
                                <dl class="mt-3 space-y-1.5 text-[12px]">
                                    <div class="grid grid-cols-[82px_1fr]">
                                        <dt>Version:</dt>
                                        <dd class="font-semibold">v{{ selectedPlugin.version }}</dd>
                                    </div>
                                    <div class="grid grid-cols-[82px_1fr]">
                                        <dt>Type:</dt>
                                        <dd class="font-semibold">{{ selectedPlugin.package_type === 'universal' ? 'Universal' : 'Native' }}</dd>
                                    </div>
                                    <div class="grid grid-cols-[82px_1fr]">
                                        <dt>Author:</dt>
                                        <dd class="font-semibold text-violet-800">{{ selectedPlugin.author?.name || 'Unknown' }}</dd>
                                    </div>
                                    <div class="grid grid-cols-[82px_1fr]">
                                        <dt>Compatibility:</dt>
                                        <dd class="font-semibold">
                                            {{
                                                selectedPlugin.required_bhekor_version
                                                    ? 'Branble CMS ≥ ' + selectedPlugin.required_bhekor_version
                                                    : 'Unspecified'
                                            }}
                                        </dd>
                                    </div>
                                </dl>
                                <p class="mt-3 text-[12px] leading-[19px]">{{ selectedPlugin.description }}</p>
                                <div class="mt-3 space-y-2">
                                    <Button as-child variant="outline" class="h-10 w-full rounded-[9px] border-[#cbb0ef] text-[12px] font-semibold"
                                        ><Link :href="adminUrl(`/extensions/${selectedPlugin.id}`)"><Settings class="size-4" />Settings</Link></Button
                                    ><Button as-child variant="outline" class="h-10 w-full rounded-[9px] border-[#dad6e7] text-[12px] font-semibold"
                                        ><Link :href="adminUrl(`/extensions/${selectedPlugin.id}`)"
                                            ><ExternalLink class="size-4" />Visit Plugin Page</Link
                                        ></Button
                                    >
                                </div>
                            </section>
                            <section class="rounded-[13px] border border-[#e2dfeb]/90 bg-white p-4">
                                <h2 class="mb-3 flex items-center gap-2 border-b border-[#eeebf3] pb-2 text-[15px] font-extrabold">
                                    <span class="flex size-8 items-center justify-center rounded-[8px] bg-[#f0e7ff] text-violet-700"
                                        ><CircleHelp class="size-5" /></span
                                    >Plugin Information
                                </h2>
                                <dl class="space-y-2.5 text-[12px]">
                                    <div class="flex justify-between gap-3">
                                        <dt>Install Date:</dt>
                                        <dd>
                                            {{
                                                selectedPlugin.installed_at
                                                    ? new Date(selectedPlugin.installed_at).toLocaleDateString('en-US', {
                                                          month: 'short',
                                                          day: 'numeric',
                                                          year: 'numeric',
                                                      })
                                                    : '—'
                                            }}
                                        </dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt>Last Updated:</dt>
                                        <dd>
                                            {{
                                                selectedPlugin.updated_at
                                                    ? new Date(selectedPlugin.updated_at).toLocaleDateString('en-US', {
                                                          month: 'short',
                                                          day: 'numeric',
                                                          year: 'numeric',
                                                      })
                                                    : '—'
                                            }}
                                        </dd>
                                    </div>
                                    <div class="flex justify-between gap-3">
                                        <dt>Permissions:</dt>
                                        <dd class="max-w-[190px] text-right">
                                            {{ selectedPlugin.approved_permissions?.join(', ') || 'Pending approval' }}
                                        </dd>
                                    </div>
                                </dl>
                            </section>
                        </aside>
                    </div>
                </template>
            </main>
        </div>
    </AppLayout>
</template>
