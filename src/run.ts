import { dedupeDetailed } from './dedupe.js';
import { passesHardFilters } from './filter.js';
import type { Job, Profile, Score } from './types.js';

export type PipelineDeps = {
  sources: (() => Promise<Job[]>)[];
  seenIds: Set<string>;
  profile: Profile;
  score: (job: Job) => Promise<Score>;
  append: (rows: { job: Job; score: Score }[]) => Promise<void>;
  markSeen?: (ids: string[]) => Promise<void>;
  maxScore?: number;
};

export type PipelineSummary = { collected: number; afterFilters: number; queued: number; errors: string[] };

const CONCURRENCY = 3;

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export async function runPipeline(deps: PipelineDeps): Promise<PipelineSummary> {
  const errors: string[] = [];
  const jobs: Job[] = [];
  const settled = await Promise.allSettled(deps.sources.map((s) => s()));
  for (const r of settled) {
    if (r.status === 'fulfilled') jobs.push(...r.value);
    else errors.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
  }

  const { kept: fresh, duplicates } = dedupeDetailed(jobs, deps.seenIds);
  const candidates: Job[] = [];
  const toRemember: string[] = duplicates.map((j) => j.id);
  for (const job of fresh) {
    if (passesHardFilters(job, deps.profile).pass) candidates.push(job);
    else toRemember.push(job.id);
  }

  const toScore = deps.maxScore ? candidates.slice(0, deps.maxScore) : candidates;
  const scores = await mapPool(toScore, CONCURRENCY, (job) => deps.score(job));
  const queued: { job: Job; score: Score }[] = [];
  const failed: Score[] = [];
  toScore.forEach((job, i) => {
    const score = scores[i]!;
    if (score.status !== 'ok') {
      failed.push(score);
      return;
    }
    if (score.score >= deps.profile.rules.scoreThreshold) queued.push({ job, score });
    else toRemember.push(job.id);
  });

  if (failed.length > 0) {
    errors.push(`${failed.length} jobs failed scoring (first: ${failed[0]!.reasons[0] ?? 'unknown error'})`);
  }

  await deps.append(queued);
  if (deps.markSeen && toRemember.length > 0) await deps.markSeen(toRemember);

  return { collected: jobs.length, afterFilters: candidates.length, queued: queued.length, errors };
}
