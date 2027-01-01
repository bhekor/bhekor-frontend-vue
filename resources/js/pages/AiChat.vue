<script setup lang="ts">
import ProviderModel, { type ModelOption } from '@/components/ai/ProviderModel.vue';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import AppLayout from '@/layouts/AppLayout.vue';
import { adminUrl } from '@/lib/admin-url';
import { ApiClientError, readXsrfToken } from '@/lib/api';

import { Head } from '@inertiajs/vue3';
import {
    Box,
    Check,
    ChevronDown,
    ChevronRight,
    Clock,
    CodeXml,
    Download,
    Ellipsis,
    Info,
    LayoutGrid,
    MessageSquareMore,
    Palette,
    PanelLeft,
    PanelRight,
    Plus,
    Search,
    SendHorizontal,
    Share,
    Smartphone,
    Sparkles,
    Star,
    Type,
    Zap,
} from 'lucide-vue-next';
import { computed, nextTick, ref } from 'vue';

const props = defineProps<{ configured: boolean; models: ModelOption[]; canConfigure?: boolean }>();

type Message = { role: 'user' | 'assistant'; content: string; at: Date };
function newThread() {
    return { id: crypto.randomUUID?.(), selection: '', messages: [] as Message[], created: new Date(), starred: false, draft: '', error: '' };
}
const threads = ref<ReturnType<typeof newThread>[]>([]);
const chat = ref(newThread());
const selected = computed(() => props.models.find((option) => option.id === chat.value.selection) ?? props.models[0]);
const pending = ref(false);
const search = ref('');
const panel = ref<'history' | 'details'>();
const input = ref<HTMLTextAreaElement>();
const feed = ref<HTMLElement>();
const copied = ref(false);
const prompts = ['Draft a welcome post for my website', 'Suggest a homepage layout', 'Plan a month of blog topics'];
const actions = [
    [Palette, 'Change colors', 'Suggest a new color palette for my website.'],
    [Type, 'Update typography', 'Recommend typography for my website.'],
    [LayoutGrid, 'Create a section', 'Write HTML and CSS for a new website section.'],
    [Smartphone, 'Make it responsive', 'Help me make my website responsive.'],
] as const;
const capabilities = [
    'Suggest theme and design changes',
    'Help build or edit templates',
    'Write and improve code (HTML, CSS, JS)',
    'Plan new features and functionality',
    'Troubleshoot and optimize your site',
];
const time = (date: Date) => date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const day = (date: Date) => (date.toDateString() === new Date().toDateString() ? 'Today' : date.toLocaleDateString());
const title = (thread: ReturnType<typeof newThread>) => thread.messages[0]?.content.split('\n')[0].slice(0, 80) || 'New conversation';
const groups = computed(() => {
    const result = new Map<string, typeof threads.value>();
    for (const item of threads.value) {
        if (!item.messages.some((m) => m.content.toLowerCase().includes(search.value.trim().toLowerCase()))) continue;
        const label = item.starred ? 'Starred' : day(item.created);
        if (!result.has(label)) result.set(label, []);
        result.get(label)?.push(item);
    }
    return result;
});
function select(thread = newThread()) {
    chat.value = thread;
    panel.value = undefined;
    copied.value = false;
    search.value = '';
    void scrollDown();
    input.value?.focus();
}
function suggest(text: string) {
    chat.value.draft = text;
    panel.value = undefined;
    input.value?.focus();
}
const transcript = computed(() => chat.value.messages.map((m) => (m.role === 'user' ? 'You' : 'Branble AI') + ': ' + m.content).join('\n\n'));
async function copyChat() {
    try {
        await navigator.clipboard.writeText(transcript.value);
        copied.value = true;
        setTimeout(() => (copied.value = false), 2000);
    } catch {
        chat.value.error = 'Unable to copy. Download the conversation instead.';
    }
}
function download(text: string, name: string) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
async function scrollDown() {
    await nextTick();
    if (feed.value) feed.value.scrollTop = feed.value.scrollHeight;
}
async function send() {
    const thread = chat.value;
    const content = thread.draft.trim();
    if (!props.configured || !content || pending.value) return;
    if (!thread.messages.length) {
        thread.created = new Date();
        threads.value.unshift(thread);
    }
    thread.messages.push({ role: 'user', content, at: new Date() });
    thread.draft = '';
    pending.value = true;
    thread.error = '';
    await scrollDown();
    try {
        const context = thread.messages.slice(-11).map(({ role, content }) => ({ role, content: Array.from(content).slice(0, 4000).join('') }));
        const response = await fetch(adminUrl('/ai-chat'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-XSRF-TOKEN': readXsrfToken() ?? '',
                'X-Requested-With': 'XMLHttpRequest',
            },
            body: JSON.stringify({ messages: context, conversation_id: thread.id, selection: thread.selection || null, stream: true }),
        });
        if (!response.ok) throw new ApiClientError(response.status, { code: 'AI_UNAVAILABLE', message: 'Could not get a reply.' });
        thread.messages.push({ role: 'assistant', content: '', at: new Date() });
        const answer = thread.messages[thread.messages.length - 1];
        if (response.headers.get('content-type')?.includes('application/x-ndjson') && response.body) {
            const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
            let buffer = '';
            let complete = false;
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const lines = (buffer + value).split('\n');
                buffer = lines.pop() ?? '';
                for (const line of lines) {
                    const event = JSON.parse(line);
                    if (event.status) {
                        if (!event.reply) throw new ApiClientError(502, { code: 'AI_UNAVAILABLE', message: event.status });
                        answer.content = event.reply;
                        complete = true;
                    } else answer.content += event.delta;
                }
                await scrollDown();
            }
            if (!complete) throw new Error('Interrupted');
        } else answer.content = (await response.json()).data.reply;
    } catch (e) {
        if (thread.messages.at(-1)?.role === 'assistant') thread.messages.pop();
        thread.messages.pop();
        if (!thread.messages.length) threads.value = threads.value.filter((t) => t !== thread);
        thread.draft = content;
        thread.error =
            e instanceof ApiClientError && e.status === 429
                ? 'Please wait a minute before sending again.'
                : e instanceof ApiClientError
                  ? e.message
                  : 'Could not get a reply. Please try again.';
    } finally {
        pending.value = false;
        await scrollDown();
        input.value?.focus();
    }
}
</script>

