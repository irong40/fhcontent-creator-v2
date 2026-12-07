import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { contentResponseSchema } from './schemas';
import { getOrEnqueueLocalInference, LocalInferencePendingError } from './local-inference-queue';
const { admin } = vi.hoisted(() => ({ admin: vi.fn() }));
vi.mock('./supabase/server', () => ({ createAdminClient: admin }));
const request = { requestKey: 'caption:123', system: 'Transform source', user: 'Verified source', maxTokens: 100 };
function database(status = 'queued', overrides = {}, insertError: unknown = null) {
    const upsert = vi.fn().mockReturnValue({ select: vi.fn().mockResolvedValue({ error: insertError }) });
    const eq = vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue({ data: { id: 'job', status, result_text: 'Draft', input_tokens: 10, output_tokens: 5, ...overrides }, error: null }) });
    admin.mockReturnValue({ from: vi.fn().mockReturnValue({ upsert, select: vi.fn().mockReturnValue({ eq }) }) });
    return { upsert, eq };
}
describe('local inference durable queue', () => {
    beforeEach(() => vi.clearAllMocks());
    it.each(['queued', 'running'])('surfaces %s as typed pending', async status => {
        const { upsert } = database(status);
        await expect(getOrEnqueueLocalInference(request)).rejects.toBeInstanceOf(LocalInferencePendingError);
        expect(upsert.mock.calls[0][1]).toEqual({ onConflict: 'request_key', ignoreDuplicates: true });
        expect(upsert.mock.calls[0][0]).not.toHaveProperty('status');
    });
    it('returns existing completed text and actual usage', async () => {
        database('succeeded');
        await expect(getOrEnqueueLocalInference(request)).resolves.toEqual({ text: 'Draft', inputTokens: 10, outputTokens: 5 });
    });
    it('transports actual generated content JSON Schema without runtime adapters', async () => {
        const { upsert } = database('succeeded');
        const schema = z.toJSONSchema(contentResponseSchema);
        await getOrEnqueueLocalInference({ ...request, schema });
        expect(upsert.mock.calls[0][0].response_schema).not.toHaveProperty('~standard');
        expect(upsert.mock.calls[0][0].response_schema).toEqual(JSON.parse(JSON.stringify(schema)));
    });
    it('never requeues terminal failure', async () => {
        database('failed');
        await expect(getOrEnqueueLocalInference(request)).rejects.toThrow('exhausted');
    });
    it.each([{ result_text: '' }, { input_tokens: null }, { output_tokens: -1 }])('rejects corrupt completion %j', async overrides => {
        database('succeeded', overrides);
        await expect(getOrEnqueueLocalInference(request)).rejects.toThrow('Invalid local');
    });
    it('hashes all effective inputs and normalizes schema key order', async () => {
        const { upsert } = database('succeeded');
        await getOrEnqueueLocalInference({ ...request, schema: { type: 'object', properties: {} } });
        await getOrEnqueueLocalInference({ ...request, schema: { properties: {}, type: 'object' } });
        await getOrEnqueueLocalInference({ ...request, user: 'Changed source', schema: { type: 'object', properties: {} } });
        expect(upsert.mock.calls[0][0].request_key).toBe(upsert.mock.calls[1][0].request_key);
        expect(upsert.mock.calls[0][0].request_key).not.toBe(upsert.mock.calls[2][0].request_key);
    });
    it('enqueues a qwen3:14b request with its model and a key apart from the same request on qwen3:32b', async () => {
        const { upsert } = database('succeeded');
        await expect(getOrEnqueueLocalInference({ ...request, model: 'qwen3:14b' })).resolves.toHaveProperty('text', 'Draft');
        await getOrEnqueueLocalInference({ ...request, model: 'qwen3:32b' });
        expect(upsert.mock.calls[0][0].model).toBe('qwen3:14b');
        expect(upsert.mock.calls[1][0].model).toBe('qwen3:32b');
        expect(upsert.mock.calls[0][0].request_key).not.toBe(upsert.mock.calls[1][0].request_key);
    });
    it('stops on database error without reading or falling back', async () => {
        const { eq } = database('queued', {}, { code: '42501' });
        await expect(getOrEnqueueLocalInference(request)).rejects.toThrow('42501');
        expect(eq).not.toHaveBeenCalled();
    });
    it('rejects invalid request before database access', async () => {
        await expect(getOrEnqueueLocalInference({ ...request, maxTokens: -1 })).rejects.toThrow();
        await expect(getOrEnqueueLocalInference({ ...request, schema: { invalid: new Date() } })).rejects.toThrow();
        await expect(getOrEnqueueLocalInference({ ...request, user: 'x'.repeat(24000) })).rejects.toThrow('context budget');
        await expect(getOrEnqueueLocalInference({ ...request, user: '\u4e00'.repeat(9000) })).rejects.toThrow('context budget');
        expect(admin).not.toHaveBeenCalled();
    });
    it('reserves requested output and framing within the model context', async () => {
        database('succeeded');
        await expect(getOrEnqueueLocalInference({ ...request, system: 'x', user: 'x'.repeat(15359), maxTokens: 8192 })).resolves.toHaveProperty('text');
        admin.mockClear();
        await expect(getOrEnqueueLocalInference({ ...request, system: 'x', user: 'x'.repeat(15360), maxTokens: 8192 })).rejects.toThrow('16384-token');
        await expect(getOrEnqueueLocalInference({ ...request, system: 'x', user: 'x'.repeat(20000), maxTokens: 8192 })).rejects.toThrow('16384-token');
        expect(admin).not.toHaveBeenCalled();
    });
});

describe('HR-7 trail rows on the success path', () => {
    beforeEach(() => vi.clearAllMocks());
    it('writes claimed and inference_done under one correlation id, and none without a trace', async () => {
        const inserts: Array<Record<string, unknown>> = [];
        const upsert = vi.fn().mockReturnValue({ select: vi.fn().mockResolvedValue({ error: null }) });
        const row = { id: 'job', status: 'succeeded', result_text: 'ok', input_tokens: 10, output_tokens: 5, created_at: '2026-10-22T10:00:00Z', first_claimed_at: '2026-10-22T10:00:30Z' };
        const eq = vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue({ data: row, error: null }) });
        const insert = vi.fn((r: Record<string, unknown>) => { inserts.push(r); return Promise.resolve({ error: null }); });
        // recordTrailOnce first checks for an existing row: none yet.
        const none: Record<string, unknown> = { limit: async () => ({ data: [], error: null }) }; none.eq = () => none;
        admin.mockReturnValue({ from: vi.fn((t: string) => t === 'judge_trail' ? { insert, select: () => none } : { upsert, select: vi.fn().mockReturnValue({ eq }) }) });
        await getOrEnqueueLocalInference({ ...request, trace: { topicId: 't1', topicVersion: 'v1' } });
        expect(inserts.map(r => r.stage)).toEqual(['claimed', 'inference_done']);
        expect(new Set(inserts.map(r => r.correlation_id)).size).toBe(1);
        expect((inserts[0].detail as { queue_wait_ms: number }).queue_wait_ms).toBe(30000);
        expect(upsert.mock.calls[0][0].correlation_id).toBe(inserts[0].correlation_id);
        inserts.length = 0;
        await getOrEnqueueLocalInference(request);
        expect(inserts).toEqual([]);
    });
});
