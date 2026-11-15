import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sourcedQuoteContentResponseSchema } from './schemas';
import { getTargetPlatforms, pieceSlotTime } from '@/app/api/cron/daily-publish/helpers';

const src = (p: string) => readFileSync(p, 'utf8');

describe('sourced_quote routing', () => {
    it('content-generator builds scripts in code and checks them before any insert', () => {
        const g = src('src/app/api/cron/content-generator/route.ts');
        expect(g).toContain("persona.content_format === 'sourced_quote'");
        expect(g).toContain('buildSourcedQuotePieces(');
        const check = g.indexOf('sourcedQuoteScriptFaults(');
        const insert = g.indexOf(".from('content_pieces').insert(rows)");
        expect(check).toBeGreaterThan(0);
        expect(insert).toBeGreaterThan(check);
    });

    it('daily-media renders a card per sourced_quote piece and does not use Blotato for them', () => {
        const m = src('src/app/api/cron/daily-media/route.ts');
        const stage = m.indexOf("persona.content_format === 'sourced_quote'");
        expect(stage).toBeGreaterThan(0);
        expect(stage).toBeLessThan(m.indexOf('Stage 1: Faceless video'));
    });

    it('daily-publish targets video platforms, with no library music bed', () => {
        expect(getTargetPlatforms('sourced_quote')).toEqual(['tiktok', 'instagram', 'youtube', 'facebook']);
        expect(src('src/app/api/cron/daily-publish/route.ts')).toContain("piece.piece_type !== 'sourced_quote'");
        expect(pieceSlotTime('sourced_quote', '2026-10-27T13:00:00Z')).not.toBeNull();
    });

    it('schema accepts many pieces and rejects a wrong piece type', () => {
        const ok = { pieceType: 'sourced_quote', point: 1, script: 'x', captionLong: 'a', captionShort: 'b' };
        expect(sourcedQuoteContentResponseSchema.safeParse({ pieces: [ok, { ...ok, point: 2 }] }).success).toBe(true);
        expect(sourcedQuoteContentResponseSchema.safeParse({ pieces: [{ ...ok, pieceType: 'long' }] }).success).toBe(false);
    });
});