<template>
    <Head title="AI Chat" />
    <AppLayout>
        <main class="chat" @keydown.esc="panel = undefined">
            <header class="flex items-center gap-3">
                <Sparkles class="accent hidden size-10 sm:block" />
                <div class="mr-auto">
                    <h1 class="flex items-center gap-3 text-[22px] font-extrabold leading-tight tracking-[-0.03em]">
                        AI Chat <span class="rounded-full bg-purple-100 px-3 py-1 text-[13px] font-bold text-purple-800">Beta</span>
                    </h1>
                    <p class="mt-1 hidden text-[15px] lg:block">Your AI assistant for building, managing and growing your website.</p>
                </div>
                <DropdownMenu>
                    <DropdownMenuTrigger class="model" :disabled="pending" aria-label="Choose AI provider and model">
                        <ProviderModel v-if="selected" :option="selected" compact />
                        <template v-else><Box class="accent" />Branble AI</template>
                        <ChevronDown />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" class="max-h-[70dvh] w-[min(360px,92vw)] overflow-y-auto rounded-xl p-2 text-sm">
                        <template v-if="models.length">
                            <DropdownMenuItem class="flex gap-2 rounded-lg px-3 py-2" @select="chat.selection = ''">
                                <Sparkles class="size-5 text-violet-600" />
                                <span class="flex-1 font-semibold"
                                    >Use settings default<span class="block text-xs font-normal text-muted-foreground"
                                        >Follow your routing and fallback settings</span
                                    ></span
                                >
                                <Check v-if="!chat.selection" class="size-4 text-violet-700" />
                            </DropdownMenuItem>
                            <div v-for="source in [...new Set(models.map((option) => option.source))]" :key="source">
                                <div class="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground">
                                    {{ source === 'personal' ? 'My providers' : 'Platform models' }}
                                </div>
                                <DropdownMenuItem
                                    v-for="option in models.filter((item) => item.source === source)"
                                    :key="option.id"
                                    class="flex gap-2 rounded-lg px-3 py-2"
                                    :class="{ 'bg-violet-100/60': chat.selection === option.id }"
                                    @select="chat.selection = option.id"
                                >
                                    <ProviderModel :option="option" />
                                    <Check v-if="chat.selection === option.id" class="size-4 text-violet-700" />
                                </DropdownMenuItem>
                            </div>
                        </template>
                        <p v-else class="p-2">No AI provider configured.</p>
                        <DropdownMenuItem v-if="canConfigure" as-child>
                            <a :href="adminUrl('/website-settings/ai')" target="_blank" rel="noopener">Manage AI providers</a>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                <button class="primary px-4 sm:px-6" :disabled="pending" @click="select()"><Plus /> New Chat</button>
            </header>
            <div class="workspace">
                <button v-if="panel" aria-label="Close panel" class="absolute inset-0 z-10 bg-black/20" @click="panel = undefined" />
                <aside class="history" :class="{ open: panel === 'history' }">
                    <button class="new" :disabled="pending" @click="select()"><Plus />New Conversation</button>
                    <label class="flex items-center gap-2 rounded-xl border border-violet-100 px-3 py-2.5 focus-within:border-purple-500"
                        ><Search /><input
                            v-model="search"
                            type="search"
                            class="min-w-0 flex-1 bg-transparent text-[13px] outline-none"
                            placeholder="Search conversations..."
                            aria-label="Search conversations"
                    /></label>
                    <div class="min-h-24 flex-1 overflow-y-auto">
                        <section v-for="[label, items] in groups" :key="label">
                            <h3 class="my-2 text-[13px] font-bold">{{ label }}</h3>
                            <button
                                v-for="item in items"
                                :key="threads.indexOf(item)"
                                class="entry"
                                :aria-current="chat === item"
                                :disabled="pending"
                                @click="select(item)"
                            >
                                <Star v-if="item.starred" /><MessageSquareMore v-else /><span class="flex-1 truncate text-left">{{
                                    title(item)
                                }}</span
                                ><small>{{ time(item.created) }}</small
                                ><ChevronRight class="size-3" />
                            </button>
                        </section>
                        <p v-if="!groups.size" class="py-2 text-sm text-muted-foreground">
                            {{ search ? 'No matching conversations' : 'Your conversations will appear here.' }}
                        </p>
                    </div>
                    <div class="promo">
                        <Sparkles class="accent size-8" />
                        <h2 class="mt-2 text-lg font-extrabold">Get more from AI</h2>
                        <p class="mb-3">Recent messages go to your configured AI provider. Leaving this page clears the chat.</p>
                        <DropdownMenu v-if="configured"
                            ><DropdownMenuTrigger class="primary px-4 text-sm" :disabled="pending"><Sparkles />Try a prompt</DropdownMenuTrigger>
                            <DropdownMenuContent
                                ><DropdownMenuItem v-for="prompt in prompts" :key="prompt" @select="suggest(prompt)">{{
                                    prompt
                                }}</DropdownMenuItem></DropdownMenuContent
                            ></DropdownMenu
                        >
                    </div>
                </aside>
                <section class="card conversation">
                    <div class="flex min-h-[69px] shrink-0 items-center gap-2 border-b px-3 sm:px-5">
                        <button class="history-toggle" aria-label="Conversations" @click="panel = 'history'"><PanelLeft /></button>
                        <span class="accent mr-1 hidden rounded-2xl bg-purple-100 p-2.5 sm:block"><Sparkles /></span>
                        <div class="mr-auto min-w-0">
                            <h2 class="truncate">{{ title(chat) }}</h2>
                            <p class="truncate text-[13px]">Branble AI • {{ day(chat.created) }} at {{ time(chat.created) }}</p>
                        </div>
                        <button
                            aria-label="Star conversation"
                            :aria-pressed="chat.starred"
                            :disabled="!chat.messages.length"
                            @click="chat.starred = !chat.starred"
                        >
                            <Star :class="{ 'accent fill-current': chat.starred }" />
                        </button>
                        <button
                            :aria-label="copied ? 'Copied' : 'Copy conversation'"
                            title="Copy conversation"
                            :disabled="!chat.messages.length"
                            @click="copyChat"
                        >
                            <Check v-if="copied" /><Share v-else />
                        </button>
                        <DropdownMenu
                            ><DropdownMenuTrigger aria-label="More options"><Ellipsis /></DropdownMenuTrigger>
                            <DropdownMenuContent align="end"
                                ><DropdownMenuItem :disabled="!chat.messages.length" @select="download(transcript, 'branble-chat.txt')"
                                    ><Download />Download conversation</DropdownMenuItem
                                ><DropdownMenuItem :disabled="pending" @select="select()">New chat</DropdownMenuItem></DropdownMenuContent
                            ></DropdownMenu
                        >
                        <button class="details-toggle" aria-label="Chat details and quick actions" @click="panel = 'details'"><PanelRight /></button>
                    </div>
                    <div ref="feed" role="log" aria-label="Conversation" class="flex flex-1 flex-col gap-5 overflow-y-auto p-4 sm:px-7">
                        <div v-if="!chat.messages.length" class="m-auto max-w-sm py-4 text-center">
                            <Sparkles class="accent mx-auto mb-4 size-12 rounded-2xl bg-purple-100 p-2" />
                            <h2>What would you like to create?</h2>
                            <div v-if="configured" class="mt-5 grid gap-2">
                                <button
                                    v-for="prompt in prompts"
                                    :key="prompt"
                                    class="rounded-xl border border-violet-100 p-3 text-sm"
                                    @click="suggest(prompt)"
                                >
                                    {{ prompt }}
                                </button>
                            </div>
                            <p v-else class="mt-3 text-muted-foreground">
                                You can draft a message below.
                                <a v-if="canConfigure" class="accent underline" :href="adminUrl('/website-settings/ai')">Configure AI in Settings</a>
                                <span v-else>Ask your administrator to connect an AI provider to send it.</span>
                            </p>
                        </div>
                        <article
                            v-for="(message, i) in chat.messages"
                            :key="i"
                            class="message"
                            :class="message.role"
                            :aria-label="message.role === 'user' ? 'You' : 'Branble AI'"
                        >
                            <div class="bubble">
                                <p class="whitespace-pre-wrap">{{ message.content }}</p>
                                <button
                                    v-if="message.role === 'assistant' && message.content.includes('```')"
                                    class="primary mt-3 px-3 text-xs"
                                    @click="download(message.content, 'branble-response.txt')"
                                >
                                    <Download />Download response
                                </button>
                            </div>
                            <time class="px-1 text-xs text-muted-foreground" :datetime="message.at.toISOString()">{{ time(message.at) }}</time>
                        </article>
                        <span v-if="pending" class="accent animate-pulse">Writing a reply…</span>
                    </div>
                    <p v-if="chat.error" role="alert" class="px-5 py-2 text-sm text-red-600">{{ chat.error }}</p>
                    <form @submit.prevent="send">
                        <textarea
                            ref="input"
                            v-model="chat.draft"
                            :disabled="pending"
                            maxlength="4000"
                            rows="1"
                            aria-label="Message"
                            placeholder="Message Branble AI..."
                            class="block max-h-32 min-h-6 w-full resize-none bg-transparent outline-none [field-sizing:content]"
                            @keydown.enter.exact="
                                if (configured && !$event.isComposing) {
                                    $event.preventDefault();
                                    send();
                                }
                            "
                        />
                        <div class="mt-2 flex items-center gap-3">
                            <DropdownMenu
                                ><DropdownMenuTrigger aria-label="Suggested prompts" :disabled="pending"><Plus /></DropdownMenuTrigger
                                ><DropdownMenuContent
                                    ><DropdownMenuItem v-for="prompt in prompts" :key="prompt" @select="suggest(prompt)">{{
                                        prompt
                                    }}</DropdownMenuItem></DropdownMenuContent
                                ></DropdownMenu
                            >
                            <button type="button" aria-label="Ask for code" :disabled="pending" @click="suggest('Write code for ')">
                                <CodeXml />
                            </button>
                            <small class="ml-auto text-xs text-muted-foreground">{{
                                configured ? 'Enter to send' : 'Provider not configured'
                            }}</small>
                            <button class="primary size-9" aria-label="Send message" :disabled="!configured || pending || !chat.draft.trim()">
                                <SendHorizontal />
                            </button>
                        </div>
                    </form>
                </section>
                <aside class="details" :class="{ open: panel === 'details' }">
                    <details open class="card">
                        <summary class="flex cursor-pointer items-center gap-2">
                            <Info class="accent" />
                            <h2>About This Chat</h2>
                            <ChevronDown class="ml-auto" />
                        </summary>
                        <dl class="mt-5 grid gap-3">
                            <div>
                                <MessageSquareMore />Topic
                                <dd>{{ title(chat) }}</dd>
                            </div>
                            <div>
                                <Box />Model
                                <dd class="text-right" :title="selected?.model">
                                    {{ selected?.name ?? 'Not configured'
                                    }}<span v-if="selected" class="block whitespace-normal break-all text-xs font-medium text-muted-foreground">{{
                                        selected.model
                                    }}</span>
                                </dd>
                            </div>
                            <div>
                                <Clock />Created
                                <dd>{{ day(chat.created) }}, {{ time(chat.created) }}</dd>
                            </div>
                            <div>
                                <MessageSquareMore />Messages
                                <dd>{{ chat.messages.length }}</dd>
                            </div>
                        </dl>
                    </details>
                    <section class="card">
                        <h2><Zap />Quick Actions</h2>
                        <div class="mt-3 grid grid-cols-2 gap-2.5">
                            <button v-for="[icon, label, prompt] in actions" :key="label" class="action" :disabled="pending" @click="suggest(prompt)">
                                <component :is="icon" class="accent size-6" />{{ label }}<ChevronRight class="absolute right-2 top-5 size-4" />
                            </button>
                        </div>
                    </section>
                    <section class="card">
                        <h2><Sparkles />What I Can Do</h2>
                        <ul class="mt-4 grid gap-2 leading-5">
                            <li v-for="item in capabilities" :key="item" class="flex gap-2"><Check class="accent" />{{ item }}</li>
                        </ul>
                    </section>
                </aside>
            </div>
        </main>
    </AppLayout>
