import { describe, it, expect } from 'vitest';
import { buildQuoteCredit, buildQuoteCardText } from './quote-credit';

describe('buildQuoteCredit', () => {
    it('names the author once when the source opens with the author', () => {
        expect(buildQuoteCredit('Paul Robeson', 'Paul Robeson, Bonds of Brotherhood, Jewish Life, November 1954 (Civil Rights Movement Archive)', '1954'))
            .toBe('Paul Robeson, Bonds of Brotherhood, Jewish Life, November 1954 (Civil Rights Movement Archive), 1954');
        expect(buildQuoteCredit('Benjamin Van Clark', 'Benjamin Van Clark, Seige at Savannah, Freedomways, 1st Quarter 1964', '1964'))
            .not.toMatch(/Benjamin Van Clark.*Benjamin Van Clark/);
        // Opening name followed by a colon, not a comma (live, published 2026-06-28).
        expect(buildQuoteCredit('Angela Davis', 'Angela Davis: An Autobiography, 1974', '1974'))
            .toBe('Angela Davis: An Autobiography, 1974');
    });

    it('names the author once when the title already says "by <author>"', () => {
        const out = buildQuoteCredit('Augusta Strong', "Negro Women in Freedom's Battles by Augusta Strong, Freedomways, Winter 1967", '1967');
        expect(out).toBe("Negro Women in Freedom's Battles by Augusta Strong, Freedomways, Winter 1967");
        expect(out.match(/Augusta Strong/g)).toHaveLength(1);
    });

    // Live sources (fh-content topics, 2026-12-13): an honorific between "by" and the name,
    // and a byline that stands as its own comma part after the title.
    it('names the author once when the byline carries an honorific ("by Mrs.", "by Rev.")', () => {
        const chaney = buildQuoteCredit('Fannie Lee Chaney', 'An Address by Mrs. Fannie Lee Chaney of Meridian, Mississippi, Freedomways, 1965 (Civil Rights Movement Archive)', '1965');
        expect(chaney).toBe('An Address by Mrs. Fannie Lee Chaney of Meridian, Mississippi, Freedomways, 1965 (Civil Rights Movement Archive), 1965');
        expect(chaney.match(/Fannie Lee Chaney/g)).toHaveLength(1);
        const campbell = buildQuoteCredit('Will D. Campbell', 'The Display of a Feather by Rev. Will D. Campbell, New South, January 1962', '1962');
        expect(campbell).toBe('The Display of a Feather by Rev. Will D. Campbell, New South, January 1962');
        expect(campbell.match(/Will D\. Campbell/g)).toHaveLength(1);
    });

    it('names the author once when the name is its own part after the title', () => {
        const baker = buildQuoteCredit('Ella Baker', 'Address to Hattiesburg Freedom Day Rally, Ella Baker, January 21, 1964', '1964');
        expect(baker).toBe('Address to Hattiesburg Freedom Day Rally, Ella Baker, January 21, 1964');
        expect(baker.match(/Ella Baker/g)).toHaveLength(1);
        expect(buildQuoteCredit('Will D. Campbell', 'Essay, Rev. Will D. Campbell, 1962', '1962'))
            .toBe('Essay, Rev. Will D. Campbell, 1962');
        expect(buildQuoteCredit('Will D. Campbell', 'Rev. Will D. Campbell, The Display of a Feather, 1962', '1962'))
            .toBe('Rev. Will D. Campbell, The Display of a Feather, 1962');
    });

    it('still adds the figure when the name is only inside a title or a longer part', () => {
        expect(buildQuoteCredit('Frederick Douglass', 'Narrative of the Life of Frederick Douglass, 1845', '1845'))
            .toBe('Frederick Douglass, Narrative of the Life of Frederick Douglass, 1845');
        expect(buildQuoteCredit('Ella Baker', 'Notes, Ella Baker papers, 1960', '1960'))
            .toBe('Ella Baker, Notes, Ella Baker papers, 1960');
        expect(buildQuoteCredit('Fannie Lee Chaney', 'A speech near Mrs. Fannie Lee Chaney, 1965', '1965'))
            .toBe('Fannie Lee Chaney, A speech near Mrs. Fannie Lee Chaney, 1965');
    });

    it('adds the figure when the source does not name them', () => {
        expect(buildQuoteCredit('Josephine Baker', 'Address to the March on Washington, 1963', '1963'))
            .toBe('Josephine Baker, Address to the March on Washington, 1963');
    });

    it('does not mistake a longer word for the figure', () => {
        expect(buildQuoteCredit('Ella Baker', 'Ella Bakeress Notes, 1960', '1960'))
            .toBe('Ella Baker, Ella Bakeress Notes, 1960');
    });

    // Live two-author topics (fh-content, 2026-12-21): d64cc5e9, 63456868 (failed), ce19f050 (published).
    it('names each author once when the figure lists several people', () => {
        const mlk = buildQuoteCredit('Martin Luther King, Clarence Jones', 'Martin Luther King, Jr. and Clarence Jones, Draft of Second Emancipation Proclamation, An Appeal to President John F. Kennedy, submitted May 17, 1962 (Civil Rights Movement Archive)', '1962');
        expect(mlk).toBe('Martin Luther King, Jr. and Clarence Jones, Draft of Second Emancipation Proclamation, An Appeal to President John F. Kennedy, submitted May 17, 1962 (Civil Rights Movement Archive), 1962');
        expect(mlk.match(/Clarence Jones/g)).toHaveLength(1);
        const lu = buildQuoteCredit('Martin Luther King & Chief Albert John Luthuli', 'Martin Luther King and Chief Albert John Luthuli, An Appeal for Action Against Apartheid, American Committee on Africa, July 1962', '1962');
        expect(lu.match(/Luthuli/g)).toHaveLength(1);
        expect(lu.startsWith('Martin Luther King and Chief')).toBe(true);
        expect(buildQuoteCredit('Ella Baker and Marvel Cooke', 'Ella Baker and Marvel Cooke, "The Slave Market," The Crisis (November 1935), Civil Rights Movement Archive', '1935'))
            .toBe('Ella Baker and Marvel Cooke, "The Slave Market," The Crisis (November 1935), Civil Rights Movement Archive, 1935');
    });

    // Codex r2 F1: a byline that names part of the group gets only the missing names, so no name prints twice.
    it('adds only the missing names when the source byline names part of a group', () => {
        const partial = buildQuoteCredit('Ella Baker, Marvel Cooke', 'Ella Baker, Notes, 1935', '1935');
        expect(partial).toBe('Marvel Cooke, Ella Baker, Notes, 1935');
        expect(partial.match(/Ella Baker/g)).toHaveLength(1);
        expect(buildQuoteCredit('A. One, B. Two & C. Three', 'A. One and C. Three, Letter', '1950'))
            .toBe('B. Two, A. One and C. Three, Letter, 1950');
    });

    it('adds a several-person figure when the source does not open with one of them', () => {
        expect(buildQuoteCredit('Ella Baker, Marvel Cooke', 'Notes on Marvel Cooke and Ella Baker, 1935', '1935'))
            .toBe('Ella Baker, Marvel Cooke, Notes on Marvel Cooke and Ella Baker, 1935');
    });
});

