import { getJson, looksRemote, stripHtml } from '../http.js';
import type { Job } from '../types.js';

type GhJob = {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string };
  company_name?: string;
  content?: string;
};

export async function fetchGreenhouse(board: string, fetchFn: typeof fetch = fetch): Promise<Job[]> {
  const data = (await getJson(
    `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`,
    fetchFn,
  )) as { jobs?: GhJob[] } | null;
  if (!data || !Array.isArray(data.jobs)) return [];
  return data.jobs.map((j) => {
    const location = j.location?.name ?? '';
    return {
      id: `greenhouse:${j.id}`,
      source: 'greenhouse',
      title: j.title,
      company: j.company_name ?? board,
      location,
      remote: looksRemote(location, j.title),
      url: j.absolute_url,
      description: stripHtml(j.content ?? ''),
      salary: 'unknown',
      language: 'unknown',
    };
  });
}
