import { z } from 'zod';

// --- Request schemas ---

export const topicGenerateSchema = z.object({
    personaId: z.string().uuid(),
    count: z.number().min(1).max(10).default(1),
});

export const contentGenerateSchema = z.object({
    topicId: z.string().uuid(),
});

export const contentUpdateSchema = z.object({
    script: z.string().optional(),
    caption_long: z.string().max(2200).optional(),
    caption_short: z.string().max(280).optional(),
    thumbnail_prompt: z.string().optional(),
    carousel_slides: z.array(z.object({
        slide: z.number(),
        text: z.string(),
        imagePrompt: z.string(),
    })).optional(),
});

// --- Claude response schemas ---

const historicalPointSchema = z.object({
    point: z.number(),
    claim: z.string(),
    source: z.string(),
    year: z.string(),
});

const generatedTopicSchema = z.object({
    title: z.string(),
    hook: z.string(),
    historicalPoints: z.array(historicalPointSchema).length(4),
    thumbnailPrompt: z.string().optional(),
});

export const topicResponseSchema = z.object({
    topics: z.array(generatedTopicSchema).min(1),
});

const generatedPieceSchema = z.object({
    pieceType: z.enum(['long', 'short_1', 'short_2', 'short_3', 'short_4', 'carousel']),
    /** Per-piece headline. Optional so a model response that omits it still
     *  validates rather than failing a whole topic's generation — daily-publish
     *  falls back to caption_short and then the topic title (helpers.pieceTitle).
     *  Capped at 100 to match YouTube's title limit. */
    title: z.string().max(100).optional(),
    script: z.string(),
    captionLong: z.string(),
    captionShort: z.string(),
    thumbnailPrompt: z.string().optional(),
    carouselSlides: z.array(z.object({
        slide: z.number(),
        text: z.string(),
        imagePrompt: z.string(),
    })).optional(),
    musicTrack: z.string().optional(),
});

export const contentResponseSchema = z.object({
    pieces: z.array(generatedPieceSchema).length(6),
});

// --- quote_video persona response (single looping quote-card piece) ---

