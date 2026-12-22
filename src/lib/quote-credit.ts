/**
 * Credit line for a Freedom Voices quote card: "— {figure}, {source}, {year}".
 *
 * A topic's point source already names its author, either first ("Paul Robeson,
 * Bonds of Brotherhood, ...") or inside the title ("Negro Women in Freedom's
 * Battles by Augusta Strong"). Prefixing the figure again printed the author
 * twice ("Paul Robeson, Paul Robeson, ...") and the source gate failed the text.
 * Name the author once, in the source's own form.
 *
 * A byline may carry an honorific ("An Address by Mrs. Fannie Lee Chaney",
 * "The Display of a Feather by Rev. Will D. Campbell") or stand as its own
 * comma part after the title ("Address to Hattiesburg Freedom Day Rally, Ella
 * Baker, January 21, 1964"). Both count as the source naming its author.
 * A name inside a document's title ("Narrative of the Life of Frederick
 * Douglass", "John Lewis' speech") is not a byline, so the figure is added.
 */
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);

// Zero or more honorifics before a byline name: "Mrs. ", "Rev. Dr. ", "Reverend ".
const HONORIFICS = String.raw`(?:(?:Mrs|Mr|Ms|Miss|Rev|Reverend|Dr|Prof)\.?\s+)*`;

const SUFFIX = String.raw`(?:,?\s+(?:Jr|Sr)\.?)?`;

/** A figure that lists several people: "A, B", "A & B", "A and B". */
function splitNames(figure: string): string[] {
    const out: string[] = [];
    for (const part of figure.split(/\s*(?:,|&|\band\b)\s*/i).map((n) => n.trim()).filter(Boolean)) {
        // "Jr." / "Sr." belongs to the name before it, not a person of its own.
        if (/^(?:jr|sr)\.?$/i.test(part) && out.length) out[out.length - 1] += `, ${part}`;
        else out.push(part);
    }
    return out;
}

const NAME = String.raw`[A-Z][\w.'\u2019-]*(?:\s+[A-Z][\w.'\u2019-]*)*`;
const PERSON = String.raw`${HONORIFICS}${NAME}(?:,\s*(?:Jr|Sr)\.?)?`;
const BYLINE = new RegExp(String.raw`\s+by\s+(${PERSON}(?:(?:,\s*${PERSON})*,?\s*(?:&|\band\b)\s*${PERSON})?)(?=\s*(?:[,(;:]|$))`);

/**
 * The authors a source names after "by" ("... Mid-Sixties by George Smith, Jr. and
 * Joe Morse (Civil Rights Movement Archive)"), the source text before that byline,
 * and the source without it. null when the source has no such byline.
 */
function bylineAuthors(src: string): { names: string; before: string; rest: string } | null {
    const m = BYLINE.exec(src);
    if (!m) return null;
    const names = m[1].trim().replace(new RegExp(`^${HONORIFICS}`), '');
    const before = src.slice(0, m.index);
    const rest = (before + src.slice(m.index + m[0].length)).replace(/\s+/g, ' ').replace(/^[\s,]+/, '').trim();
    return rest ? { names, before, rest } : null;
}

/**
 * A figure that names a group or a movement, not one person ("Meridian Civil Rights
 * Movement", "Selma Voters", "SNCC"). Only such a figure gives way to a byline. A figure
 * this does not recognise (a bare place name) keeps the old credit, figure first:
 * a person the topic is about stays the speaker even when someone else wrote the book
 * ("Harriet Tubman" with "Scenes in the Life of Harriet Tubman by Sarah Bradford").
 */
const GROUP_WORD = /\b(?:movement|voters|riders|marchers|students|workers|committee|council|association|union|conference|congress|league|party|project|campaign|coalition|organi[sz]ation|society|people|citizens|community|activists|protesters|strikers|volunteers|delegates|ministers|clergy|alliance|federation|brotherhood)\b/i;
const ACRONYMS = /^[A-Z]{2,}(?:\s*(?:,|&|\band\b)\s*[A-Z]{2,})*$/;
const figureIsGroup = (figure: string) => GROUP_WORD.test(figure) || ACRONYMS.test(figure.trim());

/**
 * The source says the work quotes, records or edits someone else's words, so the person
 * after "by" is an editor, interviewer, organiser or biographer, not the speaker
 * ("Crusade for Justice, edited by Alfreda Duster", "Interview in Simple Justice by
 * Richard Kluger", "Freedom Rides organized by CORE").
 */
