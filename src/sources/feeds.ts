import { XMLParser } from 'fast-xml-parser';
import { getJson, getText, stripHtml } from '../http.js';
import type { Job, Salary } from '../types.js';

type RemoteOkItem = {
  id?: string;
  company?: string;
  position?: string;
  description?: string;
  location?: string;
  salary_min?: number;
  salary_max?: number;
  url?: string;
};

export async function fetchRemoteOk(fetchFn: typeof fetch = fetch): Promise<Job[]> {
  const data = await getJson('https://remoteok.com/api', fetchFn);
  if (!Array.isArray(data)) return [];
  return (data as RemoteOkItem[])
    .filter((j) => j.id && j.position)
    .map((j) => {
      const salary: Salary =
        j.salary_min && j.salary_max
          ? { min: j.salary_min, max: j.salary_max, currency: 'USD', period: 'year' }
          : 'unknown';
      return {
        id: `remoteok:${j.id}`,
        source: 'remoteok',
        title: j.position!,
        company: j.company ?? '',
        location: j.location ?? '',
        remote: true,
        url: j.url ?? '',
        description: stripHtml(j.description ?? ''),
        salary,
        language: 'unknown',
      };
    });
}

type WwrItem = { title?: string; region?: string; description?: string; link?: string; guid?: string };

export async function fetchWeWorkRemotely(fetchFn: typeof fetch = fetch): Promise<Job[]> {
  const xml = await getText(
    'https://weworkremotely.com/categories/remote-programming-jobs.rss',
    fetchFn,
  );
  if (!xml) return [];
  let items: WwrItem[];
  try {
    const parsed = new XMLParser().parse(xml);
    const raw = parsed?.rss?.channel?.item;
    items = raw ? (Array.isArray(raw) ? raw : [raw]) : [];
  } catch {
    return [];
  }
  return items
    .filter((i) => i.title && i.link)
    .map((i) => {
      const [company, ...rest] = String(i.title).split(': ');
      const hasCompany = rest.length > 0;
      return {
        id: `wwr:${i.guid ?? i.link}`,
        source: 'wwr',
        title: hasCompany ? rest.join(': ') : String(i.title),
        company: hasCompany ? company! : '',
        location: i.region ?? '',
        remote: true,
        url: String(i.link),
        description: stripHtml(String(i.description ?? '')),
        salary: 'unknown',
        language: 'unknown',
      };
    });
}