</template>
<style scoped>
.chat {
    --purple: #7109d4;
    --line: #e2dfed;
    --panel: #fcfbffdf;
    display: flex;
    flex-direction: column;
    height: calc(100dvh - 62px);
    min-height: 0;
    background: linear-gradient(115deg, #f7f6ff, #f1f1fc);
    color: #100f26;
    font-size: 14px;
    letter-spacing: -0.025em;
    container-type: inline-size;
}
:global(.dark .chat) {
    --panel: #1d1930;
    --line: #403950;
    --purple: #c595ff;
    background: #131021;
    color: #faf8ff;
}
header {
    padding: 0 24px;
    height: 96px;
    flex-shrink: 0;
}
.workspace {
    position: relative;
    display: grid;
    grid-template-columns: 22.5% minmax(0, 1fr) 24.5%;
    gap: 14px;
    padding: 0 16px 14px 10px;
    min-height: 0;
    flex: 1;
}
.card,
.history {
    border: 1px solid var(--line);
    border-radius: 16px;
    background: var(--panel);
    box-shadow: 0 3px 10px #37227305;
}
.history,
.details,
.conversation {
    display: flex;
    flex-direction: column;
    min-height: 0;
    gap: 14px;
}
.history,
.details {
    overflow: auto;
    font-size: 14px;
}
.details {
    --thumb: color-mix(in srgb, var(--purple) 32%, var(--line));
}
.details::-webkit-scrollbar {
    width: 4px;
}
.details::-webkit-scrollbar-thumb {
    background: var(--thumb);
    border-radius: 999px;
}
.details::-webkit-scrollbar-thumb:hover {
    background: var(--purple);
}
@supports not selector(::-webkit-scrollbar) {
    .details {
        scrollbar-width: thin;
        scrollbar-color: var(--thumb) transparent;
    }
}
.history {
    padding: 12px;
    border-color: transparent;
    background: color-mix(in srgb, var(--panel) 70%, transparent);
}
.conversation {
    gap: 0;
    overflow: hidden;
}
button,
.model {
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-weight: 600;
    min-height: 32px;
}
button:disabled {
    cursor: default;
    opacity: 0.65;
}
button:hover:enabled {
    color: var(--purple);
    background-color: #9036ff10;
}
svg {
    flex-shrink: 0;
}
svg:not([class*='size-']) {
    width: 20px;
    height: 20px;
}
.accent,
h2 svg {
    color: var(--purple);
}
.primary,
.model,
.new {
    border-radius: 11px;
    min-height: 42px;
    border: 1px solid var(--line);
}
.model {
    width: clamp(190px, 22cqw, 286px);
    min-width: 0;
    background: var(--panel);
    padding: 0 16px;
}
.primary,
.primary:hover:enabled {
    background: linear-gradient(#8b35f2, #641ddb);
    color: white;
    border-color: #6317d5;
    box-shadow: inset 0 1px 2px #ffffff38;
}
.primary:hover:enabled {
    filter: brightness(1.12);
}
header button {
    height: 44px;
    font-size: 13px;
}
.new,
.entry[aria-current='true'] {
    background: #9535ff15;
    color: var(--purple);
}
.entry {
    width: 100%;
    border-radius: 9px;
    font-size: 13px;
    padding: 10px;
    gap: 7px;
}
.entry svg:first-child,
dl svg {
    width: 16px;
    height: 16px;
}
.promo {
    background: linear-gradient(140deg, #b986fb22, #9744fa35);
    padding: 16px;
    border-radius: 16px;
    border: 1px solid var(--line);
    line-height: 1.35;
}
h2 {
    font-size: 16px;
    font-weight: 800;
    letter-spacing: -0.04em;
}
.details .card {
    padding: 14px 15px;
}
.details h2,
dl div {
    display: flex;
    gap: 10px;
    align-items: center;
}
dd {
    margin-left: auto;
    max-width: 65%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
}
.action {
    position: relative;
    flex-direction: column;
    align-items: flex-start;
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 10px 8px;
    text-align: left;
    letter-spacing: -0.025em;
    font-size: 13px;
    gap: 5px;
}
.message {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    align-self: flex-start;
    max-width: 88%;
    gap: 4px;
}
.message.user {
    align-items: flex-end;
    align-self: flex-end;
    max-width: 80%;
}
.bubble {
    max-width: 100%;
    overflow-wrap: anywhere;
    background: #8880b014;
    border-radius: 16px;
    padding: 12px 16px;
    line-height: 1.55;
    min-width: 0;
}
.assistant .bubble {
    border-bottom-left-radius: 4px;
}
.user .bubble {
    background: #a34fff20;
    border-bottom-right-radius: 4px;
}
form textarea {
    font-size: 15px;
    line-height: 24px;
    color: inherit;
}
form textarea::placeholder {
    color: #73708a;
    opacity: 1;
}
form {
    flex: none;
    margin: 0 18px 18px;
    border: 1px solid #c9c4dc;
    border-radius: 15px;
    padding: 10px 14px;
    background: var(--panel);
    box-shadow: 0 2px 7px #22154a12;
}
form:focus-within {
    border-color: var(--purple);
}
form .primary,
.promo .primary {
    min-height: 36px;
    border-radius: 9px;
}
.history-toggle,
.details-toggle {
    display: none;
}
@container (max-width:1160px) {
    .workspace {
        grid-template-columns: 270px minmax(0, 1fr);
    }
    .details-toggle {
        display: flex;
    }
    .details {
        display: none;
    }
    aside.open {
        display: flex;
        position: absolute;
        inset: 0 0 0 auto;
        width: min(350px, 90%);
        background: var(--panel);
        z-index: 11;
        backdrop-filter: blur(20px);
    }
}
@container (max-width:830px) {
    .workspace {
        grid-template-columns: minmax(0, 1fr);
        padding: 0 8px 8px;
    }
    .history {
        display: none;
    }
    .history-toggle {
        display: flex;
    }
    .history.open {
        left: 0;
        right: auto;
    }
    header {
        height: 78px;
        padding: 0 12px;
    }
    header p,
    header > svg {
        display: none;
    }
    form textarea {
        font-size: 16px;
    }
    form {
        margin: 0 12px 14px;
    }
}
@container (max-width:500px) {
    header {
        flex-wrap: wrap;
        height: auto;
        padding-block: 10px;
        gap: 8px;
    }
    header .model {
        order: 3;
        width: 100%;
    }
    header h1 {
        font-size: 21px;
    }
    .conversation h2 {
        font-size: 14px;
    }
    .message,
    .message.user {
        max-width: 92%;
    }
    .bubble {
        font-size: 14px;
        padding: 10px;
    }
}
</style>
