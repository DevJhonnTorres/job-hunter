import { describe, it, expect } from 'vitest';
import { loadProfile } from '../src/profile.js';
import { monthlySalary, passesHardFilters } from '../src/filter.js';
import type { Job } from '../src/types.js';

const profile = loadProfile('profile.example.yaml');
const job = (over: Partial<Job>): Job => ({
  id: 'a:1', source: 'a', title: 'Dev', company: 'Acme', location: 'Remote', remote: true,
  url: 'https://x.com/1', description: '', salary: 'unknown', language: 'en', ...over,
});

describe('monthlySalary', () => {
  it('converts yearly to monthly using the max of the range', () => {
    expect(monthlySalary(job({ salary: { min: 20000, max: 24000, currency: 'USD', period: 'year' } }))).toEqual({ amount: 2000, currency: 'USD' });
  });
  it('keeps monthly amounts and reports unknown', () => {
    expect(monthlySalary(job({ salary: { min: 3000000, max: 4000000, currency: 'COP', period: 'month' } }))).toEqual({ amount: 4000000, currency: 'COP' });
    expect(monthlySalary(job({ salary: 'unknown' }))).toBe('unknown');
  });
});

describe('passesHardFilters', () => {
  it('rejects COP salary below the floor and says why', () => {
    const r = passesHardFilters(job({ salary: { min: 1500000, max: 2000000, currency: 'COP', period: 'month' } }), profile);
    expect(r.pass).toBe(false);
    expect(r.reason).toMatch(/minimum/);
  });
  it('accepts 3.5M COP/month and 1800 USD/month', () => {
    expect(passesHardFilters(job({ salary: { min: 3000000, max: 3500000, currency: 'COP', period: 'month' } }), profile).pass).toBe(true);
    expect(passesHardFilters(job({ salary: { min: 1500, max: 1800, currency: 'USD', period: 'month' } }), profile).pass).toBe(true);
  });
  it('rejects 1000 USD/month and accepts a yearly salary that meets the monthly floor', () => {
    expect(passesHardFilters(job({ salary: { min: 900, max: 1000, currency: 'USD', period: 'month' } }), profile).pass).toBe(false);
    expect(passesHardFilters(job({ salary: { min: 20000, max: 24000, currency: 'USD', period: 'year' } }), profile).pass).toBe(true);
  });
  it('accepts unknown salary', () => {
    expect(passesHardFilters(job({ salary: 'unknown' }), profile).pass).toBe(true);
  });
  it('rejects an on-site job outside Cali but accepts one in Cali (accent-insensitive)', () => {
    expect(passesHardFilters(job({ remote: false, location: 'Bogotá, Colombia' }), profile).pass).toBe(false);
    expect(passesHardFilters(job({ remote: false, location: 'CALI, Valle del Cauca' }), profile).pass).toBe(true);
  });
  it('lets a non-remote job with empty location through for scoring', () => {
    expect(passesHardFilters(job({ remote: false, location: '' }), profile).pass).toBe(true);
  });
  it('rejects remote jobs when remote is not an accepted modality', () => {
    const p = { ...profile, rules: { ...profile.rules, modalities: ['onsite' as const] } };
    expect(passesHardFilters(job({ remote: true }), p).pass).toBe(false);
  });

  it.each(['Colombia', 'LATAM', 'Latin America', 'Anywhere', 'Hybrid', 'Valle del Cauca', 'Americas'])(
    'lets the generic non-remote location "%s" through for scoring',
    (location) => {
      expect(passesHardFilters(job({ remote: false, location }), profile).pass).toBe(true);
    },
  );
  it('still rejects clearly other places', () => {
    expect(passesHardFilters(job({ remote: false, location: 'United States' }), profile).pass).toBe(false);
    expect(passesHardFilters(job({ remote: false, location: 'Bogotá, Colombia' }), profile).pass).toBe(false);
  });
});
