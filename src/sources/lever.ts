import { getJson, looksRemote } from '../http.js';
import type { Job } from '../types.js';

type LeverPosting = {
  id: string;
  text: string;
  hostedUrl: string;
  workplaceType?: string;
  categories?: { location?: string };
  descriptionPlain?: string;
};

export async function fetchLever(company: string, fetchFn: typeof fetch = fetch): Promise<Job[]> {
  const data = await getJson(`https://api.lever.co/v0/postings/${company}?mode=json`, fetchFn);
  if (!Array.isArray(data)) return [];
  return (data as LeverPosting[]).map((p) => {
    const location = p.categories?.location ?? '';
    return {
      id: `lever:${p.id}`,
      source: 'lever',
      title: p.text,
      company,
      location,
      remote: p.workplaceType === 'remote' || looksRemote(location, p.text),
      url: p.hostedUrl,
      description: (p.descriptionPlain ?? '').slice(0, 6000),
      salary: 'unknown',
      language: 'unknown',
    };
  });
}
