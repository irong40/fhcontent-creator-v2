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

export function buildQuoteCredit(figure: string, source: string, year: string): string {
    const name = figure.trim();
    const src = source.trim();
    const year_ = year.trim();
    if (!name) return [src, year_].filter(Boolean).join(', ');
    const n = escapeRe(name);
    // Source opens with the author: the source already carries the credit.
    const opensWithName = new RegExp(String.raw`^${n}(?=[\s,.;:]|$)`, 'i').test(src);
    // Source names the author after "by" (the page byline form), honorific allowed.
    const byName = new RegExp(String.raw`\bby\s+${HONORIFICS}${n}(?=[\s,.;:]|$)`, 'i').test(src);
    // Source names the author as its own comma-separated part (byline after the title).
    const partRe = new RegExp(String.raw`^${HONORIFICS}${n}$`, 'i');
    const ownPart = src.split(',').some((part) => partRe.test(part.trim()));
    const head = opensWithName || byName || ownPart ? src : `${name}, ${src}`;
    return [head, year_].filter(Boolean).join(', ');
}
