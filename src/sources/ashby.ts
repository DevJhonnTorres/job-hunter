import { getJson, looksRemote, stripHtml } from '../http.js';
import type { Job } from '../types.js';

type AshbyJob = {
  id: string;
  title: string;
  location?: string;
  isRemote?: boolean;
  jobUrl: string;
  descriptionHtml?: string;
  descriptionPlain?: string;
};

export async function fetchAshby(board: string, fetchFn: typeof fetch = fetch): Promise<Job[]> {
  const data = (await getJson(
    `https://api.ashbyhq.com/posting-api/job-board/${board}`,
    fetchFn,
  )) as { jobs?: AshbyJob[] } | null;
  if (!data || !Array.isArray(data.jobs)) return [];
  return data.jobs.map((j) => {
    const location = j.location ?? '';
    return {
      id: `ashby:${j.id}`,
      source: 'ashby',
      title: j.title,
      company: board,
      location,
      remote: j.isRemote === true || looksRemote(location),
      url: j.jobUrl,
      description: j.descriptionHtml ? stripHtml(j.descriptionHtml) : (j.descriptionPlain ?? '').slice(0, 6000),
      salary: 'unknown',
      language: 'unknown',
    };
  });
}
