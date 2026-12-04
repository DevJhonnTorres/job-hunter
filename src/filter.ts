import type { Job, Profile } from './types.js';

export function monthlySalary(job: Job): { amount: number; currency: 'COP' | 'USD' } | 'unknown' {
  if (job.salary === 'unknown') return 'unknown';
  const amount = job.salary.period === 'year' ? job.salary.max / 12 : job.salary.max;
  return { amount, currency: job.salary.currency };
}

function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

const GENERIC_LOCATION =
  /^(colombia|latam|latin america|south america|americas|anywhere|worldwide|global|hybrid|hibrido|valle del cauca)$/;

export function passesHardFilters(job: Job, profile: Profile): { pass: boolean; reason?: string } {
  const { minSalary, modalities, city } = profile.rules;

  const salary = monthlySalary(job);
  if (salary !== 'unknown') {
    const floor = minSalary[salary.currency];
    if (salary.amount < floor) {
      return {
        pass: false,
        reason: `salary below minimum (${Math.round(salary.amount)} < ${floor} ${salary.currency}/month)`,
      };
    }
  }

  if (job.remote) {
    return modalities.includes('remote') ? { pass: true } : { pass: false, reason: 'remote not accepted' };
  }
  if (!modalities.includes('onsite') && !modalities.includes('hybrid')) {
    return { pass: false, reason: 'on-site/hybrid not accepted' };
  }
  if (job.location.trim() === '') return { pass: true };
  const folded = fold(job.location).replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (folded.includes(fold(city)) || GENERIC_LOCATION.test(folded)) return { pass: true };
  return { pass: false, reason: `on-site outside ${city} (${job.location})` };
}
