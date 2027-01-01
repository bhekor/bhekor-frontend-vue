/**
 * Frontend-only presentation metadata for Builder widgets.
 * Authoritative types/settings come from the backend widget registry.
 */

export type BuilderWidgetIcon =
    | 'box'
    | 'grid'
    | 'spacer'
    | 'divider'
    | 'heading'
    | 'text'
    | 'image'
    | 'button'
    | 'icon'
    | 'gallery'
    | 'video'
    | 'alert'
    | 'list'
    | 'quote'
    | 'puzzle';

export interface BuilderWidgetUiMeta {
    type: string;
    icon: BuilderWidgetIcon;
    hint: string;
}

const META: Record<string, BuilderWidgetUiMeta> = {
    'core.container': { type: 'core.container', icon: 'box', hint: 'Flex layout container' },
    'core.grid': { type: 'core.grid', icon: 'grid', hint: 'Responsive CSS grid' },
    'core.spacer': { type: 'core.spacer', icon: 'spacer', hint: 'Vertical spacing' },
    'core.divider': { type: 'core.divider', icon: 'divider', hint: 'Horizontal rule' },
    'core.heading': { type: 'core.heading', icon: 'heading', hint: 'Semantic heading' },
    'core.text': { type: 'core.text', icon: 'text', hint: 'Paragraph text' },
    'core.image': { type: 'core.image', icon: 'image', hint: 'Image from media or URL' },
    'core.button': { type: 'core.button', icon: 'button', hint: 'Call-to-action button' },
    'core.icon': { type: 'core.icon', icon: 'icon', hint: 'Allow-listed icon' },
    'core.gallery': { type: 'core.gallery', icon: 'gallery', hint: 'Image gallery grid' },
    'core.video': { type: 'core.video', icon: 'video', hint: 'Video or safe embed' },
    'core.alert': { type: 'core.alert', icon: 'alert', hint: 'Status message' },
    'core.list': { type: 'core.list', icon: 'list', hint: 'Ordered or unordered list' },
    'core.quote': { type: 'core.quote', icon: 'quote', hint: 'Blockquote' },
};

export function widgetUiMeta(type: string): BuilderWidgetUiMeta {
    return (
        META[type] ?? {
            type,
            icon: 'puzzle',
            hint: 'Registered widget',
        }
    );
}
