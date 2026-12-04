import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fetchRemoteOk, fetchWeWorkRemotely } from '../../src/sources/feeds.js';

const fx = (n: string) => readFileSync(`tests/fixtures/${n}`, 'utf8');
const ok = (body: string) => (async () => new Response(body, { status: 200 })) as unknown as typeof fetch;
const status = (code: number) => (async () => new Response('x', { status: code })) as unknown as typeof fetch;

describe('fetchRemoteOk', () => {
  it('skips the legal notice and marks every job remote', async () => {
    const jobs = await fetchRemoteOk(ok(fx('remoteok.json')));
    expect(jobs).toHaveLength(2);
    expect(jobs.every((j) => j.remote)).toBe(true);
    expect(jobs[0]).toMatchObject({
      id: 'remoteok:9001',
      source: 'remoteok',
      title: 'Node.js Developer',
      company: 'Acme',
      description: 'Ship APIs .',
    });
  });
  it('reads salary as USD per year, and unknown when zero', async () => {
    const jobs = await fetchRemoteOk(ok(fx('remoteok.json')));
    expect(jobs[0]!.salary).toEqual({ min: 60000, max: 90000, currency: 'USD', period: 'year' });
    expect(jobs[1]!.salary).toBe('unknown');
  });
  it('returns [] on HTTP error and invalid JSON', async () => {
    expect(await fetchRemoteOk(status(500))).toEqual([]);
    expect(await fetchRemoteOk(ok('<html>'))).toEqual([]);
  });
});

describe('fetchWeWorkRemotely', () => {
  it('splits "Company: Title", stays remote, salary unknown', async () => {
    const jobs = await fetchWeWorkRemotely(ok(fx('wwr.xml')));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      id: 'wwr:https://weworkremotely.com/remote-jobs/initech-senior-typescript-engineer',
      source: 'wwr',
      company: 'Initech',
      title: 'Senior TypeScript Engineer',
      location: 'Anywhere in the World',
      remote: true,
      salary: 'unknown',
      description: 'Build services .',
    });
  });
  it('returns [] on HTTP error and on a feed with no items', async () => {
    expect(await fetchWeWorkRemotely(status(404))).toEqual([]);
    expect(await fetchWeWorkRemotely(ok('<rss><channel></channel></rss>'))).toEqual([]);
  });
});
