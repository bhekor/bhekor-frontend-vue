/**
 * Framework-independent rich-text document (bhekor-richtext v1).
 */

export type RichTextAlign = 'left' | 'center' | 'right';

export type RichTextBlockType =
    | 'paragraph'
    | 'heading'
    | 'bullet_list'
    | 'ordered_list'
    | 'quote'
    | 'code'
    | 'image'
    | 'horizontal_rule'
    | 'columns';

export interface RichTextBlock {
    type: RichTextBlockType;
    /** Editor-only identity; stripped before save. */
    clientId?: string;
    element_id?: string;
    button_href?: string;
    image_src?: string;
    text?: string;
    level?: number;
    align?: RichTextAlign;
    items?: string[];
    language?: string | null;
    media_id?: string;
    alt?: string;
    /** Image display width as a percentage of the content column (25–100). */
    width?: number;
    count?: number;
    cells?: string[];
}

export interface RichTextDocument {
    format: 'bhekor-richtext';
    version: 1;
    blocks: RichTextBlock[];
}

export function emptyRichTextDocument(): RichTextDocument {
    return {
        format: 'bhekor-richtext',
        version: 1,
        blocks: [{ type: 'paragraph', text: '', align: 'left' }],
    };
}

export function ensureRichTextDocument(value: unknown): RichTextDocument {
    if (
        value &&
        typeof value === 'object' &&
        (value as RichTextDocument).format === 'bhekor-richtext' &&
        Array.isArray((value as RichTextDocument).blocks)
    ) {
        const doc = value as RichTextDocument;
        return {
            format: 'bhekor-richtext',
            version: 1,
            blocks: doc.blocks.length ? doc.blocks : emptyRichTextDocument().blocks,
        };
    }

    return emptyRichTextDocument();
}
