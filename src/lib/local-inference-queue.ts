import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createAdminClient } from './supabase/server';
import { recordTrailOnce, topicCorrelationId } from './judge-trail';

const requestSchema = z.object({
    requestKey: z.string().trim().min(1).max(256),
    system: z.string().min(1).max(24000),
    user: z.string().min(1).max(64000),
    maxTokens: z.number().int().min(1).max(8192),
    schema: z.record(z.string(), z.json()).optional(),
    model: z.enum(['qwen3:8b', 'qwen3:14b', 'qwen3:32b']).default('qwen3:8b'),
}).strict();
export type LocalInferenceRequest = {
    requestKey: string; system: string; user: string; maxTokens: number;
    schema?: Record<string, unknown>;
    /** Default qwen3:8b. The claim judge asks for qwen3:14b (the 8b model cannot judge claims; 32b does not load on the 12 GB GPU). */
    model?: 'qwen3:8b' | 'qwen3:14b' | 'qwen3:32b';
    /** HR-7: topic and text version this request is for. Needs migration 20261022120000 applied first. */
    trace?: { topicId: string; topicVersion: string };
};
type QueueRow = {
    id: string; request_key: string; system_prompt: string; user_prompt: string;
    max_tokens: number; response_schema: Record<string, unknown> | null; model: string;
    status: 'queued' | 'running' | 'succeeded' | 'failed'; result_text: string | null;
    input_tokens: number | null; output_tokens: number | null;
    created_at?: string; first_claimed_at?: string | null; updated_at?: string;
};
// This isolated migration's transport types avoid changing generated business types.
type QueueDatabase = { public: {
    Tables: { local_inference_jobs: { Row: QueueRow; Insert: Partial<QueueRow>; Update: Partial<QueueRow>; Relationships: [] } };
    Views: Record<string, never>; Functions: Record<string, never>;
} };
function canonical(value: unknown): string {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
    return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
}
export class LocalInferencePendingError extends Error {
    constructor(public readonly jobId: string) {
        super('Local inference queued or running; retry this request after the local worker completes.');
        this.name = 'LocalInferencePendingError';
    }
}

/**
 * Durable deduplicated transport. No polling, paid fallback, approval, or publishing.
 * Worker contract (service role only): claim_local_inference_job(p_worker_id) returns
 * zero or one complete row with a new lease_token, 300-second lease and attempts <= 3.
 * finish_local_inference_job(p_job_id,p_lease_token,p_text,p_input_tokens,p_output_tokens,p_error)
 * returns false for a stale/expired lease; errors retry up to three attempts, then fail.
 * Caller retries the SAME logical request after PendingError; never regenerates a key
 * each poll. Changed effective prompt/schema/model inputs automatically get a new hash.
 * Completion means inference transport succeeded; existing content review gates still apply.
 */
