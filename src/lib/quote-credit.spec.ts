import { describe, it, expect } from 'vitest';
import { buildQuoteCredit } from './quote-credit';

describe('buildQuoteCredit', () => {
    it('names the author once when the source opens with the author', () => {
        expect(buildQuoteCredit('Paul Robeson', 'Paul Robeson, Bonds of Brotherhood, Jewish Life, November 1954 (Civil Rights Movement Archive)', '1954'))
            .toBe('Paul Robeson, Bonds of Brotherhood, Jewish Life, November 1954 (Civil Rights Movement Archive), 1954');
        expect(buildQuoteCredit('Benjamin Van Clark', 'Benjamin Van Clark, Seige at Savannah, Freedomways, 1st Quarter 1964', '1964'))
            .not.toMatch(/Benjamin Van Clark.*Benjamin Van Clark/);
        // Opening name followed by a colon, not a comma (live, published 2026-06-28).
        expect(buildQuoteCredit('Angela Davis', 'Angela Davis: An Autobiography, 1974', '1974'))
            .toBe('Angela Davis: An Autobiography, 1974, 1974');
    });

    it('names the author once when the title already says "by <author>"', () => {
        const out = buildQuoteCredit('Augusta Strong', "Negro Women in Freedom's Battles by Augusta Strong, Freedomways, Winter 1967", '1967');
        expect(out).toBe("Negro Women in Freedom's Battles by Augusta Strong, Freedomways, Winter 1967, 1967");
        expect(out.match(/Augusta Strong/g)).toHaveLength(1);
    });

    // Live sources (fh-content topics, 2026-12-13): an honorific between "by" and the name,
    // and a byline that stands as its own comma part after the title.
    it('names the author once when the byline carries an honorific ("by Mrs.", "by Rev.")', () => {
        const chaney = buildQuoteCredit('Fannie Lee Chaney', 'An Address by Mrs. Fannie Lee Chaney of Meridian, Mississippi, Freedomways, 1965 (Civil Rights Movement Archive)', '1965');
        expect(chaney).toBe('An Address by Mrs. Fannie Lee Chaney of Meridian, Mississippi, Freedomways, 1965 (Civil Rights Movement Archive), 1965');
        expect(chaney.match(/Fannie Lee Chaney/g)).toHaveLength(1);
        const campbell = buildQuoteCredit('Will D. Campbell', 'The Display of a Feather by Rev. Will D. Campbell, New South, January 1962', '1962');
        expect(campbell).toBe('The Display of a Feather by Rev. Will D. Campbell, New South, January 1962, 1962');
        expect(campbell.match(/Will D\. Campbell/g)).toHaveLength(1);
    });

    it('names the author once when the name is its own part after the title', () => {
        const baker = buildQuoteCredit('Ella Baker', 'Address to Hattiesburg Freedom Day Rally, Ella Baker, January 21, 1964', '1964');
        expect(baker).toBe('Address to Hattiesburg Freedom Day Rally, Ella Baker, January 21, 1964, 1964');
        expect(baker.match(/Ella Baker/g)).toHaveLength(1);
        expect(buildQuoteCredit('Will D. Campbell', 'Essay, Rev. Will D. Campbell, 1962', '1962'))
            .toBe('Essay, Rev. Will D. Campbell, 1962, 1962');
        expect(buildQuoteCredit('Will D. Campbell', 'Rev. Will D. Campbell, The Display of a Feather, 1962', '1962'))
            .toBe('Rev. Will D. Campbell, The Display of a Feather, 1962, 1962');
    });

    it('still adds the figure when the name is only inside a title or a longer part', () => {
        expect(buildQuoteCredit('Frederick Douglass', 'Narrative of the Life of Frederick Douglass, 1845', '1845'))
            .toBe('Frederick Douglass, Narrative of the Life of Frederick Douglass, 1845, 1845');
        expect(buildQuoteCredit('Ella Baker', 'Notes, Ella Baker papers, 1960', '1960'))
            .toBe('Ella Baker, Notes, Ella Baker papers, 1960, 1960');
        expect(buildQuoteCredit('Fannie Lee Chaney', 'A speech near Mrs. Fannie Lee Chaney, 1965', '1965'))
            .toBe('Fannie Lee Chaney, A speech near Mrs. Fannie Lee Chaney, 1965, 1965');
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
