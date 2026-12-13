/**
 * Credit line for a Freedom Voices quote card: "— {figure}, {source}, {year}".
 *
 * A topic's point source already names its author, either first ("Paul Robeson,
 * Bonds of Brotherhood, ...") or inside the title ("Negro Women in Freedom's
 * Battles by Augusta Strong"). Prefixing the figure again printed the author
 * twice ("Paul Robeson, Paul Robeson, ...") and the source gate failed the text.
 * Name the author once, in the source's own form.
 */
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);

export function buildQuoteCredit(figure: string, source: string, year: string): string {
    const name = figure.trim();
    const src = source.trim();
    const year_ = year.trim();
    if (!name) return [src, year_].filter(Boolean).join(', ');
    const n = escapeRe(name);
    // Source opens with the author: the source already carries the credit.
    const opensWithName = new RegExp(String.raw`^${n}(?=[\s,.;:]|$)`, 'i').test(src);
    // Source names the author after "by" (the page byline form).
    const byName = new RegExp(String.raw`\bby\s+${n}(?=[\s,.;:]|$)`, 'i').test(src);
    const head = opensWithName || byName ? src : `${name}, ${src}`;
    return [head, year_].filter(Boolean).join(', ');
}