/** Words in a string, whitespace-delimited. Exported for loop-length validation. */
export function countWords(text: string): number {
    return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Loop strategy: the clip runs <5s but must take 10s+ to read, so the
 * on-screen script (quote + attribution) must be at least 30 words.
 * Average silent reading speed ≈ 3-4 words/sec → 30 words ≈ 10s minimum.
 */
export const QUOTE_MIN_WORDS = 30;

const generatedQuotePieceSchema = z.object({
    pieceType: z.literal('quote_video'),
    script: z.string().refine(
        s => countWords(s) >= QUOTE_MIN_WORDS,
        { message: `quote_video script must be at least ${QUOTE_MIN_WORDS} words so the quote outlasts the loop` },
    ),
    captionLong: z.string(),
    captionShort: z.string(),
});

export const quoteContentResponseSchema = z.object({
    pieces: z.array(generatedQuotePieceSchema).length(1),
});

const generatedSourcedQuotePieceSchema = z.object({
    pieceType: z.literal('sourced_quote'),
    point: z.number(),
    script: z.string().min(1),
    captionLong: z.string(),
    captionShort: z.string(),
});

/** sourced_quote: one piece per point; the script is assembled in code, the model writes captions. */
export const sourcedQuoteContentResponseSchema = z.object({
    pieces: z.array(generatedSourcedQuotePieceSchema).min(1),
});

export const regeneratePieceResponseSchema = generatedPieceSchema;
export type RegeneratePieceResponse = z.infer<typeof regeneratePieceResponseSchema>;

// --- Carousel slide schemas (for carousel generation pipeline) ---

export const carouselSlideSchema = z.object({
    slide_number: z.number(),
    title: z.string(),
    subtitle: z.string().optional(),
    body: z.string(),
    image_prompt: z.string(),
});

export const carouselSlidesResponseSchema = z.object({
    slides: z.array(carouselSlideSchema).min(8).max(10),
});

export type CarouselSlideGenerated = z.infer<typeof carouselSlideSchema>;
export type CarouselSlidesResponse = z.infer<typeof carouselSlidesResponseSchema>;

// --- Media request schemas ---

export const voiceGenerateSchema = z.object({
    contentPieceId: z.string().uuid(),
    voiceId: z.string().min(1),
});

export const videoGenerateSchema = z.object({
    contentPieceId: z.string().uuid(),
    avatarId: z.string().min(1).optional(),
    audioUrl: z.string().url().optional(),
    blotatoTemplateId: z.string().min(1).optional(),
});

export const thumbnailGenerateSchema = z.object({
    contentPieceId: z.string().uuid(),
});

export const carouselGenerateSchema = z.object({
    contentPieceId: z.string().uuid(),
    templateId: z.string().min(1).optional(),
    brandKitId: z.string().optional(),
});

export const musicGenerateSchema = z.object({
    contentPieceId: z.string().uuid(),
    mood: z.string().optional(),
});

// --- Podcast schemas ---

export const podcastGenerateSchema = z.object({
    topicId: z.string().uuid(),
    brandId: z.string().uuid(),
});

export const podcastScriptResponseSchema = z.object({
    title: z.string(),
    script: z.string(),
    description: z.string(),
});

// --- Approval / scheduling schemas ---

export const approveTopicSchema = z.object({
    publishDate: z.string().optional(),
    publishTime: z.string().optional(),
});

export const scheduleTopicSchema = z.object({
    publishDate: z.string().min(1),
    publishTime: z.string().default('09:00'),
});

export const regenerateSchema = z.object({});

export const remixRequestSchema = z.object({
    field: z.enum(['script', 'caption_long', 'caption_short', 'thumbnail_prompt', 'carousel_slides']),
});

// Per-field remix response schemas
export const remixScriptResponseSchema = z.object({ script: z.string() });
export const remixCaptionLongResponseSchema = z.object({ captionLong: z.string() });
export const remixCaptionShortResponseSchema = z.object({ captionShort: z.string() });
export const remixThumbnailPromptResponseSchema = z.object({ thumbnailPrompt: z.string() });
export const remixCarouselSlidesResponseSchema = z.object({
    carouselSlides: z.array(z.object({ slide: z.number(), text: z.string(), imagePrompt: z.string() })),
});

export const publishTopicSchema = z.object({
    force: z.boolean().default(false),
});

// --- Lecture schemas ---

export const lectureGenerateSchema = z.object({
    chapterId: z.string().uuid(),
});

const lectureSceneSchema = z.object({
    scene_number: z.number(),
    scene_type: z.enum([
        'avatar_intro', 'avatar_explain', 'avatar_wrapup',
        'faceless_terminal', 'faceless_diagram', 'faceless_concepts',
    ]),
    narration: z.string(),
    visual_description: z.string(),
    text_overlay: z.string().optional(),
    duration_estimate_seconds: z.number(),
});

export const lectureScriptResponseSchema = z.object({
    title: z.string(),
    summary: z.string(),
    scenes: z.array(lectureSceneSchema).min(6).max(16),
    total_duration_estimate_seconds: z.number(),
});

export type LectureGenerateRequest = z.infer<typeof lectureGenerateSchema>;
export type LectureScriptResponse = z.infer<typeof lectureScriptResponseSchema>;

// --- Voice preview schema ---

export const voicePreviewSchema = z.object({
    text: z.string().min(1).max(2000),
    voiceId: z.string().min(1),
});

// --- Reference pack schemas (competitor style-brief distillation) ---

/**
 * Distilled niche style brief produced by src/scripts/build-reference-pack.ts
 * and stored in personas.style_brief. Hard-capped at 1500 chars (the prompt
 * injection caps again as defense in depth).
 */
export const referencePackBriefSchema = z.object({
    brief: z.string().min(1).max(1500),
});

export type ReferencePackBrief = z.infer<typeof referencePackBriefSchema>;

// --- Quick post schema ---

export const quickPostSchema = z.object({
    personaId: z.string().uuid(),
    text: z.string().min(1).max(5000),
    platforms: z.array(z.string().min(1)).min(1),
    expandWithAI: z.boolean().default(true),
    imagePrompt: z.string().max(1000).optional(),
});

// --- Inferred types ---

export type TopicGenerateRequest = z.infer<typeof topicGenerateSchema>;
export type ContentGenerateRequest = z.infer<typeof contentGenerateSchema>;
export type ContentUpdateRequest = z.infer<typeof contentUpdateSchema>;
export type GeneratedTopic = z.infer<typeof generatedTopicSchema>;
export type GeneratedPiece = z.infer<typeof generatedPieceSchema>;
export type VoiceGenerateRequest = z.infer<typeof voiceGenerateSchema>;
export type VideoGenerateRequest = z.infer<typeof videoGenerateSchema>;
export type ThumbnailGenerateRequest = z.infer<typeof thumbnailGenerateSchema>;
export type CarouselGenerateRequest = z.infer<typeof carouselGenerateSchema>;
export type MusicGenerateRequest = z.infer<typeof musicGenerateSchema>;
export type ApproveTopicRequest = z.infer<typeof approveTopicSchema>;
export type ScheduleTopicRequest = z.infer<typeof scheduleTopicSchema>;
export type PublishTopicRequest = z.infer<typeof publishTopicSchema>;
export type RemixRequest = z.infer<typeof remixRequestSchema>;
export type PodcastGenerateRequest = z.infer<typeof podcastGenerateSchema>;
export type PodcastScriptResponse = z.infer<typeof podcastScriptResponseSchema>;
export type VoicePreviewRequest = z.infer<typeof voicePreviewSchema>;
export type QuickPostRequest = z.infer<typeof quickPostSchema>;
