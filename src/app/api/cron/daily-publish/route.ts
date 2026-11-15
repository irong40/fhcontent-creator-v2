import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { blotato, buildTarget, type Platform } from '@/lib/blotato';
import { notifyError } from '@/lib/notifications';
import { acquireLock, releaseLock } from '@/lib/workflow-lock';
import { fillEvergreenGaps } from '@/lib/evergreen';
import { sourceCleared } from '@/lib/source-gate';
import { validateCronSecret } from '../middleware';
import { getConfiguredTargetPlatforms, getMediaUrl, getCarouselUrls, isTextOnlyPlatform, truncateTikTokTitle, truncateYouTubeTitle, capInstagramHashtags, isSlotReady, resolveFacebookPageId, pieceTitle, teaseLine, shouldTeaseLongform } from './helpers';
import { PLATFORM_DAILY_CAP, DAILY_CAP_WINDOW_HOURS, isAccountAtDailyCap, isTransientPublishError } from '@/lib/publish-limits';
import type { TopicWithPersona, ContentPiece, PlatformAccounts, PlatformStatus, PublishedPlatforms } from '@/types/database';

export const maxDuration = 300;

interface PlatformResult {
    status: 'pending' | 'failed';
    postId?: string;
    error?: string;
}

/** Stop retrying a platform after this many failed attempts. ~5 hourly retries
 *  spans most of a publish day; beyond that it's almost always a permanent
 *  issue (revoked token, deleted account, malformed caption) that won't
 *  resolve itself. The topic settles as partially_published. */
const MAX_PLATFORM_RETRIES = 5;

/** Staleness lower bound (days) for scheduled/approved topics.
 *
 *  Root cause of the 2026-06-02 incident: the hourly selector had only an
 *  UPPER bound (publish_date <= today), so when 26 stale topics were restored
 *  to 'scheduled' with past publish_dates, the next tick selected ALL of them
 *  and blasted every piece slot at once, tripping YouTube/TikTok platform
 *  caps. The mitigation then was manual SQL (publish_date=NULL) — this
 *  constant is the code guard.
 *
 *  A scheduled/approved topic whose publish_date is more than this many days
 *  in the past is skipped by the selector (and surfaced in the response as
 *  staleSkipped). To publish it anyway, re-date it to today. */
export const MAX_SCHEDULED_AGE_DAYS = 3;

/** Hard cap on topics processed in a single hourly tick.
 *
 *  Steady state is small: one new topic per active persona per day (~2),
 *  plus same-day 'publishing' topics mid-stagger and 'partially_published'
 *  retries. Anything far above that means a backlog was restored or
 *  bulk-edited — mass-firing it in one tick is exactly the 2026-06-02
 *  incident. Excess topics stay selectable and drain on later hourly ticks
 *  (selection order follows query order), so nothing is lost, just spread
 *  out. Defense-in-depth behind MAX_SCHEDULED_AGE_DAYS. */
export const MAX_TOPICS_PER_TICK = 5;

/** Minimal topic row shape the hourly selector needs. */
export interface SelectableTopic {
    id: string;
    title: string;
    status: string;
    publish_at: string | null;
    publish_date: string | null;
    published_at: string | null;
}

/**
 * Pure client-side selection filter for the hourly publish tick. Applied to
 * BOTH the primary topic query and the post-evergreen refetch (the refetch
 * previously bypassed these filters — review 2026-07-04).
 *
 * Rules:
 *  - partially_published: only within 7 days of published_at (drain frozen
 *    platform failures, don't hammer Blotato forever).
 *  - publishing: only until 22 h after publish_at (last slot is +10h, so
 *    22 h is safely past; also gates ancient rows).
 *  - scheduled/approved: publish_at <= now when present (intra-day
 *    staggering), AND publish_date within MAX_SCHEDULED_AGE_DAYS (staleness
 *    lower bound — 2026-06-02 incident guard).
 *  - Global MAX_TOPICS_PER_TICK cap after filtering.
 *
 * Exported for unit testing.
 */
