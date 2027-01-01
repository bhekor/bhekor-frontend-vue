<script setup lang="ts">
const checked = defineModel<boolean>({ default: false });
</script>
<template>
    <input v-model="checked" type="checkbox" role="switch" />
</template>
<style scoped>
input[type='checkbox'] {
    appearance: none;
    display: block;
    flex: none;
    width: 40px;
    height: 22px;
    border-radius: 99px;
    background: #cecedb;
    padding: 2px;
    cursor: pointer;
}
input[type='checkbox']:checked {
    background: linear-gradient(#8b35f2, #641ddb);
}
input[type='checkbox']::after {
    content: '';
    display: block;
    background: white;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    box-shadow: 0 1px 3px #17124822;
}
input[type='checkbox']:checked::after {
    transform: translateX(18px);
}
</style>
