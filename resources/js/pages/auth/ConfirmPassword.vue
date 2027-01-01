<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import AuthSplitLayout from '@/layouts/AuthSplitLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { LoaderCircle, LockKeyhole } from 'lucide-vue-next';

const form = useForm({
    password: '',
});

const submit = () => {
    form.post(route('password.confirm'), {
        onFinish: () => {
            form.reset();
        },
    });
};
</script>

<template>
    <AuthSplitLayout title="Confirm Your Password" description="Please confirm your password before continuing.">
        <Head title="Confirm password" />

        <form class="flex flex-col" @submit.prevent="submit">
            <div class="grid gap-2">
                    <label for="password" class="auth-field-label">Password</label>
                    <div class="auth-field-input"><LockKeyhole/><input id="password" type="password" v-model="form.password" required autocomplete="current-password" autofocus placeholder="Enter your password" /></div>
                    <InputError :message="form.errors.password" />
                </div>

            <Button class="auth-submit mt-7 w-full" :disabled="form.processing"><LoaderCircle v-if="form.processing" class="h-4 w-4 animate-spin"/><span v-else>Confirm Password</span></Button>
        </form>
    </AuthSplitLayout>
</template>

<style scoped>
.auth-field-label{display:block;margin-bottom:8px;font-size:15px;font-weight:750;color:#10111e}.auth-field-input{display:flex;height:55px;align-items:center;gap:15px;border:1px solid #d8d9e3;border-radius:13px;background:#fff;padding:0 19px}.auth-field-input:focus-within{border-color:#8a45e5;box-shadow:0 0 0 3px #7f29e817}.auth-field-input svg{width:24px;height:24px;flex:0 0 24px;color:#5f6681}.auth-field-input input{height:100%;width:100%;border:0;outline:0;background:transparent;font:inherit;font-size:15px}.auth-field-input input:-webkit-autofill,.auth-field-input input:-webkit-autofill:focus{-webkit-text-fill-color:#16172a;-webkit-box-shadow:0 0 0 1000px #fff inset;transition:background-color 9999s ease-out 0s}.auth-submit{height:55px;border:0;border-radius:13px;background:linear-gradient(100deg,#7d0ceb,#4e09d5);font-size:16px;font-weight:800;color:white}
</style>