export function selectPublishableTopics<T extends SelectableTopic>(
    topicsRaw: T[],
    now: Date = new Date(),
): { selected: T[]; staleSkipped: T[]; capDeferred: T[] } {
    const nowIso = now.toISOString();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const staleCutoffDate = new Date(now.getTime() - MAX_SCHEDULED_AGE_DAYS * 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0];

    const staleSkipped: T[] = [];
    const eligible = topicsRaw.filter((t) => {
        if (t.status === 'partially_published') {
            return Boolean(t.published_at && t.published_at > sevenDaysAgo);
        }
        // 'publishing' topics: keep picking up until 12 h past last slot
        // (last slot is +10h from publish_at, so 22 h after publish_at it's
        // safe to stop touching). Also gates against ancient rows.
        if (t.status === 'publishing') {
            if (!t.publish_at) return true;
            const cutoff = new Date(new Date(t.publish_at).getTime() + 22 * 60 * 60 * 1000).toISOString();
            return nowIso < cutoff;
        }
        // scheduled / approved: staleness lower bound first. Older than
        // MAX_SCHEDULED_AGE_DAYS means this is a restored/bulk-edited
        // backlog, not today's pipeline output — never auto-fire it.
        if (t.publish_date && t.publish_date < staleCutoffDate) {
            staleSkipped.push(t);
            return false;
        }
        // enforce publish_at if present
        if (t.publish_at) return t.publish_at <= nowIso;
        return true; // legacy row, fall through publish_date check
    });

    return {
        selected: eligible.slice(0, MAX_TOPICS_PER_TICK),
        capDeferred: eligible.slice(MAX_TOPICS_PER_TICK),
        staleSkipped,
    };
}

/** Aggregate per-platform success/failure counts across every piece's
 *  published_platforms map. Used to distinguish a true total-failure topic
 *  from a partial-success topic whose current-tick retries also failed.
 *  Exported for unit testing. */
export function countPlatformOutcomes(pieces: ContentPiece[]): { published: number; failed: number } {
    let published = 0;
    let failed = 0;
    for (const p of pieces) {
        const platforms = (p.published_platforms ?? {}) as Record<string, PlatformStatus>;
        for (const ps of Object.values(platforms)) {
            if (ps?.status === 'published') published++;
            else if (ps?.status === 'failed') failed++;
        }
    }
    return { published, failed };
}

/** True if any piece still has a failed platform under its per-platform retry
 *  budget — i.e. a total-failure topic is still TRANSIENT and should be left
 *  retryable rather than marked terminally 'failed'. Exported for testing. */
export function hasRetryablePlatform(pieces: ContentPiece[], maxRetries: number): boolean {
    return pieces.some((p) => {
        const platforms = (p.published_platforms ?? {}) as Record<string, PlatformStatus>;
        return Object.values(platforms).some(
            (ps) => ps?.status === 'failed' && (ps.retry_count ?? 0) < maxRetries,
        );
    });
}

interface PublishResult {
    topicId: string;
    title: string;
    piecesProcessed: number;
    platformResults: Record<string, PlatformResult>;
    warnings: string[];
    /**
     * True when every piece in the topic was slot-gated this tick (nothing
     * fired AND no errors). Distinguishes "pipeline working, waiting for
     * the next piece's slot" from "pipeline broken / nothing to do" in the
     * COO daily publish report.
     */
    deferred?: boolean;
    /** Number of pieces deferred this tick because their slot hasn't arrived. */
    piecesDeferred?: number;
    /** Platform submissions skipped this tick because the account was already at
     *  its rolling-24h provider cap (YouTube/TikTok). Not failures — they retry
     *  on a later tick once the window drains. Kept out of `warnings` so they
     *  don't trip the failure alert. */
    capDeferrals?: string[];
    /** Set when the source gate refused this topic. Nothing was sent to any platform. */
    blocked?: string;
}

