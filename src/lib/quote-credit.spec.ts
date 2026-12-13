import { describe, it, expect } from 'vitest';
import { buildQuoteCredit } from './quote-credit';

describe('buildQuoteCredit', () => {
    it('names the author once when the source opens with the author', () => {
        expect(buildQuoteCredit('Paul Robeson', 'Paul Robeson, Bonds of Brotherhood, Jewish Life, November 1954 (Civil Rights Movement Archive)', '1954'))
            .toBe('Paul Robeson, Bonds of Brotherhood, Jewish Life, November 1954 (Civil Rights Movement Archive), 1954');
        expect(buildQuoteCredit('Benjamin Van Clark', 'Benjamin Van Clark, Seige at Savannah, Freedomways, 1st Quarter 1964', '1964'))
            .not.toMatch(/Benjamin Van Clark.*Benjamin Van Clark/);
    });

    it('names the author once when the title already says "by <author>"', () => {
        const out = buildQuoteCredit('Augusta Strong', "Negro Women in Freedom's Battles by Augusta Strong, Freedomways, Winter 1967", '1967');
        expect(out).toBe("Negro Women in Freedom's Battles by Augusta Strong, Freedomways, Winter 1967, 1967");
        expect(out.match(/Augusta Strong/g)).toHaveLength(1);
    });

    it('adds the figure when the source does not name them', () => {
        expect(buildQuoteCredit('Josephine Baker', 'Address to the March on Washington, 1963', '1963'))
            .toBe('Josephine Baker, Address to the March on Washington, 1963, 1963');
    });

    it('does not mistake a longer word for the figure', () => {
        expect(buildQuoteCredit('Ella Baker', 'Ella Bakeress Notes, 1960', '1960'))
            .toBe('Ella Baker, Ella Bakeress Notes, 1960, 1960');
    });
});