export async function getOrEnqueueLocalInference(input: LocalInferenceRequest): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
    // Zod-generated JSON Schema carries a non-enumerable ~standard adapter
    // containing functions. Transport only its enumerable JSON fields.
    const { trace: _trace, ...untraced } = input; // trace is not part of the hashed request: a retry keeps the same key
    const request = requestSchema.parse({ ...untraced, schema: input.schema ? { ...input.schema } : undefined });
    const promptBytes = Buffer.byteLength(request.system, 'utf8') + Buffer.byteLength(request.user, 'utf8');
    if (promptBytes > 24000) {
        throw new Error('Local inference prompts exceed the 24000-byte context budget');
    }
    // Two bytes per token conservatively bounds input tokens (qwen3 measured at
    // 3.3+ bytes/token over every completed job, 2026-10-12); reserve chat
    // framing and output. Same rule as the table CHECK and the worker.
    if (Math.ceil(promptBytes / 2) + request.maxTokens + 512 > 16384) {
        throw new Error('Local inference prompt and output exceed the 16384-token context budget');
    }
    const serializedSchema = JSON.stringify(request.schema ?? null);
    if (serializedSchema.length > 24000) throw new Error('Local response schema exceeds limit');
    const trace = input.trace;
    const requestKey = createHash('sha256').update(canonical({ version: 1, ...request, schema: request.schema ?? null })).digest('hex');
    const db = createAdminClient() as unknown as SupabaseClient<QueueDatabase>;
    const cid = trace ? topicCorrelationId(trace.topicId, trace.topicVersion) : null;
    const { data: inserted, error: insertError } = await db.from('local_inference_jobs').upsert({
        request_key: requestKey, system_prompt: request.system, user_prompt: request.user,
        max_tokens: request.maxTokens, response_schema: request.schema ?? null, model: request.model,
        ...(trace && cid ? { correlation_id: cid, topic_id: trace.topicId, topic_version: trace.topicVersion } : {}),
    }, { onConflict: 'request_key', ignoreDuplicates: true }).select('id,created_at');
    if (insertError) throw new Error(`Local inference enqueue failed (${insertError.code ?? 'database'}); no cloud fallback`);
    // HR-7: a job waiting in the queue is a recorded step, so a topic stuck there shows in the report.
    // ignoreDuplicates returns only a row this call inserted; a repeat call (or a key another topic queued) is handled after the read.
    const fresh = Array.isArray(inserted) ? inserted[0] as { id?: string; created_at?: string } | undefined : undefined;
    if (trace && cid && fresh?.id) {
        await recordTrailOnce(db, { correlation_id: cid, stage: 'enqueued', topic_id: trace.topicId, topic_version: trace.topicVersion, job_id: fresh.id, ...(fresh.created_at ? { at: fresh.created_at } : {}), detail: { request_key: requestKey } }, { job_id: fresh.id });
    }
    const { data: row, error } = await db.from('local_inference_jobs')
        .select((trace ? 'id,status,result_text,input_tokens,output_tokens,created_at,first_claimed_at,updated_at' : 'id,status,result_text,input_tokens,output_tokens') as 'id,status,result_text,input_tokens,output_tokens,created_at,first_claimed_at,updated_at').eq('request_key', requestKey).single();
    if (error || !row) throw new Error(`Local inference read failed (${error?.code ?? 'missing'}); no cloud fallback`);
    if (row.status === 'queued' || row.status === 'running') {
        // A topic whose request deduped onto a job another topic (or an earlier call) queued writes its
        // OWN enqueued row, once per correlation id and job, stamped when it joined: it shows in the
        // report while the job waits, not only after the job finishes.
        if (trace && cid && !fresh?.id) await recordTrailOnce(db, { correlation_id: cid, stage: 'enqueued', topic_id: trace.topicId, topic_version: trace.topicVersion, job_id: row.id, detail: { request_key: requestKey, joined_existing_job: true } }, { job_id: row.id });
        throw new LocalInferencePendingError(row.id);
    }
    if (row.status === 'failed') {
        // Exhaustion is a recorded fact, not only a thrown string: the report reads it as judge_exhausted.
        // Written once per job, stamped with the job's finish time; a retry of the exhausted job writes nothing.
        if (trace && cid) await recordTrailOnce(db, { correlation_id: cid, stage: 'inference_done', topic_id: trace.topicId, topic_version: trace.topicVersion, job_id: row.id, ...(row.updated_at ? { at: row.updated_at } : {}), detail: { exhausted: true, request_key: requestKey } }, { job_id: row.id });
    }
    if (row.status === 'failed') throw new Error(`Local inference job ${row.id} exhausted its bounded attempts; human review required`);
    if (row.status !== 'succeeded' || !row.result_text?.trim() || !Number.isInteger(row.input_tokens) || !Number.isInteger(row.output_tokens) || row.input_tokens! < 0 || row.output_tokens! < 0) {
        throw new Error('Invalid local inference completion; human review required');
    }
    if (trace && cid) {
        // Queue wait and inference time come from the job row (first_claimed_at, updated_at = finish); the worker is unchanged.
        // Once per job: a cached read of a finished job writes nothing, so last_at and oldest-first order stay put.
        const waitMs = row.first_claimed_at && row.created_at ? Date.parse(row.first_claimed_at) - Date.parse(row.created_at) : null;
        if (row.first_claimed_at) await recordTrailOnce(db, { correlation_id: cid, stage: 'claimed', topic_id: trace.topicId, topic_version: trace.topicVersion, job_id: row.id, at: row.first_claimed_at, detail: { queue_wait_ms: waitMs, request_key: requestKey } }, { job_id: row.id });
        await recordTrailOnce(db, { correlation_id: cid, stage: 'inference_done', topic_id: trace.topicId, topic_version: trace.topicVersion, job_id: row.id, ...(row.updated_at ? { at: row.updated_at } : {}), detail: { exhausted: false, output_tokens: row.output_tokens, request_key: requestKey } }, { job_id: row.id });
    }
    return { text: row.result_text, inputTokens: row.input_tokens!, outputTokens: row.output_tokens! };
}
