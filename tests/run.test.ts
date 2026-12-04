import { describe, it, expect } from 'vitest';
import { loadProfile } from '../src/profile.js';
import { runPipeline } from '../src/run.js';
import type { Job, Score } from '../src/types.js';

const profile = loadProfile('profile.example.yaml');
const mk = (n: number, over: Partial<Job> = {}): Job => ({
  id: `t:${n}`, source: 't', title: `Job ${n}`, company: `Co${n}`, location: 'Remote', remote: true,
  url: `https://x.com/${n}`, description: '', salary: 'unknown', language: 'en', ...over,
});
const ok = (job: Job, score: number): Score => ({ jobId: job.id, score, reasons: ['r'], status: 'ok' });

function deps(over: Partial<Parameters<typeof runPipeline>[0]> = {}) {
  const appended: { job: Job; score: Score }[] = [];
  const seenMarked: string[] = [];
  const scored: string[] = [];
  const base: Parameters<typeof runPipeline>[0] = {
    sources: [async () => [mk(1), mk(2)]],
    seenIds: new Set(),
    profile,
    score: async (job) => { scored.push(job.id); return ok(job, 90); },
    append: async (rows) => { appended.push(...rows); },
    markSeen: async (ids) => { seenMarked.push(...ids); },
    ...over,
  };
  return { base, appended, seenMarked, scored };
}

describe('runPipeline', () => {
  it('queues jobs at or above the threshold and reports counts', async () => {
    const d = deps({ score: async (job) => ok(job, job.id === 't:1' ? 70 : 69) });
    const r = await runPipeline(d.base);
    expect(d.appended.map((x) => x.job.id)).toEqual(['t:1']);
    expect(r).toEqual({ collected: 2, afterFilters: 2, queued: 1, errors: [] });
  });
  it('keeps going when a source throws and reports it in errors', async () => {
    const d = deps({ sources: [async () => { throw new Error('boom'); }, async () => [mk(3)]] });
    const r = await runPipeline(d.base);
    expect(d.appended.map((x) => x.job.id)).toEqual(['t:3']);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/boom/);
  });
  it('does not score jobs already seen', async () => {
    const d = deps({ seenIds: new Set(['t:1']) });
    await runPipeline(d.base);
    expect(d.scored).toEqual(['t:2']);
  });
  it('drops jobs that fail hard filters without scoring them, and remembers them', async () => {
    const low = mk(5, { salary: { min: 1000000, max: 1500000, currency: 'COP', period: 'month' } });
    const d = deps({ sources: [async () => [low, mk(6)]] });
    const r = await runPipeline(d.base);
    expect(d.scored).toEqual(['t:6']);
    expect(r.afterFilters).toBe(1);
    expect(d.seenMarked).toContain('t:5');
  });
  it('does not queue score_error jobs and does not mark them seen, so they retry next run', async () => {
    const d = deps({
      sources: [async () => [mk(7)]],
      score: async (job) => ({ jobId: job.id, score: 0, reasons: ['score_error: x'], status: 'score_error' as const }),
    });
    const r = await runPipeline(d.base);
    expect(d.appended).toEqual([]);
    expect(d.seenMarked).not.toContain('t:7');
    expect(r.queued).toBe(0);
  });
  it('remembers scored jobs below the threshold', async () => {
    const d = deps({ sources: [async () => [mk(8)]], score: async (job) => ok(job, 10) });
    await runPipeline(d.base);
    expect(d.appended).toEqual([]);
    expect(d.seenMarked).toContain('t:8');
  });
  it('scores with a concurrency of at most 3', async () => {
    let active = 0;
    let peak = 0;
    const d = deps({
      sources: [async () => Array.from({ length: 10 }, (_, i) => mk(100 + i))],
      score: async (job) => {
        active++; peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 5));
        active--;
        return ok(job, 90);
      },
    });
    await runPipeline(d.base);
    expect(peak).toBeLessThanOrEqual(3);
    expect(d.appended).toHaveLength(10);
  });

  it('remembers duplicates dropped within the run so they are not re-queued tomorrow', async () => {
    const a = mk(1, { url: 'https://x.com/same' });
    const b = mk(2, { url: 'https://x.com/same', source: 'u' });
    const d = deps({ sources: [async () => [a, b]] });
    await runPipeline(d.base);
    expect(d.appended.map((x) => x.job.id)).toEqual(['t:1']);
    expect(d.seenMarked).toContain('t:2');
  });
  it('reports scoring failures in errors', async () => {
    const d = deps({
      sources: [async () => [mk(7), mk(8)]],
      score: async (job) => ({ jobId: job.id, score: 0, reasons: ['score_error: invalid x-api-key'], status: 'score_error' as const }),
    });
    const r = await runPipeline(d.base);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/2 .*scor.*invalid x-api-key/i);
  });

  it('scores at most maxScore jobs per run and leaves the rest unseen for tomorrow', async () => {
    const d = deps({ sources: [async () => [mk(1), mk(2), mk(3), mk(4), mk(5)]], maxScore: 2 });
    await runPipeline(d.base);
    expect(d.scored).toEqual(['t:1', 't:2']);
    expect(d.appended).toHaveLength(2);
    expect(d.seenMarked).not.toContain('t:3');
  });
});
