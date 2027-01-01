<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import TextLink from '@/components/TextLink.vue';
import { Button } from '@/components/ui/button';
import AuthSplitLayout from '@/layouts/AuthSplitLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { LoaderCircle, Mail } from 'lucide-vue-next';
import { watch } from 'vue';
import { toast } from '@/shared/notifications';

const props = defineProps<{
    status?: string;
}>();

watch(
    () => props.status,
    (status) => {
        if (status) {
            toast.success(status, { dedupeKey: `auth-status:${status}` });
        }
    },
    { immediate: true },
);

const form = useForm({
    email: '',
});

const submit = () => {
    form.post(route('password.email'));
};
</script>

<template>
    <AuthSplitLayout title="Forgot Password" description="Enter your email to receive a password reset link">
        <Head title="Forgot password" />

        <div v-if="status" class="mb-4 text-center text-sm font-medium text-green-600">
            {{ status }}
        </div>

        <div>
            <form class="flex flex-col" @submit.prevent="submit">
                <div class="grid gap-2">
                    <label for="email" class="auth-field-label">Email address</label>
                    <div class="auth-field-input"><Mail/><input id="email" type="email" name="email" autocomplete="email" v-model="form.email" autofocus placeholder="Enter your email address" /></div>
                    <InputError :message="form.errors.email" />
                </div>

                <div class="mt-7 flex items-center justify-start">
                    <Button class="auth-submit w-full" :disabled="form.processing">
                        <LoaderCircle v-if="form.processing" class="h-4 w-4 animate-spin" /><span v-else>Send Reset Link</span>
                        Email password reset link
                    </Button>
                </div>
            </form>

            <div class="mt-8 text-center text-sm text-muted-foreground">
                <span>Remember your password? </span><TextLink :href="route('login')" class="auth-text-link">Log in</TextLink>
            </div>
        </div>
    </AuthSplitLayout>
</template>

<style scoped>
.auth-field-label{display:block;margin-bottom:8px;font-size:15px;font-weight:750;color:#10111e}.auth-field-input{display:flex;height:55px;align-items:center;gap:15px;border:1px solid #d8d9e3;border-radius:13px;background:#fff;padding:0 19px}.auth-field-input:focus-within{border-color:#8a45e5;box-shadow:0 0 0 3px #7f29e817}.auth-field-input svg{width:24px;height:24px;flex:0 0 24px;color:#5f6681}.auth-field-input input{height:100%;width:100%;border:0;outline:0;background:transparent;font:inherit;font-size:15px}.auth-field-input input::placeholder{color:#777b91}.auth-field-input input:-webkit-autofill,.auth-field-input input:-webkit-autofill:focus{-webkit-text-fill-color:#16172a;-webkit-box-shadow:0 0 0 1000px #fff inset;transition:background-color 9999s ease-out 0s}.auth-submit{height:55px;border:0;border-radius:13px;background:linear-gradient(100deg,#7d0ceb,#4e09d5);font-size:16px;font-weight:800;color:white}.auth-text-link{color:#5713d2;font-weight:750;text-decoration:none}
</style>
