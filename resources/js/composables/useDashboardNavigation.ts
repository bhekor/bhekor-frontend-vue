import { useDeveloperMode } from '@/composables/useDeveloperMode';
import { useCmsPermissions } from '@/composables/useCmsPermissions';
import {
    Activity,
    Blocks,
    FileText,
    Files,
    Image,
    LayoutGrid,
    LayoutTemplate,
    Newspaper,
    Palette,
    Puzzle,
    Settings,
    SlidersHorizontal,
    Store,
    Users,
} from 'lucide-vue-next';
import { computed, type Component } from 'vue';
type NavEntry = { label: string; path: string; icon: Component };
type NavSection = { label: string; entries: NavEntry[] };

export function useDashboardNavigation() {
    const developerMode = useDeveloperMode();
    const {
        canViewContent,
        canViewMedia,
        canManageContentTypes,
        canManageContentFields,
        canViewBuilder,
        canViewTemplates,
        canViewThemes,
        canViewDesignSystem,
        canViewExtensions,
        canInstallExtensions,
        canViewMarketplace,
        canManageMarketplace,
        canViewNavigation,
        canViewUsers,
        canViewRoles,
        canCreateUsers,
        canViewSettings,
    } = useCmsPermissions();

    return computed<NavSection[]>(() => {
        const overview: NavEntry[] = [{ label: 'Dashboard', path: '/dashboard', icon: LayoutGrid }];
        const content: NavEntry[] = [];
        if (canViewContent.value) {
            content.push({ label: 'Posts', path: '/content?type=post', icon: Newspaper });
            content.push({ label: 'Pages', path: '/content?type=page', icon: FileText });
        }
        if (canViewMedia.value) content.push({ label: 'Media', path: '/media', icon: Image });
        if (canManageContentTypes.value || canManageContentFields.value)
            content.push({ label: 'Content Types', path: '/content-types', icon: Files });

        const design: NavEntry[] = [];
        if (canViewThemes.value) design.push({ label: 'Themes', path: '/themes', icon: Palette });
        if (canViewNavigation.value) design.push({ label: 'Navigation', path: '/navigation', icon: SlidersHorizontal });
        if (developerMode.value && canViewBuilder.value) design.push({ label: 'Page Builder', path: '/builder', icon: LayoutGrid });
        if (developerMode.value && canViewTemplates.value) design.push({ label: 'Theme Builder', path: '/builder/templates', icon: LayoutTemplate });
        if (developerMode.value && canViewDesignSystem.value) design.push({ label: 'Design Systems', path: '/builder/design-system', icon: Blocks });

        const extend: NavEntry[] = [];
        if (canViewExtensions.value || canInstallExtensions.value) extend.push({ label: 'Plugins', path: canViewExtensions.value ? '/extensions' : '/extensions/install', icon: Puzzle });
        if (canViewMarketplace.value || canManageMarketplace.value) extend.push({ label: 'Marketplace', path: canViewMarketplace.value ? '/marketplace' : '/marketplace/manage', icon: Store });

        const manage: NavEntry[] = [];
        if (canViewUsers.value || canViewRoles.value || canCreateUsers.value) {
            const path = canViewUsers.value ? '/users' : canViewRoles.value ? '/access/roles' : '/users/create';
            manage.push({ label: 'Users & Roles', path, icon: Users });
        }
        if (canViewSettings.value) manage.push({ label: 'Settings', path: '/website-settings', icon: Settings });
        manage.push({ label: 'Activity & Logs', path: '/activity', icon: Activity });

        return [
            { label: 'Overview', entries: overview },
            { label: 'Content', entries: content },
            { label: 'Design & Build', entries: design },
            { label: 'Extend', entries: extend },
            { label: 'Manage', entries: manage },
        ].filter((section) => section.entries.length > 0);
    });
}
