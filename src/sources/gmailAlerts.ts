import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import { stripHtml } from '../http.js';
import type { Job } from '../types.js';

type Provider = { source: string; sender: RegExp; href: RegExp };

const PROVIDERS: Provider[] = [
  { source: 'linkedin-alert', sender: /linkedin\.com/i, href: /linkedin\.com\/(comm\/)?jobs\/view\/\d+/i },
  {
    source: 'computrabajo-alert',
    sender: /computrabajo\.com/i,
    href: /computrabajo\.com\/ofertas-de-trabajo\/oferta-de-trabajo/i,
  },
  { source: 'elempleo-alert', sender: /elempleo\.com/i, href: /elempleo\.com\/.+\/ofertas-trabajo\/.+-\d+/i },
];

const ANCHOR = /<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;

function canonical(href: string): string | null {
  try {
    const u = new URL(href.replace(/&amp;/g, '&'));
    return u.origin + u.pathname;
  } catch {
    return null;
  }
}

function firstTextLine(htmlSegment: string): string {
  const line = htmlSegment
    .replace(/<[^>]*>/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l !== '');
  return stripHtml(line ?? '', 300);
}

export function parseAlertEmail(from: string, html: string): Job[] {
  const provider = PROVIDERS.find((p) => p.sender.test(from));
  if (!provider) return [];
  const anchors = [...html.matchAll(ANCHOR)];
  const jobs = new Map<string, Job>();
  anchors.forEach((m, i) => {
    const [whole, href, anchorText] = m;
    if (!href || !provider.href.test(href)) return;
    const url = canonical(href);
    const title = stripHtml(anchorText ?? '', 200);
    if (!url || !title) return;
    const id = `${provider.source}:${url}`;
    if (jobs.has(id)) return;
    const afterAnchor = m.index! + whole!.length;
    const nextStart = anchors[i + 1]?.index ?? html.length;
    const detail = firstTextLine(html.slice(afterAnchor, nextStart));
    const sep = detail.match(/\s·\s|\s-\s/);
    const company = sep ? detail.slice(0, sep.index).trim() : detail;
    const location = sep ? detail.slice(sep.index! + sep[0].length).trim() : '';
    jobs.set(id, {
      id,
      source: provider.source,
      title,
      company,
      location,
      remote: /remote|remoto/i.test(`${title} ${location}`),
      url,
      description: '',
      salary: 'unknown',
      language: 'unknown',
    });
  });
  return [...jobs.values()];
}

type Part = { mimeType?: string | null; body?: { data?: string | null } | null; parts?: Part[] | null };

function findHtml(part: Part | undefined): string {
  if (!part) return '';
  if (part.mimeType === 'text/html' && part.body?.data) {
    return Buffer.from(part.body.data, 'base64url').toString('utf8');
  }
  for (const p of part.parts ?? []) {
    const found = findHtml(p);
    if (found) return found;
  }
  return '';
}

export async function fetchGmailAlerts(auth: OAuth2Client, sinceDays = 2): Promise<Job[]> {
  const gmail = google.gmail({ version: 'v1', auth });
  const q = `from:(linkedin.com OR computrabajo.com OR elempleo.com) newer_than:${sinceDays}d`;
  const list = await gmail.users.messages.list({ userId: 'me', q, maxResults: 50 });
  const jobs: Job[] = [];
  for (const { id } of list.data.messages ?? []) {
    if (!id) continue;
    const msg = await gmail.users.messages.get({ userId: 'me', id, format: 'full' });
    const from = msg.data.payload?.headers?.find((h) => h.name?.toLowerCase() === 'from')?.value ?? '';
    jobs.push(...parseAlertEmail(from, findHtml(msg.data.payload as Part)));
  }
  return jobs;
}
