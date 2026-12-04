import { describe, it, expect, afterEach } from 'vitest';
import { GET } from '../api/run.js';

describe('GET /api/run', () => {
  afterEach(() => {
    delete process.env.CRON_SECRET;
  });
  it('returns 401 without running anything when the secret is wrong or missing', async () => {
    process.env.CRON_SECRET = 'abc';
    const noHeader = await GET(new Request('https://jobs.example/api/run'));
    expect(noHeader.status).toBe(401);
    const wrong = await GET(new Request('https://jobs.example/api/run', { headers: { authorization: 'Bearer x' } }));
    expect(wrong.status).toBe(401);
  });
  it('returns 401 when CRON_SECRET is not configured', async () => {
    const r = await GET(new Request('https://jobs.example/api/run', { headers: { authorization: 'Bearer undefined' } }));
    expect(r.status).toBe(401);
  });
});
