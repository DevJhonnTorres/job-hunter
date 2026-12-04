import { describe, it, expect } from 'vitest';
import { writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProfile, parseProfile } from '../src/profile.js';

describe('loadProfile', () => {
  it('loads the example profile with the spec salary floors and threshold', () => {
    const p = loadProfile('profile.example.yaml');
    expect(p.rules.minSalary.COP).toBe(3000000);
    expect(p.rules.minSalary.USD).toBe(1500);
    expect(p.rules.scoreThreshold).toBe(70);
  });

  it('throws naming the missing field when minSalary is absent', () => {
    const dir = mkdtempSync(join(tmpdir(), 'jh-'));
    const f = join(dir, 'p.yaml');
    writeFileSync(
      f,
      'summary: x\nskills: [a]\nprojects: []\nrules:\n  scoreThreshold: 70\n  modalities: [remote]\n  city: Cali\n',
    );
    expect(() => loadProfile(f)).toThrow(/minSalary/);
  });

  it('parseProfile parses YAML text and names missing fields', () => {
    const text = readFileSync('profile.example.yaml', 'utf8');
    expect(parseProfile(text, 'env').rules.scoreThreshold).toBe(70);
    expect(() => parseProfile('summary: x', 'env')).toThrow(/env.*skills/s);
  });
});