async function publishPieceToPlatform(
    piece: ContentPiece,
    platform: Platform,
    accountId: string,
    topicTitle: string,
    mediaUrl: string,
    pageId?: string,
    hasBakedAudio?: boolean,
    /** Topic's base publish_at — used to name the long-form's slot in the tease.
     *  Null on legacy topics without staggering, which simply get no tease. */
    topicPublishAt?: string | null,
): Promise<{ platformStatus: PlatformStatus; result: PlatformResult }> {
    // For carousel pieces on Instagram, upload all slides
    const mediaUrls: string[] = [];
    if (piece.piece_type === 'carousel') {
        const carouselSlideUrls = getCarouselUrls(piece);
        for (const slideUrl of carouselSlideUrls) {
            const upload = await blotato.uploadMedia(slideUrl);
            mediaUrls.push(upload.url);
        }
    } else {
        const uploadUrl = (isTextOnlyPlatform(platform) && piece.thumbnail_url)
            ? piece.thumbnail_url
            : mediaUrl;
        const upload = await blotato.uploadMedia(uploadUrl);
        mediaUrls.push(upload.url);
    }

    // Choose caption
    let caption = isTextOnlyPlatform(platform)
        ? (piece.caption_short || piece.caption_long || '')
        : (piece.caption_long || piece.caption_short || '');

    // Point shorts at the day's long-form. Each short covers ONE point of a
    // story whose full telling publishes at the +10h slot; without this the
    // connection between them exists only in the schedule, invisibly, and the
    // long-form averaged fewer views than any of its own shorts.
    // Appended BEFORE hashtag capping so Instagram's limit counts the final text.
    if (shouldTeaseLongform(piece.piece_type)) {
        const tease = teaseLine(piece.piece_type, topicPublishAt ?? null);
        if (tease && !caption.includes(tease)) {
            caption = caption ? `${caption}\n\n${tease}` : tease;
        }
    }

    // Platform-specific sanitization
    if (platform === 'instagram') {
        caption = capInstagramHashtags(caption);
    }

    // Each piece publishes under its OWN title, not the topic's — five uploads
    // sharing one title read as duplicate spam on the channel. The long-form
    // keeps the topic title (pieceTitle handles that), since it IS the story.
    const title = pieceTitle(piece, topicTitle);
    const platformTitle =
        platform === 'tiktok' ? truncateTikTokTitle(title)
        : platform === 'youtube' ? truncateYouTubeTitle(title)
        : title;

    const target = buildTarget(platform, {
        title: platformTitle,
        isAiGenerated: true,
        // Pieces with a baked-in music bed (quote_video loops, pre-rendered
        // quiz shorts) must not have TikTok lay a library track on top.
        autoAddMusic: piece.piece_type !== 'quote_video' && piece.piece_type !== 'sourced_quote' && !hasBakedAudio,
        // Facebook only: the Page to publish the Reel to.
        pageId,
    });

    const response = await blotato.publishPost({
        post: {
            accountId,
            content: { text: caption, mediaUrls, platform },
            target,
        },
    });

    return {
        platformStatus: {
            status: 'pending',
            post_id: response.postSubmissionId,
            // Cap accounting anchor: the rolling-24h window counts from
            // submission, not piece creation (old backlog pieces submitted
            // today must count toward today's provider quota).
            submitted_at: new Date().toISOString(),
        },
        result: { status: 'pending', postId: response.postSubmissionId },
    };
}

