import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fetchGreenhouse } from '../../src/sources/greenhouse.js';
import { fetchLever } from '../../src/sources/lever.js';
import { fetchAshby } from '../../src/sources/ashby.js';
import { stripHtml } from '../../src/http.js';

const fx = (n: string) => readFileSync(`tests/fixtures/${n}`, 'utf8');
const ok = (body: string) => (async () => new Response(body, { status: 200 })) as unknown as typeof fetch;
const status = (code: number) => (async () => new Response('nope', { status: code })) as unknown as typeof fetch;

describe('stripHtml', () => {
  it('decodes escaped HTML, removes tags and truncates', () => {
    expect(stripHtml('&lt;p&gt;Hi &amp;amp; bye&lt;/p&gt;', 100)).toBe('Hi & bye');
    expect(stripHtml('<p>' + 'a'.repeat(50) + '</p>', 10)).toHaveLength(10);
  });
});

describe('fetchGreenhouse', () => {
  it('maps jobs with prefixed ids and clean descriptions', async () => {
    const jobs = await fetchGreenhouse('acme', ok(fx('greenhouse.json')));
    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toMatchObject({
      id: 'greenhouse:4001',
      source: 'greenhouse',
      title: 'Backend Engineer (Node.js)',
      company: 'Acme',
      url: 'https://boards.greenhouse.io/acme/jobs/4001',
      remote: true,
      salary: 'unknown',
    });
    expect(jobs[0]!.description).toBe('Build APIs with Node & TypeScript.');
    expect(jobs[1]!.remote).toBe(false);
  });
  it('returns [] on 404 and on invalid JSON', async () => {
    expect(await fetchGreenhouse('x', status(404))).toEqual([]);
    expect(await fetchGreenhouse('x', ok('<html>'))).toEqual([]);
  });
});

describe('fetchLever', () => {
  it('maps postings, using workplaceType for remote and the slug as company', async () => {
    const jobs = await fetchLever('globex', ok(fx('lever.json')));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      id: 'lever:abc-123',
      source: 'lever',
      company: 'globex',
      location: 'Bogotá, Colombia',
      remote: true,
      description: 'Work on React and Node services.',
    });
  });
  it('returns [] on 404 and on invalid JSON', async () => {
    expect(await fetchLever('x', status(404))).toEqual([]);
    expect(await fetchLever('x', ok('{'))).toEqual([]);
  });
});

describe('fetchAshby', () => {
  it('maps jobs with isRemote and stripped HTML', async () => {
    const jobs = await fetchAshby('initech', ok(fx('ashby.json')));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      id: 'ashby:ash-1',
      source: 'ashby',
      company: 'initech',
      remote: true,
      url: 'https://jobs.ashbyhq.com/initech/ash-1',
    });
    expect(jobs[0]!.description).toBe('About TypeScript everywhere.');
  });
  it('returns [] on 404 and on invalid JSON', async () => {
    expect(await fetchAshby('x', status(404))).toEqual([]);
    expect(await fetchAshby('x', ok('nope'))).toEqual([]);
  });
});
