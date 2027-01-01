<script setup lang="ts">
import { Layers3, Palette, Puzzle } from 'lucide-vue-next';

defineProps<{ title: string; description: string }>();
</script>

<template>
    <main class="auth-split">
        <aside class="auth-split-hero" aria-label="Branble CMS features">
            <img class="auth-split-waves" src="/images/auth/purple-gradient-waves.jpg" alt="" />
            <div class="auth-split-hero-content">
                <a href="/" class="auth-split-brand-light" aria-label="Branble CMS home"><span class="auth-split-mark light">B</span><span>Branble CMS</span></a>
                <div class="auth-split-pitch"><h1>Build, Manage and<br class="hidden xl:block" /> Grow Your Website</h1><p>A powerful content management system with<br class="hidden xl:block" /> a visual builder, theme builder, and more.</p></div>
                <img class="auth-split-art" src="/images/auth/page-builder-mockup.png" alt="Illustration of the Branble visual page builder" />
                <div class="auth-split-features">
                    <article><span><Layers3/></span><h2>Visual Page Builder</h2><p>Design stunning pages<br/>with drag and drop.</p></article>
                    <article><span><Palette/></span><h2>Theme Builder</h2><p>Create complete<br/>website themes visually.</p></article>
                    <article><span><Puzzle/></span><h2>Extend with Plugins</h2><p>Add new features and<br/>integrations easily.</p></article>
                </div>
            </div>
        </aside>
        <section class="auth-split-panel">
            <div class="auth-split-form">
                <a href="/" class="auth-split-brand-dark" aria-label="Branble CMS"><span class="auth-split-mark">B</span><span>Branble CMS</span></a>
                <header><h2>{{ title }}</h2><p>{{ description }}</p></header>
                <slot />
            </div>
        </section>
    </main>
</template>

<style scoped>
.auth-split{display:grid;grid-template-columns:48.25% 51.75%;height:100dvh;overflow:hidden;color:#0d1024;font-family:Manrope,Inter,ui-sans-serif,system-ui,sans-serif}
.auth-split-hero{position:sticky;top:0;height:100dvh;overflow:hidden;isolation:isolate;background:#4815d0;color:white;padding:46px 9.4% 40px}
.auth-split-waves{position:absolute;inset:0;z-index:-1;height:100%;width:100%;object-fit:cover;object-position:center}
.auth-split-hero-content{position:relative;height:100%;min-height:0;display:flex;flex-direction:column}
.auth-split-brand-light{display:inline-flex;width:fit-content;align-items:center;gap:13px;font-size:23px;font-weight:650;letter-spacing:-.04em}
.auth-split-mark{display:grid;place-items:center;width:42px;height:42px;flex:0 0 42px;border-radius:11px;background:linear-gradient(145deg,#8c38f4,#5816dd);box-shadow:0 6px 15px #6623ca33;color:#fff;font-size:32px;font-weight:850;line-height:1}
.auth-split-mark.light{width:44px;height:44px;flex-basis:44px;background:linear-gradient(145deg,#b573ff,#7728ef);box-shadow:0 7px 16px #290c8a44;font-size:33px}
.auth-split-pitch{margin-top:43px}.auth-split-pitch h1{font-size:clamp(30px,2.45vw,42px);font-weight:850;letter-spacing:-.045em;line-height:1.13}.auth-split-pitch p{margin-top:16px;color:#f0eaff;font-size:clamp(16px,1.25vw,21px);line-height:1.45}
.auth-split-art{position:absolute;left:50%;top:57%;width:min(72%,470px);max-height:38%;object-fit:contain;transform:translate(-50%,-50%);filter:drop-shadow(0 17px 18px #1a075133)}
.auth-split-features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:auto;text-align:center}.auth-split-features article>span{display:grid;width:60px;height:60px;margin:0 auto 10px;place-items:center;border:1px solid #d8c2ff55;border-radius:18px;background:#cbb0ff24;color:white;box-shadow:0 7px 16px #280b8444}.auth-split-features article>span svg{width:32px;height:32px;stroke-width:2.2}.auth-split-features h2{font-size:17px;font-weight:800;letter-spacing:-.025em;white-space:nowrap}.auth-split-features p{margin-top:7px;color:#f0eaff;font-size:15px;line-height:1.45}
.auth-split-panel{height:100dvh;overflow-y:auto;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 76% 34%,#fbfaff 0%,#fff 70%);padding:40px 8%}.auth-split-form{width:100%;max-width:542px}.auth-split-brand-dark{display:none;align-items:center;justify-content:center;gap:12px;margin-bottom:26px;font-size:24px;font-weight:600;letter-spacing:-.05em}.auth-split-form>header{margin-bottom:30px;text-align:center}.auth-split-form>header h2{font-size:30px;font-weight:850;letter-spacing:-.045em;line-height:1.2}.auth-split-form>header p{margin-top:7px;color:#686b83;font-size:15px}
@media(max-width:1023px){.auth-split{grid-template-columns:42% 58%}.auth-split-hero{padding:32px 7% 25px}.auth-split-pitch{margin-top:28px}.auth-split-pitch h1{font-size:clamp(28px,3vw,34px)}.auth-split-pitch p{font-size:16px}.auth-split-art{top:55%;width:min(80%,460px);max-height:43%}.auth-split-features{gap:10px}.auth-split-features h2{font-size:13px;white-space:normal}.auth-split-features p{font-size:12px}.auth-split-panel{padding-inline:7%}}
@media(max-width:640px){.auth-split{display:block;height:auto;min-height:100dvh;overflow:visible}.auth-split-hero{position:relative;height:405px;padding:25px 24px 20px}.auth-split-hero-content{min-height:360px}.auth-split-brand-light{font-size:21px}.auth-split-mark.light{height:42px;width:42px;flex-basis:42px;font-size:31px}.auth-split-pitch{margin-top:24px}.auth-split-pitch h1{font-size:31px}.auth-split-pitch p{margin-top:10px;font-size:15px}.auth-split-art{top:58%;left:auto;right:10px;width:46%;max-height:35%;transform:translateY(-50%)}.auth-split-features{grid-template-columns:1fr;gap:8px;max-width:52%;text-align:left}.auth-split-features article{display:flex;align-items:center;gap:10px;text-align:left}.auth-split-features article>span{width:35px;height:35px;flex-basis:35px;margin:0;border-radius:11px}.auth-split-features article>span svg{width:20px;height:20px}.auth-split-features h2{font-size:11px;white-space:normal}.auth-split-features p{display:none}.auth-split-panel{height:auto;min-height:620px;overflow:visible;padding:36px 22px}.auth-split-brand-dark{display:flex}.auth-split-form>header h2{font-size:27px}.auth-split-form>header p{font-size:14px}}
</style>
