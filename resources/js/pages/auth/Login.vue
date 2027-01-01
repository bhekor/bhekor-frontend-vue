<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import TextLink from '@/components/TextLink.vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Head, useForm } from '@inertiajs/vue3';
import { Eye, EyeOff, Layers3, LoaderCircle, LockKeyhole, Mail, Palette, Puzzle } from 'lucide-vue-next';
import { ref, watch } from 'vue';
import { toast } from '@/shared/notifications';

const props = defineProps<{
    status?: string;
    canResetPassword: boolean;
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
    password: '',
    remember: false,
});
const passwordVisible = ref(false);

const submit = () => {
    form.post(route('login'), {
        onFinish: () => form.reset('password'),
    });
};

</script>

<template>
    <Head title="Log in" />

    <main class="login-page min-h-[100dvh] lg:grid lg:grid-cols-[48.25%_51.75%]">
        <section class="login-hero relative flex min-h-[540px] flex-col overflow-hidden px-[9.4%] pb-10 pt-[46px] text-white lg:min-h-[100dvh]" aria-label="Branble CMS features">
            <img class="login-hero-waves" src="/images/auth/purple-gradient-waves.jpg" alt="" />
            <div class="login-hero-content relative z-10 flex h-full flex-1 flex-col">
                <a href="/" class="login-brand-light inline-flex w-fit items-center gap-[13px]" aria-label="Branble CMS home">
                    <span class="branble-mark branble-mark-light">B</span><span>Branble CMS</span>
                </a>

                <div class="login-pitch mt-[43px]">
                    <h1>Build, Manage and<br class="hidden xl:block" /> Grow Your Website</h1>
                    <p>A powerful content management system with<br class="hidden xl:block" /> a visual builder, theme builder, and more.</p>
                </div>

                <img class="login-builder-art" src="/images/auth/page-builder-mockup.png" alt="Illustration of the Branble visual page builder" />

                <div class="login-features mt-auto grid grid-cols-3 gap-5 text-center">
                    <article>
                        <span><Layers3 /></span>
                        <h2>Visual Page Builder</h2>
                        <p>Design stunning pages<br />with drag and drop.</p>
                    </article>
                    <article>
                        <span><Palette /></span>
                        <h2>Theme Builder</h2>
                        <p>Create complete<br />website themes visually.</p>
                    </article>
                    <article>
                        <span><Puzzle /></span>
                        <h2>Extend with Plugins</h2>
                        <p>Add new features and<br />integrations easily.</p>
                    </article>
                </div>
            </div>
        </section>

        <section class="login-panel flex min-h-[620px] items-center justify-center px-6 py-12 sm:px-12 lg:min-h-[100dvh] lg:px-[8%] lg:py-10">
            <div class="login-form-wrap w-full max-w-[542px]">
                <div class="login-brand-dark mb-[39px] hidden items-center justify-center gap-[18px] max-sm:flex" aria-label="Branble CMS">
                    <span class="branble-mark branble-mark-purple">B</span><span>Branble CMS</span>
                </div>

                <header class="mb-[40px] text-center">
                    <h1>Welcome Back</h1>
                    <p>Sign in to your Branble CMS account</p>
                </header>

                <div v-if="status" class="login-message login-message-success" role="status">{{ status }}</div>

                <form class="flex flex-col" @submit.prevent="submit">
                    <div class="login-field">
                        <label for="email">Username or Email</label>
                        <div class="login-input-wrap">
                            <Mail class="login-field-icon" />
                            <input id="email" v-model="form.email" type="text" required autofocus autocomplete="username" :tabindex="1" placeholder="Enter your username or email" />
                        </div>
                        <InputError :message="form.errors.email" />
                    </div>

                    <div class="login-field mt-[26px]">
                        <label for="password">Password</label>
                        <div class="login-input-wrap">
                            <LockKeyhole class="login-field-icon" />
                            <input id="password" v-model="form.password" :type="passwordVisible ? 'text' : 'password'" required autocomplete="current-password" :tabindex="2" placeholder="Enter your password" />
                            <button type="button" class="login-password-toggle" :aria-label="passwordVisible ? 'Hide password' : 'Show password'" @click="passwordVisible = !passwordVisible">
                                <Eye v-if="passwordVisible"/><EyeOff v-else />
                            </button>
                        </div>
                        <InputError :message="form.errors.password" />
                    </div>

                    <div class="mt-[27px] flex items-center justify-between gap-4">
                        <label for="remember" class="login-remember">
                            <Checkbox id="remember" v-model:checked="form.remember" :tabindex="3" />
                            <span>Remember me</span>
                        </label>
                        <TextLink v-if="canResetPassword" :href="route('password.request')" class="login-forgot" :tabindex="4">Forgot your password?</TextLink>
                    </div>

                    <Button type="submit" class="login-submit mt-[34px] w-full" :tabindex="5" :disabled="form.processing">
                        <LoaderCircle v-if="form.processing" class="size-4 animate-spin" />
                        <span v-else>Log In</span>
                    </Button>


                    <p class="login-register mt-[43px] text-center">Don't have an account? <TextLink :href="route('register')" :tabindex="6">Create one</TextLink></p>
                </form>
            </div>
        </section>
    </main>
