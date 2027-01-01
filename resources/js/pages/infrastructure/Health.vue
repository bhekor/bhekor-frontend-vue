<script setup lang="ts">
import { Activity, CircleCheck, Database, Globe, HardDrive, TriangleAlert } from 'lucide-vue-next';
import { computed } from 'vue';
import { checkSummary, type HealthCheck } from '../../../../../../packages/admin-core/src/lib/infrastructure';

const props = defineProps<{ checks: HealthCheck[] }>();
const icons = { website: Globe, database: Database, storage: HardDrive };
const passed = computed(() => props.checks.length > 0 && props.checks.every(check => check.status === 'healthy'));
</script>

<template>
    <section id="system-health" class="infra-card" aria-labelledby="health-heading">
        <header>
            <h2 id="health-heading"><Activity /> System health</h2>
            <span role="status" class="infra-summary" :data-ok="passed">
                <component :is="passed ? CircleCheck : TriangleAlert" /> {{ checkSummary(checks) }}
            </span>
        </header>
        <ul>
            <li v-for="check in checks" :key="check.key">
                <span class="infra-symbol"><component :is="icons[check.key]" /></span>
                <div><h3>{{ check.label }}</h3><p>{{ check.detail }}</p></div>
                <span class="infra-badge" :data-status="check.status">{{ check.value }}</span>
            </li>
        </ul>
    </section>
</template>
