import { pointLines, sourceDiscipline } from './sourced-topics';
import { buildSourcedQuotePieces, DVB_ATTRIBUTION } from './sourced-quote';
import type { Persona, Topic, HistoricalPoint, PieceType } from '@/types/database';

export type RemixField = 'script' | 'caption_long' | 'caption_short' | 'thumbnail_prompt' | 'carousel_slides';

/**
 * A past topic that over-performed, fed back into topic generation.
 * Sourced from performance_metrics (weekly yt-dlp collector on the music
 * machine) aggregated per topic in the daily-topic cron.
 */
/** Lookback window for get_topic_winners. Single source of truth: the RPC call
 *  and the prompt text that describes it must not drift apart. */
export const WINNERS_WINDOW_DAYS = 10;

export interface TopicWinner {
    title: string;
    views: number;
    likes: number;
}

/**
 * Build a "brand voice" block from optional persona scaffolding fields
 * (bio, voice_formula, signature_signoff, brand_voice_examples).
 * Returns "" if the persona has no extra fields configured.
 *
 * These columns were added 2026-05-02 — types haven't been regenerated yet,
 * so we read via bracket access and tolerate undefined.
 */
function buildBrandVoiceBlock(persona: Persona): string {
    const p = persona as unknown as Record<string, unknown>;
    const bio = typeof p.bio === 'string' ? p.bio : null;
    const formula = typeof p.voice_formula === 'string' ? p.voice_formula : null;
    const signoff = typeof p.signature_signoff === 'string' ? p.signature_signoff : null;
    const examples = (p.brand_voice_examples ?? null) as Record<string, unknown> | null;

    if (!bio && !formula && !signoff && !examples) return '';

    const parts: string[] = [];

    if (bio) {
        parts.push(`PERSONA BACKGROUND:\n${bio}`);
    }
    if (formula) {
        parts.push(`VOICE FORMULA:\nEvery line should be: ${formula}`);
    }
    if (examples) {
        const pillars = Array.isArray(examples.voice_pillars) ? examples.voice_pillars : null;
        const avoid = Array.isArray(examples.avoid) ? examples.avoid : null;
        const hook = typeof examples.hook === 'string' ? examples.hook : null;
        const reveal = typeof examples.reveal === 'string' ? examples.reveal : null;
        const correction = typeof examples.correction === 'string' ? examples.correction : null;
        const closing = typeof examples.closing === 'string' ? examples.closing : null;

        if (pillars && pillars.length > 0) {
            parts.push(`VOICE PILLARS:\n${pillars.map(v => `- ${v}`).join('\n')}`);
        }
        const samples: string[] = [];
        if (hook) samples.push(`Hook example: "${hook}"`);
        if (reveal) samples.push(`Reveal example: "${reveal}"`);
        if (correction) samples.push(`Correction example: "${correction}"`);
        if (closing) samples.push(`Closing example: "${closing}"`);
        if (samples.length > 0) {
            parts.push(`ON-BRAND EXAMPLES:\n${samples.join('\n')}`);
        }
        if (avoid && avoid.length > 0) {
            parts.push(`AVOID:\n${avoid.map(v => `- ${v}`).join('\n')}`);
        }
    }
    if (signoff) {
        parts.push(`SIGNATURE SIGN-OFF (use verbatim at the end of long-form scripts and end-card text):\n"${signoff}"`);
    }

    return parts.join('\n\n');
}

const STYLE_BRIEF_MAX_CHARS = 1500;

/**
 * Build the niche style-brief block from personas.style_brief (migration 024,
 * populated by src/scripts/build-reference-pack.ts). Returns "" when the
 * persona has no brief so every prompt stays byte-identical to today.
 */
