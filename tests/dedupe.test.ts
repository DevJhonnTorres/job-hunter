import { describe, it, expect } from 'vitest';
import { dedupe, dedupeDetailed } from '../src/dedupe.js';
import type { Job } from '../src/types.js';

const job = (over: Partial<Job>): Job => ({
  id: 'a:1', source: 'a', title: 'Backend Dev', company: 'Acme', location: '', remote: true,
  url: 'https://x.com/jobs/1', description: '', salary: 'unknown', language: 'unknown', ...over,
});

describe('dedupe', () => {
  it('drops jobs whose id was already seen', () => {
    const out = dedupe([job({ id: 'a:1' }), job({ id: 'a:2', url: 'https://x.com/jobs/2', title: 'Other' })], new Set(['a:1']));
    expect(out.map((j) => j.id)).toEqual(['a:2']);
  });
  it('collapses the same canonical url across sources', () => {
    const out = dedupe(
      [job({ id: 'a:1', url: 'https://x.com/jobs/1?utm=a' }), job({ id: 'b:9', source: 'b', url: 'https://x.com/jobs/1/', title: 'Different title' })],
      new Set(),
    );
    expect(out).toHaveLength(1);
    expect(out[0]!.id).toBe('a:1');
  });
  it('collapses same company and title ignoring case, accents and punctuation', () => {
    const out = dedupe(
      [job({ id: 'a:1', url: 'https://a.com/1', title: 'Desarrollador Backend', company: 'Tecnología Andina' }),
       job({ id: 'b:2', url: 'https://b.com/2', title: 'desarrollador  backend!', company: 'Tecnologia Andina' })],
      new Set(),
    );
    expect(out).toHaveLength(1);
  });
  it('keeps jobs from different companies with the same title', () => {
    const out = dedupe(
      [job({ id: 'a:1', url: 'https://a.com/1', company: 'Acme' }), job({ id: 'b:2', url: 'https://b.com/2', company: 'Globex' })],
      new Set(),
    );
    expect(out).toHaveLength(2);
  });

  it('dedupeDetailed reports the duplicates it dropped, but not already-seen ids', () => {
    const r = dedupeDetailed(
      [job({ id: 'a:1' }), job({ id: 'b:9', source: 'b', url: 'https://x.com/jobs/1/' }), job({ id: 'c:3', url: 'https://x.com/3', title: 'Z', company: 'Q' })],
      new Set(['c:3']),
    );
    expect(r.kept.map((j) => j.id)).toEqual(['a:1']);
    expect(r.duplicates.map((j) => j.id)).toEqual(['b:9']);
  });
});
