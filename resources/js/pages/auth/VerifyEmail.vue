<script setup lang="ts">
import TextLink from '@/components/TextLink.vue';
import { Button } from '@/components/ui/button';
import AuthSplitLayout from '@/layouts/AuthSplitLayout.vue';
import { Head, useForm } from '@inertiajs/vue3';
import { LoaderCircle } from 'lucide-vue-next';
import { watch } from 'vue';
import { toast } from '@/shared/notifications';

const props = defineProps<{
    status?: string;
}>();

watch(
    () => props.status,
    (status) => {
        if (status === 'verification-link-sent') {
            toast.success('A new verification link has been sent.', { dedupeKey: 'auth-verification-sent' });
        }
    },
    { immediate: true },
);

const form = useForm({});

const submit = () => {
    form.post(route('verification.send'));
};
</script>

<template>
    <AuthSplitLayout title="Verify Your Email" description="Confirm your email address to continue.">
        <Head title="Email verification" />

        <div v-if="status === 'verification-link-sent'" class="mb-4 text-center text-sm font-medium text-green-600">
            A new verification link has been sent to the email address you provided during registration.
        </div>

        <div class="verify-copy">Please check your inbox and follow the verification link we sent you. If it hasn’t arrived, request another email below.</div>
        <form @submit.prevent="submit" class="verify-form text-center">
            <Button class="auth-submit w-full" :disabled="form.processing">
                <LoaderCircle v-if="form.processing" class="h-4 w-4 animate-spin" />
                <span v-else>Resend Verification Email</span>
            </Button>

            <TextLink :href="route('logout')" method="post" as="button" class="verify-logout">Log out</TextLink>
        </form>
    </AuthSplitLayout>
</template>

<style scoped>
.verify-copy{margin-bottom:25px;border:1px solid #e5e1ef;border-radius:12px;background:#faf9ff;padding:16px;color:#62657d;font-size:15px;line-height:1.6}.verify-form{display:flex;flex-direction:column;gap:24px}.auth-submit{height:55px;border:0;border-radius:13px;background:linear-gradient(100deg,#7d0ceb,#4e09d5);font-size:16px;font-weight:800;color:white}.verify-logout{align-self:center;color:#5713d2;font-size:14px;font-weight:700;text-decoration:none}
</style>