describe('buildQuoteCardText', () => {
    it('prints the author once on the card', () => {
        expect(buildQuoteCardText('Martin Luther King, Clarence Jones', 'Martin Luther King, Jr. and Clarence Jones, Draft of Second Emancipation Proclamation'))
            .toEqual({ attribution: 'Martin Luther King, Jr. and Clarence Jones, Draft of Second Emancipation Proclamation' });
        expect(buildQuoteCardText('Paul Robeson', 'Paul Robeson, Bonds of Brotherhood')).toEqual({ attribution: 'Paul Robeson, Bonds of Brotherhood' });
    });
    it('keeps the figure and the source apart when the source does not name them', () => {
        expect(buildQuoteCardText('Josephine Baker', 'Address to the March on Washington'))
            .toEqual({ attribution: 'Josephine Baker', source: 'Address to the March on Washington' });
        expect(buildQuoteCardText('', 'Some Source')).toEqual({ attribution: 'Some Source' });
        expect(buildQuoteCardText('Ella Baker, Marvel Cooke', 'Ella Baker, Notes'))
            .toEqual({ attribution: 'Marvel Cooke', source: 'Ella Baker, Notes' });
    });
});

// 3ee85e12: the topic title's prefix is a movement, the source names the authors (gate rule 38a).
describe('speaker comes from the author the source names', () => {
    const MERIDIAN = 'Freedom is not Free: The Meridian Civil Rights Movement of the Mid-Sixties by George Smith, Jr. and Joe Morse (Civil Rights Movement Archive)';
    it('puts the page authors in the speaker slot, not the title prefix', () => {
        const out = buildQuoteCredit('Meridian Civil Rights Movement', MERIDIAN, '1964');
        expect(out).toBe('George Smith, Jr. and Joe Morse, Freedom is not Free: The Meridian Civil Rights Movement of the Mid-Sixties (Civil Rights Movement Archive), 1964');
        expect(out.startsWith('George Smith, Jr. and Joe Morse')).toBe(true);
        expect(out.match(/Joe Morse/g)).toHaveLength(1);
        expect(buildQuoteCardText('Meridian Civil Rights Movement', MERIDIAN)).toEqual({
            attribution: 'George Smith, Jr. and Joe Morse',
            source: 'Freedom is not Free: The Meridian Civil Rights Movement of the Mid-Sixties (Civil Rights Movement Archive)',
        });
    });
    it('strips an honorific from the author and keeps a figure that is the author', () => {
        expect(buildQuoteCredit('Selma Voters', 'The Display of a Feather by Rev. Will D. Campbell, New South, January 1962', '1962'))
            .toBe('Will D. Campbell, The Display of a Feather, New South, January 1962');
        expect(buildQuoteCredit('Augusta Strong', "Negro Women in Freedom's Battles by Augusta Strong, Freedomways, Winter 1967", '1967'))
            .toBe("Negro Women in Freedom's Battles by Augusta Strong, Freedomways, Winter 1967");
    });
    it('does not print the year twice when the source ends with it', () => {
        const out = buildQuoteCredit('Martin Luther King & Chief Albert John Luthuli', 'Martin Luther King and Chief Albert John Luthuli, An Appeal for Action Against Apartheid, July 1962', '1962');
        expect(out.match(/1962/g)).toHaveLength(1);
        expect(buildQuoteCredit('Josephine Baker', 'Address, 1963', '1963')).toBe('Josephine Baker, Address, 1963');
        expect(buildQuoteCredit('Josephine Baker', 'Address, 19630', '1963')).toBe('Josephine Baker, Address, 19630, 1963');
    });
    it('keeps Jr. with the name before it', () => {
        expect(buildQuoteCardText('Martin Luther King, Jr.', 'Martin Luther King, Address at the March, 1963'))
            .toEqual({ attribution: 'Martin Luther King, Jr.', source: 'Martin Luther King, Address at the March, 1963' });
    });
});

