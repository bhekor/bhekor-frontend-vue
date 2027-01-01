<script setup lang="ts">
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import type { User } from '@/types';
import { Link } from '@inertiajs/vue3';
import { LogOut, Settings } from 'lucide-vue-next';

interface Props {
    user: User;
}

defineProps<Props>();
</script>

<template>
    <DropdownMenuLabel class="p-0 font-normal">
        <div class="account-summary">
            <span class="account-avatar" aria-hidden="true">
                {{ user.name.slice(0, 1).toUpperCase() }}
                <img v-if="user.avatar" :src="user.avatar" alt="" @error="($event.target as HTMLImageElement).hidden = true" />
            </span>
            <span class="min-w-0">
                <strong class="block truncate">{{ user.name }}</strong>
                <span class="account-email">{{ user.email }}</span>
            </span>
        </div>
    </DropdownMenuLabel>
    <DropdownMenuGroup>
        <DropdownMenuItem :as-child="true">
            <Link class="account-action" :href="route('profile.edit')" as="button">
                <Settings class="size-4" aria-hidden="true" />
                Settings
            </Link>
        </DropdownMenuItem>
    </DropdownMenuGroup>
    <DropdownMenuSeparator class="account-divider" />
    <DropdownMenuItem :as-child="true">
        <Link class="account-action account-logout" method="post" :href="route('logout')" as="button">
            <LogOut class="size-4" aria-hidden="true" />
            Log out
        </Link>
    </DropdownMenuItem>
</template>
