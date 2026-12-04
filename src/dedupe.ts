import type { Job } from './types.js';

function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function canonicalUrl(url: string): string {
  try {
    const u = new URL(url);
    return (u.origin + u.pathname).replace(/\/+$/, '').toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

export function dedupe(jobs: Job[], seenIds: Set<string>): Job[] {
  const urls = new Set<string>();
  const keys = new Set<string>();
  const out: Job[] = [];
  for (const job of jobs) {
    if (seenIds.has(job.id)) continue;
    const url = canonicalUrl(job.url);
    const key = `${norm(job.company)}|${norm(job.title)}`;
    if ((job.url && urls.has(url)) || (job.company && keys.has(key))) continue;
    if (job.url) urls.add(url);
    if (job.company) keys.add(key);
    out.push(job);
  }
  return out;
}
