import { existsSync, readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { parse } from 'yaml';
import { getAuthClient } from './google.js';
import { loadProfile, parseProfile } from './profile.js';
import { appendJobs, appendSeen, readSeenIds, sheetsClient } from './queue/sheets.js';
import { runPipeline, type PipelineSummary } from './run.js';
import { scoreJob } from './score.js';
import { fetchAshby } from './sources/ashby.js';
import { fetchRemoteOk, fetchWeWorkRemotely } from './sources/feeds.js';
import { fetchGmailAlerts } from './sources/gmailAlerts.js';
import { fetchGreenhouse } from './sources/greenhouse.js';
import { fetchLever } from './sources/lever.js';
import type { Job } from './types.js';

function named(name: string, fn: () => Promise<Job[]>): () => Promise<Job[]> {
  return async () => {
    try {
      return await fn();
    } catch (err) {
      throw new Error(`${name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  };
}

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return v;
}

export async function runJobHunter(opts: { dryRun?: boolean; maxScore?: number } = {}): Promise<PipelineSummary> {
  const dryRun = opts.dryRun ?? false;

  const profilePath = process.env.PROFILE_PATH ?? 'profile.yaml';
  let profile;
  if (process.env.PROFILE_YAML) {
    profile = parseProfile(process.env.PROFILE_YAML, 'PROFILE_YAML');
  } else {
    if (!existsSync(profilePath)) {
      throw new Error(`Missing ${profilePath}. Copy profile.example.yaml to profile.yaml and edit it.`);
    }
    profile = loadProfile(profilePath);
  }
  const companies = (parse(readFileSync('config/companies.yaml', 'utf8')) ?? {}) as Record<string, string[] | undefined>;
  const anthropic = new Anthropic({ apiKey: need('ANTHROPIC_API_KEY') });

  const sources = [
    ...(companies.greenhouse ?? []).map((c) => named(`greenhouse:${c}`, () => fetchGreenhouse(c))),
    ...(companies.lever ?? []).map((c) => named(`lever:${c}`, () => fetchLever(c))),
    ...(companies.ashby ?? []).map((c) => named(`ashby:${c}`, () => fetchAshby(c))),
    named('remoteok', () => fetchRemoteOk()),
    named('weworkremotely', () => fetchWeWorkRemotely()),
  ];

  let seenIds = new Set<string>();
  let append: Parameters<typeof runPipeline>[0]['append'];
  let markSeen: Parameters<typeof runPipeline>[0]['markSeen'];

  if (dryRun) {
    append = async (rows) => {
      for (const { job, score } of rows) {
        console.log(`[${score.score}] ${job.title} @ ${job.company} (${job.location || 'n/a'}) ${job.url}\n    ${score.reasons.join(' | ')}`);
      }
    };
  } else {
    const sheetId = need('SHEET_ID');
    const auth = await getAuthClient();
    const sheets = sheetsClient(auth);
    seenIds = await readSeenIds(sheets, sheetId);
    sources.push(named('gmail-alerts', () => fetchGmailAlerts(auth)));
    append = (rows) => appendJobs(sheets, sheetId, rows);
    markSeen = (ids) => appendSeen(sheets, sheetId, ids);
  }

  return runPipeline({
    sources,
    seenIds,
    profile,
    score: (job) => scoreJob(job, profile, anthropic),
    append,
    markSeen,
    maxScore: opts.maxScore ?? (Number(process.env.MAX_SCORE_PER_RUN) || undefined),
  });
}
