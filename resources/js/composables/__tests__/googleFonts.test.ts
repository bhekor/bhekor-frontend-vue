import { fontLinks, googleFamilies } from '@/lib/google-fonts';
import { describe, expect, it } from 'vitest';

describe('Google Fonts preview', () => {
    it('loads exact families once across responsive and token styles', () => {
        expect(googleFamilies.length).toBeGreaterThan(1900);
        const links = fontLinks(':root{--bkr-body-font-family:"Inter Tight", Arial} @media(max-width:600px){p{font-family:Inter Tight}}');
        expect(links.match(/family=Inter\+Tight:/g)).toHaveLength(1);
        expect(links).not.toContain('family=Inter:');
        expect(fontLinks('p{font-family:system-ui,constructor,unknown}')).toBe('');
    });
});