function buildStyleBriefBlock(persona: Persona): string {
    // Bracket access: DB types may lag migrations (same rationale as buildBrandVoiceBlock)
    const p = persona as unknown as Record<string, unknown>;
    const raw = typeof p['style_brief'] === 'string' ? (p['style_brief'] as string).trim() : '';
    if (!raw) return '';
    // Sanitize: straight double quotes coach the model into breaking the JSON-only output contract
    const safe = raw.replace(/"/g, "'").slice(0, STYLE_BRIEF_MAX_CHARS);
    return `NICHE STYLE BRIEF (distilled from top-performing videos in this niche — follow the PATTERNS, never copy wording; if this conflicts with PROVEN WINNERS above, PROVEN WINNERS take precedence):
${safe}`;
}

/**
 * Topic prompt for quote_video personas (see migration 016). Emits the SAME
 * JSON shape as the standard topic prompt (title, hook, 4 historicalPoints)
 * so daily-topic needs no branching: point 1 IS the quote (claim = verbatim
 * quote text), points 2-4 are context facts used for caption writing.
 *
 * Loop-strategy constraint: the clip runs <5s but the quote must take 10s+
 * to read, so the quote is required to be 35-60 words.
 */
function buildQuoteTopicPrompt(
    persona: Persona,
    recentTopics: string[],
    count: number,
): { system: string; user: string } {
    const voiceBlock = buildBrandVoiceBlock(persona);
    const styleBlock = buildStyleBriefBlock(persona);

    const system = `You are curating historical quotes for ${persona.name}, ${persona.brand}.
Your voice: ${persona.voice_style}
${persona.content_guidelines ? `Guidelines: ${persona.content_guidelines}` : ''}
${voiceBlock ? `\n${voiceBlock}\n` : ''}${styleBlock ? `\n${styleBlock}\n` : ''}
You MUST respond with valid JSON only. No markdown, no code fences, no explanation.`;

    const user = `EXPERTISE AREAS:
${persona.expertise_areas.join('\n')}

TOPICS TO AVOID (already published):
${recentTopics.length > 0 ? recentTopics.join('\n') : 'None yet'}

Generate exactly ${count} unique quote topic(s). Each topic is ONE real, verbatim, documented quote from ONE historical figure within the expertise areas.

QUOTE REQUIREMENTS (all mandatory):
- The quote must be REAL and verifiable — an actual documented statement from a speech, letter, autobiography, interview, or published writing. NEVER invent, paraphrase, or "improve" a quote. Misattributed viral quotes are an instant credibility kill for this brand — when in doubt about authenticity, pick a different quote.
- The quote must be 35-60 words long. This is a hard requirement: shorter quotes are rejected by validation. If a figure's famous quote is shorter, choose a longer documented passage instead.
- Vary the figures across the batch — no figure twice in one batch.

For each topic, provide:
1. title: "{Figure Name}: {2-4 word essence}" (e.g., "Frederick Douglass: Power Concedes Nothing")
2. hook: One sentence of historical context for the quote (when/where/why it was said) — used in the caption.
3. historicalPoints: Exactly 4 entries:
   - Point 1: claim = the VERBATIM quote text (35-60 words, no surrounding quote marks), source = the specific speech/letter/book it comes from, year = year it was said/written
   - Points 2-4: claim = a verifiable supporting fact about the figure or the moment of the quote, with source and year
4. thumbnailPrompt: leave as an empty string (quote cards are template-rendered, no AI imagery)

OUTPUT FORMAT (JSON only):
{
  "topics": [
    {
      "title": "...",
      "hook": "...",
      "historicalPoints": [
        {"point": 1, "claim": "...", "source": "...", "year": "..."},
        {"point": 2, "claim": "...", "source": "...", "year": "..."},
        {"point": 3, "claim": "...", "source": "...", "year": "..."},
        {"point": 4, "claim": "...", "source": "...", "year": "..."}
      ],
      "thumbnailPrompt": ""
    }
  ]
}`;

    return { system, user };
}

export function buildTopicPrompt(
    persona: Persona,
    recentTopics: string[],
    count: number,
    topWinners: TopicWinner[] = [],
    /** Lookback window the winners were selected over. Passed in rather than
     *  restated here: the prompt claimed "last 30 days" while the caller queried
     *  10, so Claude was told something false about its own evidence. */
    winnersWindowDays: number = WINNERS_WINDOW_DAYS,
): { system: string; user: string } {
    if (persona.content_format === 'quote_video') {
        return buildQuoteTopicPrompt(persona, recentTopics, count);
    }

    const voiceBlock = buildBrandVoiceBlock(persona);
    const styleBlock = buildStyleBriefBlock(persona);

    // Engagement feedback: when the weekly collector has produced winners,
    // dedicate 2 of the week's topics to remixing them and steer the rest
    // toward the structural DNA the winners share. Empty winners -> no block,
    // prompt is byte-identical to the pre-feedback version.
    const remixCount = count >= 4 ? 2 : count >= 2 ? 1 : 0;
    const winnersBlock = topWinners.length >= 3 && remixCount > 0
        ? `
PROVEN WINNERS (our highest-engagement published topics, last ${winnersWindowDays} days):
${topWinners.map(w => `- "${w.title}" — ${w.views.toLocaleString()} views, ${w.likes.toLocaleString()} likes`).join('\n')}

Of the ${count} topics, exactly ${remixCount} must be WINNER REMIXES: pick a proven winner above and tell a DIFFERENT chapter of the same story — the aftermath, one named individual's perspective, the opposition's attempt to stop it, or what the textbooks left out. A remix must stand alone as a new story for someone who never saw the original, and its title must NOT reuse the original title's wording (lead with the new angle, not the original's name).
The remaining ${count - remixCount} topics must be fresh stories, but favor the structural DNA the winners share: a named Virginia county or town, Black economic power or institution-building, a specific suppression attempt that was overcome, and hard numbers (dollars, acres, dates, headcounts).
`
        : '';

    const system = `You are generating content topics for ${persona.name}, ${persona.brand}.
Your voice: ${persona.voice_style}
${persona.content_guidelines ? `Guidelines: ${persona.content_guidelines}` : ''}
${voiceBlock ? `\n${voiceBlock}\n` : ''}${styleBlock ? `\n${styleBlock}\n` : ''}
You MUST respond with valid JSON only. No markdown, no code fences, no explanation.`;

    const user = `EXPERTISE AREAS:
${persona.expertise_areas.join('\n')}

TOPICS TO AVOID (already published):
${recentTopics.length > 0 ? recentTopics.join('\n') : 'None yet'}
${winnersBlock}
Generate exactly ${count} unique topic(s) within the expertise areas listed above for the ${persona.brand} brand.

For each topic, provide:
1. title: Compelling, specific title (include year if applicable)
2. hook: Opening line that grabs attention (question or surprising fact)
3. historicalPoints: Exactly 4 verifiable facts or key points
   - Each must have: point (1-4), claim, source, year
4. thumbnailPrompt: A vivid prompt for AI image generation

OUTPUT FORMAT (JSON only):
{
  "topics": [
    {
      "title": "...",
      "hook": "...",
      "historicalPoints": [
        {"point": 1, "claim": "...", "source": "...", "year": "..."},
        {"point": 2, "claim": "...", "source": "...", "year": "..."},
        {"point": 3, "claim": "...", "source": "...", "year": "..."},
        {"point": 4, "claim": "...", "source": "...", "year": "..."}
      ],
      "thumbnailPrompt": "..."
    }
  ]
}

REQUIREMENTS:
- Each topic must be historically accurate and verifiable
- Include specific names, dates, and places
- Vary across the expertise areas listed above
- Avoid topics similar to the "TOPICS TO AVOID" list${winnersBlock ? ' (exception: WINNER REMIXES may revisit a proven winner\'s subject, but only from the new angle and with a fresh title as instructed above)' : ''}`;

    return { system, user };
}

/**
 * Content prompt for quote_video personas: ONE piece (the looping quote card
 * video) instead of the standard 6-piece set. The quote card itself is
 * template-rendered from the topic's point 1 — this call only writes captions.
 */
function buildQuoteContentPrompt(
    persona: Persona,
    topic: Topic,
): { system: string; user: string } {
    // No style-brief injection here (deliberate): the live cron discards this system prompt (captionsSystem substitution) and quote scripts are verbatim quotes assembled in code — a style brief must never touch them.
    const points = topic.historical_points as HistoricalPoint[];
    const quote = points[0];
    const contextFacts = points.slice(1);

    const system = `You are a content writer creating captions for ${persona.brand}.
Voice style: ${persona.voice_style}
${persona.content_guidelines ? `Guidelines: ${persona.content_guidelines}` : ''}

IMPORTANT RULES:
- NEVER mention the creator's name ("${persona.name}") anywhere in captions.
- NEVER alter the quote. It is reproduced verbatim in the video; your captions surround it.
- When quoting words inside any JSON string value, use typographic curly quotes (“ ”) — NEVER straight double quotes, which break the JSON.

You MUST respond with valid JSON only. No markdown, no code fences, no explanation.`;

    const user = `TOPIC: ${topic.title}
CONTEXT: ${topic.hook}

THE QUOTE (appears on screen in the video):
"${quote.claim}"
— ${quote.source}, ${quote.year}

SUPPORTING FACTS (for caption depth):
${contextFacts.map(p => `- ${p.claim} (${p.source}, ${p.year})${p.quote && p.quote.trim() ? `\n  SOURCE PASSAGE: "${p.quote}"` : ''}`).join('\n')}
${sourceDiscipline(points)}
Generate content for 1 piece — a short looping quote video:

- CAPTION SOURCE RULE: every sentence in captionLong and captionShort, apart from the follow CTA and hashtags, must restate something the TOPIC, CONTEXT, THE QUOTE or a SUPPORTING FACT above states. Add no chapter, book section, speech title, date, place or other detail that is not written above, even if you remember it. Say less rather than add a line the sources do not state.

FOR THE PIECE, PROVIDE:
- script: The exact on-screen text — the verbatim quote, then a line break, then the attribution line (figure name, source, year). Do not add anything else.
- captionLong: 2200 character max caption. Open with the historical context, weave in 1-2 supporting facts, close with a follow CTA for the ${persona.brand} brand. End with EXACTLY 3 high-relevance hashtags — no more, no fewer (Instagram rejects posts with more than 5 hashtags, so 3 is the hard ceiling).
- captionShort: 280 character max caption for Twitter/X. End with EXACTLY 2 hashtags.

OUTPUT FORMAT (JSON only):
{
  "pieces": [
    {"pieceType": "quote_video", "script": "...", "captionLong": "...", "captionShort": "..."}
  ]
}`;

    return { system, user };
}

/**
 * Content prompt for sourced_quote personas (History Unveiled VA): one piece per point,
 * modeled on quote_video. The scripts are the points' source passages plus the Dictionary
 * of Virginia Biography, assembled in code (lib/sourced-quote.ts); the model writes only
 * captions, and the captions may say nothing the passages do not say.
 */
function buildSourcedQuoteContentPrompt(
    persona: Persona,
    topic: Topic,
): { system: string; user: string } {
    const points = topic.historical_points as HistoricalPoint[];
    const pieces = buildSourcedQuotePieces(points);

    const system = `You are a content writer creating captions for ${persona.brand}.

IMPORTANT RULES:
- NEVER mention the creator's name ("${persona.name}") anywhere in captions.
- Each piece states ONE sourced point in the source's own words. NEVER alter the passage.
- Add nothing else: no legacy or impact lines, no "first" or rank the passage does not give, no dropped hedge (keep "possibly", "about", "temporary"), no changed verb, no date, number or place the passage does not have, and never say what the ${DVB_ATTRIBUTION} "highlights" or thinks.
- When quoting words inside any JSON string value, use typographic curly quotes (“ ”), never straight double quotes.

You MUST respond with valid JSON only. No markdown, no code fences, no explanation.`;

    const user = `TOPIC: ${topic.title}

${pieces.map(p => `PIECE ${p.point} (appears on screen exactly as written):\n${p.script}`).join('\n\n')}
${sourceDiscipline(points)}
For EACH piece above, provide:
- point: the piece number
- captionLong: the passage word for word, then "Source: ${DVB_ATTRIBUTION}", then a follow line for ${persona.brand}, then EXACTLY 3 hashtags. Nothing else.
- captionShort: 280 character max. The passage (cut only at a sentence end), then "${DVB_ATTRIBUTION}", then EXACTLY 2 hashtags.

OUTPUT FORMAT (JSON only):
{
  "pieces": [
    {"point": 1, "captionLong": "...", "captionShort": "..."}
  ]
}`;

    return { system, user };
}

export function buildContentPrompt(
    persona: Persona,
    topic: Topic,
): { system: string; user: string } {
    if (persona.content_format === 'quote_video') {
        return buildQuoteContentPrompt(persona, topic);
    }
    if (persona.content_format === 'sourced_quote') {
        return buildSourcedQuoteContentPrompt(persona, topic);
    }

    const points = topic.historical_points as HistoricalPoint[];
    const styleBlock = buildStyleBriefBlock(persona);

    const system = `You are a content writer creating scripts for ${persona.brand}.
Voice style: ${persona.voice_style}
${persona.content_guidelines ? `Guidelines: ${persona.content_guidelines}` : ''}${styleBlock ? `\n${styleBlock}\n` : ''}

IMPORTANT RULES:
- NEVER mention the creator's name ("${persona.name}") anywhere in scripts or captions. Write in first person without self-identifying by name.
- NEVER use a corrective/contrarian pattern like "No, it wasn't X — it was actually Y" or "You might think X, but that's wrong." Instead, lead with the truth directly as a compelling statement or surprising fact.

You MUST respond with valid JSON only. No markdown, no code fences, no explanation.`;

    const user = `TOPIC: ${topic.title}
HOOK: ${topic.hook}

HISTORICAL POINTS:
${pointLines(points)}
${sourceDiscipline(points)}
Generate content for 6 pieces:

## 1. LONG VIDEO (2-4 minutes)
- Cover all 4 historical points
- Start with the hook
- Conversational but authoritative tone
- 500-800 words
- End with call to action (follow for more)${persona.newsletter_cta ? `\n- IMPORTANT: For the long video captionLong, append this newsletter CTA before the hashtags: "${persona.newsletter_cta}"` : ''}

## 2-5. SHORT VIDEOS (30 seconds each)
- Short 1: Deep dive on Point 1
- Short 2: Deep dive on Point 2
- Short 3: Deep dive on Point 3
- Short 4: Deep dive on Point 4
- 60-100 words each
- Each starts with attention-grabbing opening
- Each ends with a follow CTA relevant to the ${persona.brand} brand

## 6. CAROUSEL (8-10 slides)
- Slide 1: Hook/Title
- Slides 2-5: One point per slide (visual-friendly text)
- Slides 6-7: Additional context or quotes
- Slide 8: Call to action
- Include imagePrompt for each slide

FOR EACH PIECE, PROVIDE:
- title: The headline this piece publishes under, max 90 characters. Each of the 6 pieces MUST get a DIFFERENT title — they publish to the same channel on the same day, and identical titles read as duplicate spam and give a viewer no reason to open more than one. Write each short's title from ITS OWN point (the specific number, name, place or reversal in that piece), not from the topic. Do NOT number them ("Part 2"), do NOT reuse the topic title's opening words. For the LONG piece, and only the long piece, use the topic title as given — that piece is the whole story and viewers search for it by name.
- script: The spoken/displayed text (NEVER include the creator's name)
- captionLong: 2200 character caption. End with EXACTLY 3 hashtags — no more, no fewer. Choose 3 high-relevance tags for the ${persona.brand} brand. Do NOT add a long hashtag list under any circumstance — Instagram rejects posts with more than 5 hashtags, so 3 is the hard ceiling.
- captionShort: 280 character caption for Twitter/X. End with EXACTLY 2 hashtags — no more.
- thumbnailPrompt: Prompt for AI thumbnail generation${persona.image_subject_constraint ? `\n\nIMAGE-PROMPT SUBJECT RULE — applies to BOTH thumbnailPrompt and every carousel imagePrompt:\n${persona.image_subject_constraint}\n\nIMAGE-PROMPT FRAMING DISCIPLINE (mandatory — DALL-E renders incidental figures otherwise):\n- DEFAULT to NO PEOPLE. Prefer documents, deeds, ledgers, letters, period objects, architecture, landscapes, archival photographs of buildings, period typography, maps WITHOUT figures.\n- BAN these compositions outright (they consistently fail the audit): crowds, group scenes, wide community shots, silhouettes (skin-tone unverifiable), historical maps that contain human figures, large gatherings, parade or protest scenes, "families on farmland" wide shots, courtroom interiors with onlookers.\n- WHEN a person is essential to the slide, write a TIGHT CLOSE-UP of ONE individual: hands writing, single portrait, profile of one face. Explicitly say "single subject", "close-up", "no other people in frame, no background figures, no crowd". Explicitly state "dark brown skin, clearly visible, unambiguous" — never "Black silhouette" and never trust DALL-E to infer ethnicity from clothing or era.\n- Begin every image prompt with the phrase "Single subject, no background figures, no crowd." when people are depicted, or "No people in frame." when not.` : ''}

For each piece, also include a "musicTrack" field with a mood string for background music (e.g., "inspirational", "upbeat", "dramatic", "reflective", "triumphant"). Pick a mood that matches the piece's tone and content.

OUTPUT FORMAT (JSON only):
{
  "pieces": [
    {"pieceType": "long", "title": "${topic.title.replace(/"/g, "'")}", "script": "...", "captionLong": "...", "captionShort": "...", "thumbnailPrompt": "...", "musicTrack": "dramatic"},
    {"pieceType": "short_1", "title": "...", "script": "...", "captionLong": "...", "captionShort": "...", "thumbnailPrompt": "...", "musicTrack": "upbeat"},
    {"pieceType": "short_2", "title": "...", "script": "...", "captionLong": "...", "captionShort": "...", "thumbnailPrompt": "...", "musicTrack": "reflective"},
    {"pieceType": "short_3", "title": "...", "script": "...", "captionLong": "...", "captionShort": "...", "thumbnailPrompt": "...", "musicTrack": "triumphant"},
    {"pieceType": "short_4", "title": "...", "script": "...", "captionLong": "...", "captionShort": "...", "thumbnailPrompt": "...", "musicTrack": "inspirational"},
    {"pieceType": "carousel", "title": "...", "script": "...", "captionLong": "...", "captionShort": "...", "carouselSlides": [{"slide": 1, "text": "...", "imagePrompt": "..."}, ...], "musicTrack": "inspirational"}
  ]
}`;

    return { system, user };
}

export function buildCarouselSlidesPrompt(
    topic: Topic,
    researchContent: HistoricalPoint[],
    brandTone: string,
    imageSubjectConstraint?: string | null,
): { system: string; user: string } {
    const system = `You are a visual content strategist creating carousel slides for social media.
Voice/tone: ${brandTone}

IMPORTANT RULES:
- Each slide must be visually focused — short, punchy text that works on a 1080x1080 image.
- Cite primary sources where applicable (inline, e.g. "— Library of Congress, 1922").
- NEVER use a corrective/contrarian pattern. Lead with the truth directly.
- You MUST respond with valid JSON only. No markdown, no code fences, no explanation.${imageSubjectConstraint ? `\n\nIMAGE-PROMPT SUBJECT RULE — every image_prompt you write MUST follow this constraint:\n${imageSubjectConstraint}` : ''}`;

    const user = `TOPIC: ${topic.title}
HOOK: ${topic.hook}

HISTORICAL POINTS:
${pointLines(researchContent)}
${sourceDiscipline(researchContent)}
Generate 8-10 carousel slides following this structure:
- Slide 1: Hook/Title slide — attention-grabbing headline
- Slides 2-5: One historical point per slide with visual-friendly text
- Slides 6-7: Additional context, quotes, or deeper analysis
- Slide 8-10: Call to action / follow for more / source credits

For each slide provide:
- slide_number: sequential number starting at 1
- title: bold headline for the slide (3-8 words)
- subtitle: optional secondary line
- body: the main text content (1-3 sentences, concise)
- image_prompt: a vivid, detailed prompt for AI image generation that matches the slide content. Style: historical, photorealistic, cinematic lighting, no text overlay.${imageSubjectConstraint ? ` The IMAGE-PROMPT SUBJECT RULE above is mandatory and must be reflected in every image_prompt — bake the constraint INTO the prompt text itself so the downstream image model honors it.\n\nFRAMING DISCIPLINE (DALL-E renders incidental figures and fails audit otherwise):\n- DEFAULT to NO PEOPLE — prefer documents, ledgers, deeds, period objects, architecture, landscapes, archival building photos.\n- BAN crowds, group scenes, wide community shots, silhouettes, maps containing figures, "families on farmland" wide shots, courtroom interiors with onlookers.\n- When a person is essential: TIGHT CLOSE-UP of a SINGLE individual (one face or one pair of hands). Explicitly write "single subject", "no background figures, no crowd", "dark brown skin, clearly visible, unambiguous".\n- Begin every image_prompt with "Single subject, no background figures, no crowd." (people) or "No people in frame." (objects/landscape).` : ''}

OUTPUT FORMAT (JSON only):
{
  "slides": [
    {"slide_number": 1, "title": "...", "subtitle": "...", "body": "...", "image_prompt": "..."},
    ...
  ]
}`;

    return { system, user };
}

export function buildPodcastScriptPrompt(
    topic: Topic,
    longFormScript: string,
    brandName: string,
    ctaTemplate: string,
): { system: string; user: string } {
    const points = topic.historical_points as HistoricalPoint[];

    const system = `You are an expert podcast scriptwriter for ${brandName}. You transform short video scripts into engaging, long-form podcast narratives that sound natural when read aloud via text-to-speech.

IMPORTANT RULES:
- Write for SPOKEN delivery — use conversational language, natural pauses (marked with "..."), and rhetorical questions
- NEVER include stage directions, speaker labels, or non-spoken text
- NEVER mention the host's name — write in first person
- Target 20-35 minutes of spoken content (approximately 3000-5000 words at 150 wpm)
- Mark exactly ONE mid-roll call-to-action insertion point as [MID_ROLL_CTA] between segments 2 and 3

You MUST respond with valid JSON only. No markdown, no code fences, no explanation.`;

    const user = `TOPIC: ${topic.title}
HOOK: ${topic.hook}

HISTORICAL POINTS:
${pointLines(points)}
${sourceDiscipline(points)}
ORIGINAL SHORT SCRIPT (2-4 min):
${longFormScript}

CTA TEMPLATE (for outro):
${ctaTemplate}

Expand this into a full podcast episode with the following structure:

1. INTRO (2-3 min): Welcome, tease what's coming, hook the listener with a surprising fact or question
2. SEGMENT 1 — Setting the Scene (5-8 min): Historical context, time period, geography, social conditions
3. SEGMENT 2 — The Story Unfolds (5-8 min): Key events, people involved, turning points
[MID_ROLL_CTA] goes here
4. SEGMENT 3 — Impact & Legacy (5-8 min): Consequences, how it changed things, connections to later events
5. OUTRO (2-3 min): Recap key takeaways, reflect on relevance today, CTA using the template above

REQUIREMENTS:
- Every historical claim must come from the provided points — do NOT fabricate facts
- Expand with vivid storytelling: describe settings, imagine what people might have felt, draw connections
- Use transitions between segments ("Now let's talk about...", "But here's where it gets interesting...")
- Include 2-3 rhetorical questions per segment to keep listeners engaged
- The [MID_ROLL_CTA] marker must appear exactly once, on its own line

OUTPUT FORMAT (JSON only):
{
  "title": "Episode title",
  "script": "Full podcast script text with [MID_ROLL_CTA] marker",
  "description": "2-3 sentence episode description for RSS feed"
}`;

    return { system, user };
}

export function buildNewsletterDraftPrompt(
    persona: Persona,
    topic: Topic,
    longFormScript: string,
): { system: string; user: string } {
    const points = topic.historical_points as HistoricalPoint[];

    const system = `You are a newsletter writer for ${persona.brand}.
Voice style: ${persona.voice_style}
${persona.content_guidelines ? `Guidelines: ${persona.content_guidelines}` : ''}

You write compelling Substack newsletters that expand on video content with deeper analysis, additional context, and reader-friendly formatting.

IMPORTANT RULES:
- NEVER mention the creator's name ("${persona.name}"). Write in first person.
- Format for Substack: use markdown headings (##), bold, italics, blockquotes for source citations.
- Include a compelling subject line that drives opens.
- You MUST respond with valid JSON only. No markdown, no code fences, no explanation.`;

    const user = `TOPIC: ${topic.title}
HOOK: ${topic.hook}

HISTORICAL POINTS:
${pointLines(points)}
${sourceDiscipline(points)}
ORIGINAL VIDEO SCRIPT:
${longFormScript}

${persona.newsletter_cta ? `NEWSLETTER CTA: ${persona.newsletter_cta}` : ''}

Transform this into a Substack newsletter post. Structure:

1. SUBJECT LINE: Compelling email subject (50-70 chars) that creates curiosity
2. PREVIEW TEXT: First line shown in email preview (100-140 chars)
3. BODY:
   - Opening hook (different angle from the video)
   - Deep dive into the historical points with additional context
   - Pull quotes from primary sources using blockquotes
   - "Why This Matters Today" section connecting history to present
   - Closing paragraph with CTA to watch the video and share
4. If a newsletter CTA was provided above, incorporate it naturally at the end

OUTPUT FORMAT (JSON only):
{
  "subject": "...",
  "previewText": "...",
  "body": "Full newsletter in markdown format...",
  "estimatedReadTime": 5
}`;

    return { system, user };
}

const REMIX_MAX_TOKENS: Record<RemixField, number> = {
    script: 2048,
    caption_long: 1024,
    caption_short: 1024,
    thumbnail_prompt: 512,
    carousel_slides: 2048,
};

const REMIX_FIELD_LABELS: Record<RemixField, string> = {
    script: 'script (spoken text)',
    caption_long: 'long caption (up to 2200 characters, ending with EXACTLY 3 hashtags — Instagram rejects posts with more than 5)',
    caption_short: 'short caption (up to 280 characters for Twitter/X, ending with EXACTLY 2 hashtags)',
    thumbnail_prompt: 'thumbnail image generation prompt',
    carousel_slides: 'carousel slides (array of slide objects with slide number, text, and imagePrompt)',
};

const REMIX_OUTPUT_FORMAT: Record<RemixField, string> = {
    script: '{ "script": "..." }',
    caption_long: '{ "captionLong": "..." }',
    caption_short: '{ "captionShort": "..." }',
    thumbnail_prompt: '{ "thumbnailPrompt": "..." }',
    carousel_slides: '{ "carouselSlides": [{"slide": 1, "text": "...", "imagePrompt": "..."}, ...] }',
};

export function buildRemixPrompt(
    persona: Persona,
    topic: Topic,
    pieceType: PieceType,
    field: RemixField,
    currentValue: string,
): { system: string; user: string; maxTokens: number } {
    const points = topic.historical_points as HistoricalPoint[];
    const voiceBlock = buildBrandVoiceBlock(persona);
    const styleBlock = buildStyleBriefBlock(persona);

    const system = `You are a content writer creating scripts for ${persona.brand}.
Voice style: ${persona.voice_style}
${persona.content_guidelines ? `Guidelines: ${persona.content_guidelines}` : ''}
${voiceBlock ? `\n${voiceBlock}\n` : ''}${styleBlock ? `\n${styleBlock}\n` : ''}
IMPORTANT RULES:
- NEVER mention the creator's name ("${persona.name}") anywhere in scripts or captions. Write in first person without self-identifying by name.
- NEVER use a corrective/contrarian pattern like "No, it wasn't X — it was actually Y" or "You might think X, but that's wrong." Instead, lead with the truth directly as a compelling statement or surprising fact.

You MUST respond with valid JSON only. No markdown, no code fences, no explanation.`;

    const user = `TOPIC: ${topic.title}
HOOK: ${topic.hook}
PIECE TYPE: ${pieceType}

HISTORICAL POINTS:
${pointLines(points)}
${sourceDiscipline(points)}
CURRENT ${REMIX_FIELD_LABELS[field].toUpperCase()}:
${currentValue}

Generate a FRESH, meaningfully DIFFERENT version of the ${REMIX_FIELD_LABELS[field]} only. Keep the same tone and quality but vary the approach, wording, or structure.

OUTPUT FORMAT (JSON only):
${REMIX_OUTPUT_FORMAT[field]}`;

    return { system, user, maxTokens: REMIX_MAX_TOKENS[field] };
}
