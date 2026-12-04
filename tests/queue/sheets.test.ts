import { describe, it, expect } from 'vitest';
import { appendJobs, appendSeen, readSeenIds, type SheetsClient } from '../../src/queue/sheets.js';
import type { Job, Score } from '../../src/types.js';

type Call = { fn: 'get' | 'append'; params: any };
function fake(values: Record<string, string[][]> = {}) {
  const calls: Call[] = [];
  const sheets: SheetsClient = {
    spreadsheets: {
      values: {
        get: async (params) => {
          calls.push({ fn: 'get', params });
          return { data: { values: values[params.range] ?? null } };
        },
        append: async (params) => {
          calls.push({ fn: 'append', params });
          return {};
        },
      },
    },
  };
  return { sheets, calls };
}

const job: Job = {
  id: 'ashby:1', source: 'ashby', title: 'Backend Engineer', company: 'Acme', location: 'Remote - LATAM',
  remote: true, url: 'https://x.com/1', description: 'd',
  salary: { min: 1500, max: 1800, currency: 'USD', period: 'month' }, language: 'en',
};
const score: Score = { jobId: 'ashby:1', score: 85, reasons: ['Node match', 'Remote'], status: 'ok' };

describe('appendJobs', () => {
  it('appends one row per job with the 12 columns in order and estado pendiente', async () => {
    const { sheets, calls } = fake();
    await appendJobs(sheets, 'SHEET', [{ job, score }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.params.spreadsheetId).toBe('SHEET');
    expect(calls[0]!.params.range).toBe('Cola!A:L');
    const row = calls[0]!.params.requestBody.values[0] as string[];
    expect(row).toHaveLength(12);
    expect(row[0]).toBe('ashby:1');
    expect(row[1]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(row.slice(2)).toEqual([
      'ashby', 'Backend Engineer', 'Acme', 'Remote - LATAM', 'sí', '1500-1800 USD/month', '85',
      'Node match | Remote', 'https://x.com/1', 'pendiente',
    ]);
  });
  it('writes an empty salary cell when salary is unknown', async () => {
    const { sheets, calls } = fake();
    await appendJobs(sheets, 'S', [{ job: { ...job, salary: 'unknown' }, score }]);
    expect((calls[0]!.params.requestBody.values[0] as string[])[7]).toBe('');
  });
  it('makes no API call for an empty list', async () => {
    const { sheets, calls } = fake();
    await appendJobs(sheets, 'S', []);
    expect(calls).toHaveLength(0);
  });
});

describe('appendSeen', () => {
  it('appends ids to the Vistas tab, and does nothing for an empty list', async () => {
    const a = fake();
    await appendSeen(a.sheets, 'S', ['a:1', 'b:2']);
    expect(a.calls[0]!.params.range).toBe('Vistas!A:A');
    expect(a.calls[0]!.params.requestBody.values).toEqual([['a:1'], ['b:2']]);
    const b = fake();
    await appendSeen(b.sheets, 'S', []);
    expect(b.calls).toHaveLength(0);
  });
});

describe('readSeenIds', () => {
  it('reads ids from Cola (skipping the header) and from Vistas', async () => {
    const { sheets } = fake({
      'Cola!A:A': [['id'], ['a:1'], ['a:2']],
      'Vistas!A:A': [['b:1']],
    });
    expect(await readSeenIds(sheets, 'S')).toEqual(new Set(['a:1', 'a:2', 'b:1']));
  });
  it('returns an empty set when the tabs are empty', async () => {
    const { sheets } = fake();
    expect((await readSeenIds(sheets, 'S')).size).toBe(0);
  });
});
