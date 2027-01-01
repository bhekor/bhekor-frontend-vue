<script setup lang="ts">
import SettingsGroupForm from '@/components/website-settings/SettingsGroupForm.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { Head } from '@inertiajs/vue3';
</script>

<template>
    <Head title="Branding settings" />

    <AppLayout>
        <div class="flex h-full flex-1 flex-col gap-4 rounded-xl p-4">
            <div>
                <h1 class="text-xl font-semibold">Branding</h1>
                <p class="text-sm text-muted-foreground">Logo and favicon from the Media Library.</p>
            </div>
            <SettingsGroupForm group="branding" />
        </div>
    </AppLayout>
</template>
