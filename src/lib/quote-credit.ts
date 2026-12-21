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
    return figure.split(/\s*(?:,|&|\band\b)\s*/i).map((n) => n.trim()).filter(Boolean);
}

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

export function buildQuoteCredit(figure: string, source: string, year: string): string {
    const src = source.trim();
    const year_ = year.trim();
    const names = creditNames(figure, src);
    const head = names ? `${names}, ${src}` : src;
    return [head, year_].filter(Boolean).join(', ');
}

/** Quote-card text: the names the source lacks on the attribution line, else the source alone. */
export function buildQuoteCardText(figure: string, source: string): { attribution: string; source?: string } {
    const src = source.trim();
    const names = creditNames(figure, src);
    return names ? { attribution: names, source: src } : { attribution: src };
}
