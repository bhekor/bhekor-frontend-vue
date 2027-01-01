<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { adminUrl } from '@/lib/admin-url';
import type { RoleItem } from '@/types/identity';
import { Link } from '@inertiajs/vue3';

defineProps<{
    roles: RoleItem[];
    canUpdate?: boolean;
    canDelete?: boolean;
}>();

const emit = defineEmits<{
    edit: [role: RoleItem];
    remove: [role: RoleItem];
}>();
</script>

<template>
    <div class="overflow-x-auto rounded-[13px] border border-[#e2dfeb]/80 bg-white">
        <table class="w-full min-w-[740px] text-left text-[13px] text-[#171626]">
            <thead class="border-b border-[#ebe8f1] bg-[#f8f7fb] text-[#37354a]">
                <tr>
                    <th class="px-4 py-3 font-bold">Role</th>
                    <th class="px-4 py-3 font-bold">Key</th>
                    <th class="px-4 py-3 font-bold">Permissions</th>
                    <th class="px-4 py-3 font-bold">Type</th>
                    <th class="px-4 py-3 font-bold">Actions</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="role in roles" :key="role.id" class="border-b border-[#efedf3] last:border-0 hover:bg-[#fcfbfe]">
                    <td class="px-4 py-3">
                        <Link :href="adminUrl(`/access/roles/${role.id}`)" class="font-bold text-[#171626] hover:text-violet-700 hover:underline">{{ role.name }}</Link>
                        <p v-if="role.description" class="mt-0.5 line-clamp-1 text-xs text-[#6e6b82]">{{ role.description }}</p>
                    </td>
                    <td class="px-4 py-3">
                        <code class="rounded-full bg-[#f0eef6] px-2.5 py-1 text-[11px] font-semibold text-[#38364c]">{{ role.key }}</code>
                    </td>
                    <td class="px-4 py-3 tabular-nums">{{ role.permissions?.length ?? '—' }}</td>
                    <td class="px-4 py-3">
                        <span
                            v-if="role.is_system"
                            class="inline-flex rounded-full bg-[#f2e8ff] px-2.5 py-1 text-[11px] font-semibold text-violet-800"
                        >
                            System
                        </span>
                        <span v-else class="rounded-full bg-[#f0eef6] px-2.5 py-1 text-[11px] font-semibold text-[#555267]">Custom</span>
                    </td>
                    <td class="px-4 py-3">
                        <div class="flex flex-wrap gap-2">
                            <Button as-child variant="secondary" size="sm">
                                <Link :href="adminUrl(`/access/roles/${role.id}`)">View</Link>
                            </Button>
                            <Button v-if="canUpdate" type="button" variant="outline" size="sm" @click="emit('edit', role)">Edit</Button>
                            <Button v-if="canDelete && !role.is_system" type="button" variant="ghost" size="sm" @click="emit('remove', role)">
                                Delete
                            </Button>
                        </div>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
</template>