export async function publishTopic(
    topicId: string,
): Promise<PublishResult> {
    const supabase = createAdminClient();

    // Fetch topic with persona
    const { data: topicData, error: topicError } = await supabase
        .from('topics')
        .select('*, personas(*)')
        .eq('id', topicId)
        .single();

    if (topicError || !topicData) {
        throw new Error(`Topic not found: ${topicId}`);
    }

    const topic = topicData as unknown as TopicWithPersona;
    const persona = topic.personas;
    const accounts = persona.platform_accounts as PlatformAccounts;

    // Ask the source gate BEFORE anything leaves (Codex review 2026-10-05, critical 1).
    // This used to post first and set the status afterwards, so the database's refusal
    // arrived after the post. It runs on every call: a retry of a failed topic, and each
    // later slot of a topic that is already publishing, are asked again.
    const gate = await sourceCleared(supabase, topicId);
    if (!gate.cleared) {
        console.warn(`[daily-publish] Topic ${topicId} ("${topic.title}") not published. ${gate.reason}`);
        return {
            topicId,
            title: topic.title,
            piecesProcessed: 0,
            platformResults: {},
            warnings: [gate.reason],
            blocked: gate.reason,
        };
    }

    const { data: pieces } = await supabase
        .from('content_pieces')
        .select('*')
        .eq('topic_id', topicId)
        .order('piece_order');

    if (!pieces || pieces.length === 0) {
        // Topic exists but media generation never ran — mark failed to stop hourly retries.
        // Not a transient error, so don't send an alert email.
        await supabase
            .from('topics')
            .update({ status: 'failed', error_message: 'No content pieces — media generation may not have run' })
            .eq('id', topicId);
        console.warn(`[daily-publish] Topic ${topicId} ("${topic.title}") has no content pieces — marked failed, skipping`);
        return { topicId, title: topic.title, piecesProcessed: 0, platformResults: {}, warnings: ['No content pieces — marked failed'] };
    }

    // NOTE: status='publishing' was previously set here, before the piece loop.
    // That's incorrect when piece-level slot gating skips every piece (early
    // hours of publish day, only some pieces are slot-ready). Defer the flag
    // to the end, after we know whether anything actually fired this run.

    const result: PublishResult = {
        topicId,
        title: topic.title,
        piecesProcessed: 0,
        platformResults: {},
        warnings: [],
        piecesDeferred: 0,
    };

    let anySuccess = false;

    // Rolling-24h submission count per capped account, seeded once from the DB
    // and incremented locally as we submit this run. This is the guard against
    // the 2026-07-15/16 root cause: a catch-up storm blowing past YouTube's
    // 10-uploads/24h/account and TikTok's OpenAPI limit, whose rejections then
    // showed up as (masked) "Publishing failed" rows. Only capped platforms are
    // queried. Counts are per-account, so shared accounts are counted correctly.
    const accountUsage = new Map<string, number>();
    for (const platform of Object.keys(PLATFORM_DAILY_CAP)) {
        const accountId = accounts?.[platform as keyof PlatformAccounts];
        if (!accountId) continue;
        const { data: cnt, error: cntError } = await supabase.rpc('count_recent_account_posts', {
            p_platform: platform,
            p_account_id: accountId,
            p_hours: DAILY_CAP_WINDOW_HOURS,
        });
        if (cntError || typeof cnt !== 'number') {
            // FAIL CLOSED (Codex review 2026-07-18, Major 6): if the counter is
            // unavailable, we cannot prove we're under the provider cap — treat
            // the account as AT cap so the platform defers to a later tick
            // rather than publishing blind. An accounting failure must never
            // become "usage is zero".
            console.error(`[daily-publish] cap counter failed for ${platform}:${accountId} — deferring platform (fail closed): ${cntError?.message ?? 'non-numeric result'}`);
            accountUsage.set(platform, PLATFORM_DAILY_CAP[platform]);
            continue;
        }
        accountUsage.set(platform, cnt);
    }

    for (const piece of pieces as ContentPiece[]) {
        // Piece-level slot gating: pieces fire at staggered times across the
        // day (long → 7 PM ET, shorts spread morning-to-evening, carousel at
        // 3 PM ET). See PIECE_SLOT_OFFSET_HOURS in helpers.ts. If a piece's
        // slot hasn't arrived yet, defer to the next hourly run. Catch-up:
        // pieces past their slot still fire, so a missed cron tick is OK.
        const slotReady = isSlotReady(piece.piece_type, topic.publish_at);
        if (!slotReady) {
            console.log(`[daily-publish] piece ${piece.id} (${piece.piece_type}) slot not yet — deferring`);
            result.piecesDeferred = (result.piecesDeferred ?? 0) + 1;
            continue;
        }

        // Skip pieces already fully published (every platform resolved success).
        // Without this, a piece whose slot is past would re-enter the publishing
        // path on every hourly tick. The platform-level retry skip at line 144
        // already handles this per-platform, but a tighter early-exit avoids
        // the content_pieces.status overwrite below.
        const existingPlatformsCheck = (piece.published_platforms || {}) as PublishedPlatforms;
        const allDoneOrPending = Object.values(existingPlatformsCheck).length > 0
            && Object.values(existingPlatformsCheck).every((p) => p && p.status !== 'failed');
        if (allDoneOrPending && Object.keys(existingPlatformsCheck).length > 0) {
            // All platforms previously fired and are pending/published. Nothing to do.
            continue;
        }

        const mediaUrl = getMediaUrl(piece);
        if (!mediaUrl) {
            const warning = `${piece.piece_type}: no media URL — skipped`;
            result.warnings.push(warning);
            console.warn(`Piece ${piece.id} (${piece.piece_type}) has no media URL, skipping`);
            continue;
        }

        const existingPlatforms = (piece.published_platforms || {}) as PublishedPlatforms;
        const targetPlatforms = getConfiguredTargetPlatforms(piece.piece_type, accounts, {
            enabled: persona.facebook_enabled,
            pageIds: persona.facebook_page_ids,
        });

        // Misconfiguration: piece type has zero target platforms (no account set
        // on the persona for any platform that accepts this piece type). Without
        // this warning the piece silently re-enters every hourly tick and never
        // ships. Surface so it lands in the alert email like other config issues.
        if (targetPlatforms.length === 0) {
            const warning = `${piece.piece_type}: no target platforms configured for this piece type`;
            result.warnings.push(warning);
            console.warn(`[daily-publish] Piece ${piece.id} (${piece.piece_type}): no target platforms — check persona accounts`);
            continue;
        }

        const updatedPlatforms = { ...existingPlatforms } as Record<string, PlatformStatus>;
        // Track whether we actually called Blotato (success OR failure) for any
        // platform on this piece. Skipped/no-op cases (platform already pending
        // or published, no account configured) DON'T count as attempts — without
        // this gate, a piece whose retries are all no-ops gets piecesProcessed++
        // and triggers the "All platform publishes failed" path even though the
        // piece is already fully published.
        let pieceAttempted = false;

        for (const platform of targetPlatforms) {
            const existing = existingPlatforms[platform as keyof PublishedPlatforms];
            if (existing && existing.status !== 'failed') continue;

            // Per-platform retry budget. After MAX_PLATFORM_RETRIES failed
            // attempts, almost certainly a permanent issue (revoked token,
            // deleted account, frozen caption). Stop hammering and let the
            // topic settle as partially_published.
            const priorRetries = existing?.retry_count ?? 0;
            if (existing?.status === 'failed' && priorRetries >= MAX_PLATFORM_RETRIES) {
                const warning = `${piece.piece_type}: ${platform} exhausted retry budget (${priorRetries}/${MAX_PLATFORM_RETRIES}) — last error: ${existing.error ?? 'unknown'}`;
                result.warnings.push(warning);
                console.warn(`[daily-publish] ${piece.id} ${platform} retry budget exhausted`);
                continue;
            }

            const accountId = accounts[platform as keyof PlatformAccounts];
            if (!accountId) {
                const warning = `${piece.piece_type}: no ${platform} account configured — skipped`;
                result.warnings.push(warning);
                updatedPlatforms[platform] = { status: 'failed', error: 'No account configured' };
                continue;
            }

            // Rolling-24h provider cap guard. If this account is already at its
            // window cap, DEFER this platform (skip the submit, leave it
            // unresolved so a later tick / the next day retries) rather than
            // firing a doomed submission the provider rejects with a quota
            // error. A deferral is not a failure: no failed row, no alert.
            if (isAccountAtDailyCap(platform, accountUsage.get(platform) ?? 0)) {
                const note = `${piece.piece_type}: ${platform} deferred — account at ${accountUsage.get(platform)}/${PLATFORM_DAILY_CAP[platform]} 24h cap`;
                (result.capDeferrals ??= []).push(note);
                console.log(`[daily-publish] piece ${piece.id} ${platform} deferred — 24h account cap reached`);
                continue;
            }

            const key = `${piece.piece_type}:${platform}`;

            // Facebook needs a Page id on the target; resolve it here so a
            // page-less FB post is never submitted (getConfiguredTargetPlatforms
            // already guarantees one exists for facebook).
            const pageId = platform === 'facebook'
                ? resolveFacebookPageId(accounts, persona.facebook_page_ids) ?? undefined
                : undefined;

            // Pre-rendered quiz shorts (ingest-quiz.ts sets this sentinel
            // voice_id) ship with their own music bed baked in.
            const hasBakedAudio = topic.voice_id === 'quiz-prerendered';

            pieceAttempted = true;
            try {
                const { platformStatus, result: platformResult } =
                    await publishPieceToPlatform(piece, platform, accountId, topic.title, mediaUrl, pageId, hasBakedAudio, topic.publish_at);
                updatedPlatforms[platform] = platformStatus;
                result.platformResults[key] = platformResult;
                anySuccess = true;
                // Count this submission toward the account's rolling-24h budget
                // so later pieces in the same run also respect the cap.
                accountUsage.set(platform, (accountUsage.get(platform) ?? 0) + 1);
            } catch (e) {
                const errorMsg = e instanceof Error ? e.message : 'Unknown error';
                console.error(`Failed to publish piece ${piece.id} to ${platform}:`, errorMsg);
                updatedPlatforms[platform] = {
                    status: 'failed',
                    error: errorMsg,
                    retry_count: priorRetries + 1,
                };
                result.platformResults[key] = { status: 'failed', error: errorMsg };
            }

            // Light per-platform throttle. Blotato cascades upload+publish to
            // each network and we've seen 25+ back-to-back calls in a single
            // topic. 300ms between pushes is invisible to the user but keeps
            // us off Blotato rate-limit errors.
            await new Promise((r) => setTimeout(r, 300));
        }

        // Only touch the piece row if we actually fired something. Otherwise the
        // piece is already fully resolved and our retry pass is a no-op for it.
        if (!pieceAttempted) continue;

        await supabase
            .from('content_pieces')
            .update({
                published_platforms: updatedPlatforms as unknown as Record<string, unknown>,
                status: 'publishing',
            })
            .eq('id', piece.id);

        // Fold this tick's outcomes back into the in-memory piece so the
        // total-failure analysis below (countPlatformOutcomes /
        // hasRetryablePlatform) sees CURRENT state, not the stale snapshot
        // fetched at the top of this function. Without this, a fresh topic
        // failing every platform on its FIRST tick (e.g. the 2026-06-28
        // Blotato 401 outage) has zero 'failed' entries in the stale array,
        // hasRetryablePlatform returns false, and the topic is terminally
        // marked 'failed' after 1 attempt instead of the designed
        // MAX_PLATFORM_RETRIES (review 2026-07-04).
        piece.published_platforms = updatedPlatforms as PublishedPlatforms;

        result.piecesProcessed++;
    }

    if (!anySuccess) {
        // If every piece was skipped (slot gate, missing media, no targets),
        // leave as scheduled so the next hourly run can retry. Don't mark
        // failed and don't alert.
        if (result.piecesProcessed === 0) {
            const stillScheduled = topic.status === 'scheduled' || topic.status === 'approved';
            if (!stillScheduled) {
                // Don't downgrade publishing → scheduled. Just leave the row alone.
                console.log(`[daily-publish] Topic ${topicId} ("${topic.title}") all pieces deferred this tick — no change`);
            }
            // Mark this run as "deferred" if every piece was slot-gated (vs.
            // genuinely broken — missing media / config / no targets, which
            // would have populated result.warnings).
            if (((result.piecesDeferred ?? 0) > 0 || (result.capDeferrals?.length ?? 0) > 0)
                && result.warnings.length === 0) {
                result.deferred = true;
            }
            return result;
        }
        // Smart partial-success detection: scan all pieces' platform statuses
        // for any prior 'published' result. If found, this run's failures are
        // retry attempts on already-partial topics — mark partially_published
        // (not failed) and suppress the duplicate alert. check-status cron
        // would later auto-correct anyway, but the alert already spammed.
        const totals = countPlatformOutcomes(pieces as ContentPiece[]);
        if (totals.published > 0) {
            await supabase
                .from('topics')
                .update({
                    status: 'partially_published',
                    error_message: `${totals.published} succeeded, ${totals.failed} failed (this tick's retries also failed)`,
                })
                .eq('id', topicId);
            // No alert — partially_published is the system working, not failing.
            return result;
        }

        // Distinguish a TRANSIENT total-failure (e.g. a Blotato 401 auth
        // outage that hits every platform at once) from a PERMANENT one. A
        // transient failure must stay retryable: marking it terminal 'failed'
        // here is exactly what silently killed days of content during the
        // 2026-06-28 Blotato key outage — 'failed' is excluded from the
        // selector, so the topic never retried even after the key was fixed.
        // Only give up once every failed platform has exhausted its
        // per-platform retry budget (MAX_PLATFORM_RETRIES).
        // Before giving up: if every failed platform failed with a transient
        // rate/quota limit (not a broken token/caption), keep the topic
        // retryable and DON'T alert — it clears when the provider's rolling
        // window drains. The cap guard should prevent reaching here, but
        // cross-pipeline bursts on shared accounts can still trip a provider
        // limit mid-run. Staleness (MAX_SCHEDULED_AGE_DAYS) bounds the retries.
        const allFailuresTransient = (pieces as ContentPiece[]).every((p) => {
            const platforms = (p.published_platforms ?? {}) as Record<string, PlatformStatus>;
            return Object.values(platforms).every(
                (ps) => ps?.status !== 'failed' || isTransientPublishError(ps.error),
            );
        });
        // Transient-ness keeps a topic retryable ONLY while some platform still
        // has retry budget — otherwise this early return would bypass the
        // MAX_PLATFORM_RETRIES ceiling and the topic would silently loop until
        // the 3-day staleness guard drops it with no terminal alert (Codex
        // review 2026-07-18, Major 3).
        if (allFailuresTransient && hasRetryablePlatform(pieces as ContentPiece[], MAX_PLATFORM_RETRIES)) {
            await supabase
                .from('topics')
                .update({ status: 'scheduled', error_message: 'Provider rate/quota limit — will retry when the 24h window clears' })
                .eq('id', topicId);
            return result;
        }

        const anyRetryable = hasRetryablePlatform(pieces as ContentPiece[], MAX_PLATFORM_RETRIES);
        if (anyRetryable) {
            // Leave the topic 'scheduled' so the next hourly tick retries the
            // failed platforms. Per-platform retry_count still bounds this to
            // MAX_PLATFORM_RETRIES attempts, after which it settles below.
            await supabase
                .from('topics')
                .update({ status: 'scheduled', error_message: 'Transient publish failure — retrying' })
                .eq('id', topicId);
            return result;
        }

        await supabase
            .from('topics')
            .update({ status: 'failed', error_message: 'All platform publishes failed (retries exhausted)' })
            .eq('id', topicId);
        await notifyError({
            source: 'publishTopic',
            message: 'All platform publishes failed (retries exhausted)',
            topicId,
            personaName: persona.name,
        });
        return result;
    }

    // At least one piece fired this run. Promote topic to 'publishing' so
    // check-status can poll Blotato statuses and eventually settle the topic.
    // Idempotent: if topic was already publishing, this is a no-op.
    if (topic.status !== 'publishing') {
        const { error: promoteError } = await supabase
            .from('topics')
            .update({ status: 'publishing' })
            .eq('id', topicId);
        if (promoteError) {
            // The gate was asked above, so this should not be a source refusal. Say so loudly
            // if it ever is: the posts for this tick are already out.
            console.error(`[daily-publish] Topic ${topicId} posted but its status could not be set to publishing:`, promoteError.message);
            result.warnings.push(`Status could not be set to publishing: ${promoteError.message}`);
        }
    }

    // Only insert published_log on the FIRST run that produces success — not
    // on every hourly tick that fires another piece's slot. Idempotent via
    // (persona_id, topic_hash) — the table likely has a unique constraint;
    // if not, we no-op on duplicate.
    const { count: existingLogCount } = await supabase
        .from('published_log')
        .select('id', { count: 'exact', head: true })
        .eq('topic_id', topicId);

    if (!existingLogCount || existingLogCount === 0) {
        await supabase.from('published_log').insert({
            persona_id: persona.id,
            topic_id: topicId,
            topic_title: topic.title,
            topic_hash: topic.topic_hash,
            published_at: new Date().toISOString(),
        });
    }

    // Notify if there were warnings (missing accounts, missing media)
    if (result.warnings.length > 0) {
        await notifyError({
            source: 'publishTopic',
            message: `Publishing warnings: ${result.warnings.join('; ')}`,
            topicId,
            personaName: persona.name,
        });
    }

    // Status promotion is handled by check-status cron after Blotato confirms delivery
    return result;
}

