<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { RotateCcw, Save } from 'lucide-vue-next';

defineProps<{ disabled?: boolean; resetDisabled?: boolean; unchanged?: boolean; saving?: boolean }>();
defineEmits<{ reset: []; discard: [] }>();
</script>
<template>
    <footer class="bg-white px-5 py-3 md:px-7">
        <div class="mx-auto flex max-w-[1700px] flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" :disabled="disabled || resetDisabled" class="secondary" @click="$emit('reset')"
                ><RotateCcw />Reset to Defaults</Button
            >
            <Button type="button" variant="secondary" :disabled="disabled || unchanged" class="secondary sm:ml-auto" @click="$emit('discard')"
                >Discard Changes</Button
            >
            <Button type="submit" :disabled="disabled || unchanged" class="border-0 px-6"><Save />{{ saving ? 'Saving…' : 'Save Changes' }}</Button>
        </div>
    </footer>
</template>
<style scoped>
button {
    height: 42px;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 600;
}
.secondary {
    background: var(--admin-control-fill);
    color: #17172b;
}
.secondary:hover {
    background: var(--admin-control-fill-hover);
}
</style>