</template>

<style scoped>
.login-page{height:100dvh;overflow:hidden;font-family:Manrope,Inter,ui-sans-serif,system-ui,sans-serif;background:#fff;color:#0d1024}
.login-hero{position:sticky;top:0;isolation:isolate;background:#4815d0}
.login-hero-waves{position:absolute;inset:0;z-index:-1;height:100%;width:100%;object-fit:cover;object-position:center}
.login-hero-content{min-height:calc(100dvh - 86px)}
.login-brand-light{font-size:23px;font-weight:650;letter-spacing:-.04em}
.branble-mark{display:grid;place-items:center;border-radius:13px;font-weight:850;line-height:1;color:#fff}
.branble-mark-light{height:44px;width:44px;border-radius:11px;background:linear-gradient(145deg,#b573ff,#7728ef);box-shadow:0 7px 16px #290c8a44;font-size:33px}
.branble-mark-purple{height:64px;width:64px;background:linear-gradient(145deg,#8c38f4,#5816dd);box-shadow:0 6px 15px #6623ca33;font-size:48px}
.login-pitch h1{font-size:clamp(30px,2.45vw,42px);font-weight:850;letter-spacing:-.045em;line-height:1.13}
.login-pitch p{margin-top:16px;font-size:clamp(16px,1.25vw,21px);line-height:1.45;color:#f0eaff}
.login-builder-art{position:absolute;left:50%;top:57%;width:min(72%,470px);max-height:38%;object-fit:contain;transform:translate(-50%,-50%);filter:drop-shadow(0 17px 18px rgba(26,7,91,.2))}
.login-features{padding-bottom:0}
.login-features article>span{display:grid;width:60px;height:60px;margin:0 auto 10px;place-items:center;border:1px solid #d8c2ff55;border-radius:18px;background:#cbb0ff24;color:white;box-shadow:0 7px 16px #280b8444}
.login-features article>span svg{width:32px;height:32px;stroke-width:2.2}
.login-features h2{font-size:17px;font-weight:800;letter-spacing:-.025em;white-space:nowrap}
.login-features p{margin-top:7px;font-size:15px;line-height:1.45;color:#f0eaff}
.login-panel{height:100dvh;overflow-y:auto;background:radial-gradient(ellipse at 76% 34%,#fbfaff 0%,#fff 70%)}
.login-brand-dark{font-size:30px;font-weight:600;letter-spacing:-.05em}
.login-brand-dark .branble-mark-purple{height:50px;width:50px;font-size:38px}
.login-form-wrap>header h1{font-size:28px;font-weight:850;letter-spacing:-.045em;line-height:1.2}
.login-form-wrap>header p{margin-top:7px;font-size:14px;color:#686b83}
.login-field label{display:block;margin-bottom:8px;font-size:15px;font-weight:750;color:#10111e}
.login-input-wrap{display:flex;height:55px;align-items:center;gap:15px;border:1px solid #d8d9e3;border-radius:13px;background:rgba(255,255,255,.85);padding:0 19px;box-shadow:inset 0 1px 2px #10112708;transition:border-color .15s,box-shadow .15s}
.login-input-wrap:focus-within{border-color:#8a45e5;box-shadow:0 0 0 3px #7f29e817}
.login-input-wrap input{width:100%;min-width:0;height:100%;border:0;background:transparent;outline:0;color:#16172a;font:inherit;font-size:15px}
.login-input-wrap input::placeholder{color:#777b91;opacity:1}
.login-input-wrap input:-webkit-autofill,.login-input-wrap input:-webkit-autofill:hover,.login-input-wrap input:-webkit-autofill:focus,.login-input-wrap input:-webkit-autofill:active{-webkit-text-fill-color:#16172a;-webkit-box-shadow:0 0 0 1000px #fff inset;box-shadow:0 0 0 1000px #fff inset;transition:background-color 9999s ease-out 0s}
.login-input-wrap input:autofill{color:#16172a;background-color:#fff}
.login-field-icon{height:24px;width:24px;flex:0 0 24px;color:#5f6681;stroke-width:1.9}
.login-password-toggle{display:grid;height:30px;width:30px;flex:0 0 30px;place-items:center;color:#5f6681}
.login-password-toggle svg{height:22px;width:22px}
.login-remember{display:flex;align-items:center;gap:15px;font-size:15px;font-weight:650;cursor:pointer}
.login-remember :deep([role=checkbox]){height:27px;width:27px;border-color:#c9cce0;border-radius:6px}
.login-remember :deep([role=checkbox][data-state=checked]){border-color:#6e1ee3;background:#6e1ee3;color:white}
.login-forgot,.login-register :deep(a){color:#5713d2;font-weight:750;text-decoration:none}.login-forgot:hover,.login-register :deep(a:hover){text-decoration:underline}
.login-forgot{font-size:15px}
.login-submit{height:55px;border:0;border-radius:13px;background:linear-gradient(100deg,#7d0ceb,#4e09d5);font-size:16px;font-weight:800;color:white;box-shadow:0 4px 10px #641bd12b}
.login-submit:hover{background:linear-gradient(100deg,#7310df,#4707c9)}
.login-register{font-size:15px;color:#656981}
.login-message{margin:-22px 0 20px;border:1px solid #e3dcf0;border-radius:10px;background:#f8f5ff;padding:11px 14px;color:#4d3880;font-size:14px}
.login-message-success{border-color:#c7ead2;background:#f0fbf3;color:#1d6836}
@media(max-width:1023px){.login-hero{min-height:490px;padding:32px 7% 25px}.login-hero-content{min-height:430px}.login-pitch{margin-top:28px}.login-builder-art{top:55%;width:min(80%,460px);max-height:43%}.login-features{gap:10px}.login-features h2{font-size:14px}.login-features p{font-size:12px}.login-panel{min-height:650px;padding-inline:9%}.login-form-wrap{max-width:560px}}
@media(max-width:640px){.login-hero{min-height:405px;padding:25px 24px 20px}.login-hero-content{min-height:360px}.login-brand-light{font-size:21px}.branble-mark-light{height:42px;width:42px;font-size:31px}.login-pitch{margin-top:24px}.login-pitch h1{font-size:31px}.login-pitch p{margin-top:10px;font-size:15px}.login-builder-art{top:58%;left:auto;right:10px;width:46%;max-height:35%;transform:translateY(-50%)}.login-features{grid-template-columns:1fr;gap:8px;max-width:52%;margin-top:auto;text-align:left}.login-features article{display:flex;align-items:center;gap:10px;text-align:left}.login-features article>span{width:35px;height:35px;flex:0 0 35px;margin:0;border-radius:11px}.login-features article>span svg{width:20px;height:20px}.login-features article>div{min-width:0}.login-features h2{font-size:11px;white-space:normal}.login-features p{display:none}.login-panel{min-height:650px;padding:36px 22px}.login-brand-dark{margin-bottom:28px;font-size:24px}.login-brand-dark .branble-mark-purple{height:42px;width:42px;font-size:32px}.login-form-wrap>header{margin-bottom:30px}.login-form-wrap>header h1{font-size:28px}.login-form-wrap>header p{font-size:15px}.login-field label,.login-remember,.login-forgot,.login-register{font-size:14px}.login-input-wrap{height:51px;padding-inline:14px}.login-submit{height:51px;font-size:15px}.login-register{margin-top:32px}}
</style>