export async function GET(request: Request) {
    if (!validateCronSecret(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const lockToken = await acquireLock('daily-publish');
    if (!lockToken) {
        return NextResponse.json(
            { success: false, error: 'Workflow already running' },
            { status: 409 },
        );
    }

    try {
        const supabase = createAdminClient();
        const nowIso = new Date().toISOString();
        const today = nowIso.split('T')[0];

        // Find topics ready to ship. DB query is a coarse pre-filter
        // (status + publish_date upper bound); the precise per-status rules,
        // the staleness lower bound (2026-06-02 incident guard), and the
        // per-tick cap all live in selectPublishableTopics above.
        const { data: topicsRaw, error } = await supabase
            .from('topics')
            .select('id, title, status, publish_at, publish_date, published_at')
            // 'publishing' is included so topics mid-staggering can fire their
            // remaining piece slots throughout the day. Per-piece slot gating
            // and per-platform retry skip prevent re-firing already-shipped
            // pieces.
            .in('status', ['scheduled', 'approved', 'publishing', 'partially_published'])
            .or('requires_review.is.null,requires_review.eq.false')
            .not('publish_date', 'is', null)
            .lte('publish_date', today);

        if (error) {
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 },
            );
        }

        let selection = selectPublishableTopics(topicsRaw ?? []);

        // If no topics scheduled, try evergreen fallback
        let publishableTopics = selection.selected;
        let evergreenFills: Awaited<ReturnType<typeof fillEvergreenGaps>> = [];

        if (publishableTopics.length === 0) {
            evergreenFills = await fillEvergreenGaps(today);
            const scheduled = evergreenFills.filter(e => e.action === 'scheduled');

            if (scheduled.length === 0) {
                return NextResponse.json({
                    success: true,
                    message: 'No scheduled topics and no evergreen content available',
                    processed: 0,
                    evergreen: evergreenFills,
                    staleSkipped: selection.staleSkipped.length > 0 ? selection.staleSkipped.length : undefined,
                });
            }

            // Re-query now that evergreen topics have been scheduled, then run
            // the refetched rows through the SAME selection filters (publish_at
            // gate, staleness lower bound, per-tick cap) as the primary query.
            // Previously this refetch bypassed those filters, re-amplifying
            // the stale-backlog path (review 2026-07-04).
            const { data: refetched } = await supabase
                .from('topics')
                .select('id, title, status, publish_at, publish_date, published_at')
                .eq('status', 'scheduled')
                .or('requires_review.is.null,requires_review.eq.false')
            .not('publish_date', 'is', null)
                .lte('publish_date', today);

            selection = selectPublishableTopics(refetched ?? []);
            publishableTopics = selection.selected;
        }

        if (selection.staleSkipped.length > 0) {
            console.warn(
                `[daily-publish] Skipped ${selection.staleSkipped.length} stale scheduled/approved topic(s) ` +
                `older than ${MAX_SCHEDULED_AGE_DAYS} days (2026-06-02 incident guard): ` +
                selection.staleSkipped.map((t) => `${t.id} "${t.title}" (${t.publish_date})`).join(', '),
            );
        }
        if (selection.capDeferred.length > 0) {
            console.warn(
                `[daily-publish] Per-tick cap: processing ${MAX_TOPICS_PER_TICK}, ` +
                `deferring ${selection.capDeferred.length} topic(s) to later ticks`,
            );
        }

        const results: PublishResult[] = [];
        const errors: string[] = [];

        for (const topic of publishableTopics) {
            try {
                const result = await publishTopic(topic.id);
                results.push(result);
            } catch (e) {
                const msg = e instanceof Error ? e.message : 'Unknown error';
                console.error(`Failed to publish topic ${topic.id}:`, msg);
                errors.push(`${topic.title}: ${msg}`);
                await notifyError({
                    source: 'daily-publish',
                    message: `Failed to publish topic: ${msg}`,
                    topicId: topic.id,
                });
            }
        }

        const topicsDeferred = results.filter((r) => r.deferred).length;
        const sourceBlocked = results.filter((r) => r.blocked).length;
        const topicsShipped = results.filter((r) => r.piecesProcessed > 0).length;
        const capDeferrals = results.flatMap((r) => r.capDeferrals ?? []);

        return NextResponse.json({
            success: true,
            processed: results.length,
            topicsShipped,
            topicsDeferred,
            sourceBlocked: sourceBlocked > 0 ? sourceBlocked : undefined,
            capDeferrals: capDeferrals.length > 0 ? capDeferrals : undefined,
            results,
            errors: errors.length > 0 ? errors : undefined,
            evergreen: evergreenFills.length > 0 ? evergreenFills : undefined,
            // Observability for the 2026-06-02 incident guards.
            staleSkipped: selection.staleSkipped.length > 0 ? selection.staleSkipped.length : undefined,
            capDeferred: selection.capDeferred.length > 0 ? selection.capDeferred.length : undefined,
        });
    } catch (error) {
        console.error('Daily-publish cron error:', error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 },
        );
    } finally {
        await releaseLock('daily-publish', lockToken);
    }
}
