// Family names and CSS2 variants from https://fonts.google.com/metadata/fonts
import variants from '../../data/google-fonts.json';

const catalog: Record<string, string> = variants;
export const googleFamilies = Object.keys(catalog).sort();

function urls(stack: string) {
    const result = new Set<string>();
    for (const item of stack.split(',')) {
        const name = item.trim().replace(/^['"]|['"]$/g, '');
        if (Object.hasOwn(catalog, name)) {
            result.add('https://fonts.googleapis.com/css2?family=' + name.replaceAll(' ', '+') + catalog[name] + '&display=swap');
        }
    }
    return result;
}

export function loadFonts(stack: string) {
    if (typeof document === 'undefined') return;
    for (const href of urls(stack)) {
        if (document.head.querySelector('link[href="' + href + '"]')) continue;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        document.head.append(link);
    }
}

export function fontLinks(css: string) {
    const matches = css.matchAll(/(?:font-family|--[\w-]*font-(?:sans|serif|body|heading))\s*:\s*([^;{}]+)/gi);
    const stacks = Array.from(matches, (match) => match[1]).join(',');
    return Array.from(urls(stacks), (href) => '<link rel="stylesheet" href="' + href.replace('&', '&amp;') + '">').join('');
}
