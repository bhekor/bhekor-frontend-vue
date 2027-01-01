/**
 * Typed Universal Builder Document structures for the visual editor.
 * Mirrors specs/builder/BUILDER-DOCUMENT-FORMAT.md (Draft).
 */

export type BuilderViewport = 'desktop' | 'tablet' | 'mobile';

export type BuilderStyleGroup = 'typography' | 'background' | 'border' | 'spacing' | 'sizing' | 'layout' | 'position' | 'effects';

export type BuilderStyleMap = Partial<Record<BuilderStyleGroup, Record<string, unknown>>>;

export interface BuilderBinding {
    source: string;
    path: string;
    fallback?: string | number | boolean | null;
}

export interface BuilderBreakpointOverride {
    settings?: Record<string, unknown>;
    styles?: BuilderStyleMap;
}

export interface BuilderElement {
    id: string;
    type: string;
    settings?: Record<string, unknown>;
    styles?: BuilderStyleMap;
    responsive?: {
        tablet?: BuilderBreakpointOverride;
        mobile?: BuilderBreakpointOverride;
    };
    bindings?: Record<string, BuilderBinding>;
    children?: BuilderElement[];
}

export interface UniversalBuilderDocument {
    format: string;
    format_version: string;
    id: string;
    type: string;
    title: string;
    description?: string | null;
    meta?: Record<string, unknown>;
    styles?: Record<string, unknown>;
    root: BuilderElement;
    created_at?: string | null;
    updated_at?: string | null;
}

export interface BuilderRenderResult {
    html: string;
    css: string;
    warnings: string[];
    meta: Record<string, unknown>;
}

export const BUILDER_MAX_DEPTH = 20;
export const BUILDER_MAX_ELEMENTS = 2000;
export const BUILDER_HISTORY_LIMIT = 50;

export const VIEWPORT_WIDTHS: Record<BuilderViewport, number | null> = {
    desktop: null,
    tablet: 820,
    mobile: 390,
};
