<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import { Button } from '@/components/ui/button';
import AuthSplitLayout from '@/layouts/AuthSplitLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-vue-next';
import { ref } from 'vue';

interface Props {
    token: string;
    email: string;
}

const props = defineProps<Props>();
const passwordVisible = ref(false);
const confirmationVisible = ref(false);

const form = useForm({
    token: props.token,
    email: props.email,
    password: '',
    password_confirmation: '',
});

const submit = () => {
    form.post(route('password.store'), {
        onFinish: () => {
            form.reset('password', 'password_confirmation');
        },
    });
};
</script>

<template>
    <AuthSplitLayout title="Reset Password" description="Choose a new password for your account.">
        <Head title="Reset password" />

        <form class="flex flex-col" @submit.prevent="submit">
            <div class="grid gap-6">
                <div class="grid gap-2">
                    <label for="email" class="auth-field-label">Email</label>
                    <div class="auth-field-input"><Mail/><input id="email" type="email" name="email" autocomplete="email" v-model="form.email" readonly /></div>
                    <InputError :message="form.errors.email" class="mt-2" />
                </div>

                <div class="grid gap-2">
                    <label for="password" class="auth-field-label">New Password</label>
                    <div class="auth-field-input"><LockKeyhole/><input id="password" :type="passwordVisible?'text':'password'" name="password" autocomplete="new-password" v-model="form.password" autofocus placeholder="Enter a new password"/><button type="button" class="auth-eye" aria-label="Toggle password visibility" @click="passwordVisible=!passwordVisible"><Eye v-if="passwordVisible"/><EyeOff v-else/></button></div>
                    <InputError :message="form.errors.password" />
                </div>

                <div class="grid gap-2">
                    <label for="password_confirmation" class="auth-field-label">Confirm Password</label>
                    <div class="auth-field-input"><LockKeyhole/><input id="password_confirmation" :type="confirmationVisible?'text':'password'" name="password_confirmation" autocomplete="new-password" v-model="form.password_confirmation" placeholder="Confirm your new password"/><button type="button" class="auth-eye" aria-label="Toggle confirmation password visibility" @click="confirmationVisible=!confirmationVisible"><Eye v-if="confirmationVisible"/><EyeOff v-else/></button></div>
                    <InputError :message="form.errors.password_confirmation" />
                </div>

                <Button type="submit" class="auth-submit mt-2 w-full" :disabled="form.processing"><LoaderCircle v-if="form.processing" class="h-4 w-4 animate-spin"/><span v-else>Reset Password</span></Button>
            </div>
        </form>
    </AuthSplitLayout>
</template>

<style scoped>
.auth-field-label{display:block;margin-bottom:8px;font-size:15px;font-weight:750;color:#10111e}.auth-field-input{display:flex;height:55px;align-items:center;gap:15px;border:1px solid #d8d9e3;border-radius:13px;background:#fff;padding:0 19px}.auth-field-input:focus-within{border-color:#8a45e5;box-shadow:0 0 0 3px #7f29e817}.auth-field-input svg{width:24px;height:24px;flex:0 0 24px;color:#5f6681}.auth-field-input input{height:100%;width:100%;min-width:0;border:0;outline:0;background:transparent;font:inherit;font-size:15px}.auth-field-input input:-webkit-autofill,.auth-field-input input:-webkit-autofill:focus{-webkit-text-fill-color:#16172a;-webkit-box-shadow:0 0 0 1000px #fff inset;transition:background-color 9999s ease-out 0s}.auth-eye{color:#5f6681}.auth-submit{height:55px;border:0;border-radius:13px;background:linear-gradient(100deg,#7d0ceb,#4e09d5);font-size:16px;font-weight:800;color:white}
</style>
