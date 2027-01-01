<script setup lang="ts">
import { Head, router } from '@inertiajs/vue3';
import { Cpu, RefreshCw } from 'lucide-vue-next';
import { onMounted, ref } from 'vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { checkedTime, runtimeRows, type Infrastructure } from '../../../../../../packages/admin-core/src/lib/infrastructure';
import '../../../../../../packages/admin-core/src/styles/infrastructure.css';
import Health from './Health.vue';

defineProps<Infrastructure>();
const busy = ref(false);
const failed = ref(false);
function refresh() {
    if (busy.value) return;
    busy.value = true;
    failed.value = false;
    router.reload({
        only: ['runtime', 'checks', 'checked_at'],
        onError: () => { failed.value = true; },
        onFinish: () => { busy.value = false; },
    });
}
onMounted(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
});
</script>

<template>
    <Head title="Runtime &amp; system health" />
    <AppLayout :breadcrumbs="[{ title: 'Dashboard', href: adminUrl('/dashboard') }, { title: 'Infrastructure', href: adminUrl('/infrastructure/runtime') }]">
        <div class="infra-page">
            <div class="infra-heading">
                <div>
                    <h1>Runtime &amp; system health</h1>
                    <p aria-live="polite">
                        <template v-if="failed">Refresh failed. Showing previous results.</template>
                        <template v-else>Last checked <time :datetime="checked_at">{{ checkedTime(checked_at) }}</time></template>
                    </p>
                </div>
                <button type="button" :disabled="busy" @click="refresh"><RefreshCw />{{ busy ? 'Checking…' : 'Run checks' }}</button>
            </div>
            <div class="infra-grid">
                <Health :checks="checks" />
                <section id="runtime-details" class="infra-card" aria-labelledby="runtime-heading">
                    <header><h2 id="runtime-heading"><Cpu /> Runtime details</h2></header>
                    <div class="infra-engine">
                        <strong>{{ runtime.name }}</strong>
                        <span>Laravel {{ runtime.laravel_version }}</span><span>PHP {{ runtime.php_version }}</span>
                    </div>
                    <dl>
                        <div v-for="[key, value] in runtimeRows(runtime)" :key="key"><dt>{{ key }}</dt><dd>{{ value }}</dd></div>
                    </dl>
                </section>
            </div>
        </div>
    </AppLayout>
</template>
