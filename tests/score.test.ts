import { describe, it, expect } from 'vitest';
import { loadProfile } from '../src/profile.js';
import { scoreJob } from '../src/score.js';
import type { Job } from '../src/types.js';

const profile = loadProfile('profile.example.yaml');
const job: Job = {
  id: 'ashby:1', source: 'ashby', title: 'Senior Backend Engineer', company: 'Acme', location: 'Remote',
  remote: true, url: 'https://x.com/1', description: 'Node.js and TypeScript.', salary: 'unknown', language: 'en',
};

type Call = { model: string; messages: { role: string; content: string }[] };
function fakeClient(reply: string | Error) {
  const calls: Call[] = [];
  const client = {
    messages: {
      create: async (args: Call) => {
        calls.push(args);
        if (reply instanceof Error) throw reply;
        return { content: [{ type: 'text', text: reply }] };
      },
    },
  };
  return { client: client as never, calls };
}

describe('scoreJob', () => {
  it('returns ok with score and reasons for valid JSON', async () => {
    const { client } = fakeClient('{"score": 82, "reasons": ["Node and TypeScript match"]}');
    expect(await scoreJob(job, profile, client)).toEqual({
      jobId: 'ashby:1', score: 82, reasons: ['Node and TypeScript match'], status: 'ok',
    });
  });
  it('accepts JSON wrapped in a code fence', async () => {
    const { client } = fakeClient('```json\n{"score": 70, "reasons": ["ok"]}\n```');
    expect((await scoreJob(job, profile, client)).status).toBe('ok');
  });
  it('marks score_error when the reply is not JSON', async () => {
    const { client } = fakeClient('I think this is a great match!');
    const r = await scoreJob(job, profile, client);
    expect(r.status).toBe('score_error');
    expect(r.jobId).toBe('ashby:1');
  });
  it('marks score_error when the score is outside 0-100', async () => {
    const { client } = fakeClient('{"score": 140, "reasons": ["x"]}');
    expect((await scoreJob(job, profile, client)).status).toBe('score_error');
  });
  it('marks score_error instead of throwing when the API call fails', async () => {
    const { client } = fakeClient(new Error('network down'));
    const r = await scoreJob(job, profile, client);
    expect(r.status).toBe('score_error');
    expect(r.reasons.join(' ')).toMatch(/network down/);
  });
  it('sends the title and truncates descriptions to 8000 characters', async () => {
    const { client, calls } = fakeClient('{"score": 50, "reasons": ["x"]}');
    await scoreJob({ ...job, description: '§'.repeat(20000) }, profile, client);
    const prompt = calls[0]!.messages[0]!.content;
    expect(prompt).toContain('Senior Backend Engineer');
    expect((prompt.match(/§/g) ?? []).length).toBe(8000);
  });
  it('uses the given model, defaulting to claude-sonnet-5-5', async () => {
    const a = fakeClient('{"score": 1, "reasons": ["x"]}');
    await scoreJob(job, profile, a.client);
    expect(a.calls[0]!.model).toBe('claude-sonnet-5-5');
    const b = fakeClient('{"score": 1, "reasons": ["x"]}');
    await scoreJob(job, profile, b.client, 'claude-haiku-5-5');
    expect(b.calls[0]!.model).toBe('claude-haiku-5-5');
  });
});