const NOT_SPEAKER_BYLINE = /\b(?:edit(?:ed|or|ors)|compiled|organi[sz]ed|recorded|transcribed|translated|collected|introduc(?:ed|tion)|foreword|illustrated|photographed|narrated|interview(?:ed|s)?|quoted|cited|attributed|documented|reported|told|according)\b/i;

/** True when the source already names the figure, so the figure must not be added again. */
export function sourceNamesAuthor(figure: string, source: string): boolean {
    const name = figure.trim();
    const src = source.trim();
    if (!name) return false;
    const n = escapeRe(name);
    // Source opens with the author: the source already carries the credit.
    const opensWithName = new RegExp(String.raw`^${n}(?=[\s,.;:]|$)`, 'i').test(src);
    // Source names the author after "by" (the page byline form), honorific allowed.
    const byName = new RegExp(String.raw`\bby\s+${HONORIFICS}${n}(?=[\s,.;:]|$)`, 'i').test(src);
    // Source names the author as its own comma-separated part (byline after the title).
    const partRe = new RegExp(String.raw`^${HONORIFICS}${n}$`, 'i');
    const ownPart = src.split(',').some((part) => partRe.test(part.trim()));
    if (opensWithName || byName || ownPart) return true;
    // Several authors: the source opens with the first and names every other one in its
    // byline ("Martin Luther King, Jr. and Clarence Jones, Draft of ...").
    const byline = groupByline(name, src);
    return byline !== null && byline.missing.length === 0;
}

const opensWith = (src: string, name: string) =>
    new RegExp(String.raw`^${HONORIFICS}${escapeRe(name)}${SUFFIX}(?=[\s,.;:&]|$)`, 'i').test(src);
const namesInSource = (src: string, name: string) =>
    new RegExp(String.raw`(?:^|[\s,&])${HONORIFICS}${escapeRe(name)}${SUFFIX}(?=[\s,.;:]|$)`, 'i').test(src);

/**
 * A several-person figure whose source opens with the first person's byline: the
 * names that byline leaves out. null when the figure is one person or the source
 * does not open with the first name.
 */
function groupByline(figure: string, src: string): { missing: string[] } | null {
    const names = splitNames(figure);
    if (names.length < 2) return null;
    const [first, ...rest] = names;
    if (!opensWith(src, first)) return null;
    return { missing: rest.filter((other) => !namesInSource(src, other)) };
}

/**
 * The names to print before the source: none when the source already names every
 * author, only the missing ones when its byline names some of a group ("Ella Baker,
 * Marvel Cooke" with "Ella Baker, Notes" gives "Marvel Cooke"), else the figure.
 */
function creditNames(figure: string, source: string): string {
    const name = figure.trim();
    const src = source.trim();
    if (!name || sourceNamesAuthor(name, src)) return '';
    const byline = groupByline(name, src);
    return byline ? byline.missing.join(', ') : name;
}

/**
 * Speaker and source for the credit line. When the topic title's prefix is a group or a
 * movement, the speaker is the author the source names ("by <authors>").
 * A person figure stays the speaker, and so does any figure whose source says it quotes,
 * records or edits the words: the byline then names a biographer or an editor.
 * When the figure is one of those authors the source already carries the credit.
 */
function resolveCredit(figure: string, source: string): { names: string; source: string } {
    const src = source.trim();
    const by = bylineAuthors(src);
    if (by && figureIsGroup(figure) && !NOT_SPEAKER_BYLINE.test(by.before) && !sourceNamesAuthor(figure, src)) {
        const authors = splitNames(by.names).map((n) => n.toLowerCase());
        const figureNames = splitNames(figure.trim());
        const figureIsAuthor = figureNames.length > 0 && figureNames.every((n) => authors.includes(n.toLowerCase()));
        if (!figureIsAuthor) return { names: by.names, source: by.rest };
    }
    return { names: creditNames(figure, src), source: src };
}

/** A year the source already ends with is not printed a second time. */
const endsWithYear = (src: string, year: string) =>
    !!year && new RegExp(String.raw`(?:^|[\s,(])${escapeRe(year)}\)?$`).test(src);

export function buildQuoteCredit(figure: string, source: string, year: string): string {
    const { names, source: src } = resolveCredit(figure, source);
    const year_ = year.trim();
    const head = names ? `${names}, ${src}` : src;
    return [head, endsWithYear(head, year_) ? '' : year_].filter(Boolean).join(', ');
}

/** Quote-card text: the names the source lacks on the attribution line, else the source alone. */
export function buildQuoteCardText(figure: string, source: string): { attribution: string; source?: string } {
    const { names, source: src } = resolveCredit(figure, source);
    return names ? { attribution: names, source: src } : { attribution: src };
}
