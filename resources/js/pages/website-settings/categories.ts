import {
    BookOpen,
    Image as ImageIcon,
    Layers3,
    Link2,
    Mail,
    MessageCircle,
    PencilLine,
    Puzzle,
    Search,
    Settings,
    ShieldCheck,
    Sparkles,
} from 'lucide-vue-next';
type SettingsCategory = { name: string; icon: typeof Settings; href: string };
export const categories: SettingsCategory[] = [
    { name: 'General', icon: Settings, href: '/website-settings/general' },
    { name: 'Writing & Publishing', icon: PencilLine, href: '/website-settings/writing' },
    { name: 'Reading', icon: BookOpen, href: '/website-settings/reading' },
    { name: 'Permalinks', icon: Link2, href: '/website-settings/permalinks' },
    { name: 'Media', icon: ImageIcon, href: '/website-settings/media' },
    { name: 'Discussion', icon: MessageCircle, href: '/website-settings/discussion' },
    { name: 'SEO', icon: Search, href: '/website-settings/seo' },
    { name: 'Email', icon: Mail, href: '/website-settings/email' },
    { name: 'Integrations', icon: Puzzle, href: '/website-settings/integrations' },
    { name: 'AI Configuration', icon: Sparkles, href: '/website-settings/ai' },
    { name: 'Security', icon: ShieldCheck, href: '/website-settings/security' },
    { name: 'Runtime & System', icon: Layers3, href: '/website-settings/runtime' },
];