// qcheck r1 send-back: a byline names the speaker only when the figure is a group and the
// source does not say it quotes, records or edits someone's words. Live rows 2026-12-22
// (fh-content qjpujskwqaehxnqypxzu): the old credit is the right one.
describe('a biographer, interviewer or editor is not the speaker', () => {
    it('0ba3f5dd: keeps Medgar Evers, not the book author', () => {
        const src = 'Interview quoted in Medgar Evers: Mississippi Martyr by Michael Vinson Williams';
        expect(buildQuoteCredit('Medgar Evers', src, '1963')).toBe(`Medgar Evers, ${src}, 1963`);
        expect(buildQuoteCardText('Medgar Evers', src)).toEqual({ attribution: 'Medgar Evers', source: src });
    });
    it('76533d12: keeps Harriet Tubman, not Sarah Bradford', () => {
        const src = 'Scenes in the Life of Harriet Tubman by Sarah Bradford';
        expect(buildQuoteCredit('Harriet Tubman', src, '1869')).toBe(`Harriet Tubman, ${src}, 1869`);
        expect(buildQuoteCardText('Harriet Tubman', src)).toEqual({ attribution: 'Harriet Tubman', source: src });
    });
    it('5eec58a3: keeps Barbara Johns, not Richard Kluger', () => {
        const src = 'Interview in Simple Justice by Richard Kluger';
        expect(buildQuoteCredit('Barbara Johns', src, '1975')).toBe(`Barbara Johns, ${src}, 1975`);
        expect(buildQuoteCardText('Barbara Johns', src)).toEqual({ attribution: 'Barbara Johns', source: src });
    });
    it('cddd7140: keeps Harriet Tubman, not Catherine Clinton', () => {
        const src = 'Attributed to Tubman in oral tradition, documented in Harriet Tubman: The Road to Freedom by Catherine Clinton';
        expect(buildQuoteCredit('Harriet Tubman', src, '1860s')).toBe(`Harriet Tubman, ${src}, 1860s`);
        expect(buildQuoteCardText('Harriet Tubman', src)).toEqual({ attribution: 'Harriet Tubman', source: src });
    });
    it('"edited by" names an editor and leaves the source whole', () => {
        expect(buildQuoteCredit('Ida B. Wells', 'Crusade for Justice, edited by Alfreda Duster, 1970', '1970'))
            .toBe('Ida B. Wells, Crusade for Justice, edited by Alfreda Duster, 1970');
        expect(buildQuoteCredit('Fannie Lou Hamer', 'Interview with Fannie Lou Hamer by Neil McMillen, 1972', '1972'))
            .toBe('Fannie Lou Hamer, Interview with Fannie Lou Hamer by Neil McMillen, 1972');
    });
    it('a group figure keeps the speaker slot when the byline is an editor or organiser', () => {
        expect(buildQuoteCredit('Freedom Riders', 'Freedom Rides organized by CORE, May 1961', '1961'))
            .toBe('Freedom Riders, Freedom Rides organized by CORE, May 1961');
        expect(buildQuoteCredit('Selma Voters', 'Voices of Selma, edited by Jane Doe, 1965', '1965'))
            .toBe('Selma Voters, Voices of Selma, edited by Jane Doe, 1965');
    });
    it('an acronym figure is a group: the page author is the speaker', () => {
        expect(buildQuoteCredit('SNCC', 'Statement by John Lewis, 1963', '1963')).toBe('John Lewis, Statement, 1963');
        // A role word after the byline does not undo it: only the text before "by" is read.
        expect(buildQuoteCredit('SNCC', 'Statement by John Lewis, recorded in Selma, 1965', '1965'))
            .toBe('John Lewis, Statement, recorded in Selma, 1965');
    });
});
