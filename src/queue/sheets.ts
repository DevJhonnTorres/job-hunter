import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import type { Job, Score } from '../types.js';

export type SheetsClient = {
  spreadsheets: {
    values: {
      get(params: { spreadsheetId: string; range: string }): Promise<{ data: { values?: string[][] | null } }>;
      append(params: {
        spreadsheetId: string;
        range: string;
        valueInputOption: string;
        requestBody: { values: string[][] };
      }): Promise<unknown>;
    };
  };
};

export const QUEUE_RANGE = 'Cola!A:L';
export const SEEN_RANGE = 'Vistas!A:A';

export function sheetsClient(auth: OAuth2Client): SheetsClient {
  return google.sheets({ version: 'v4', auth }) as unknown as SheetsClient;
}

function salaryCell(job: Job): string {
  if (job.salary === 'unknown') return '';
  return `${job.salary.min}-${job.salary.max} ${job.salary.currency}/${job.salary.period}`;
}

export async function readSeenIds(sheets: SheetsClient, spreadsheetId: string): Promise<Set<string>> {
  const seen = new Set<string>();
  for (const range of ['Cola!A:A', SEEN_RANGE]) {
    const res = await sheets.spreadsheets.values.get({ spreadsheetId, range });
    for (const row of res.data.values ?? []) {
      const id = row[0];
      if (id && id !== 'id') seen.add(id);
    }
  }
  return seen;
}

export async function appendJobs(
  sheets: SheetsClient,
  spreadsheetId: string,
  rows: { job: Job; score: Score }[],
): Promise<void> {
  if (rows.length === 0) return;
  const date = new Date().toISOString().slice(0, 10);
  const values = rows.map(({ job, score }) => [
    job.id,
    date,
    job.source,
    job.title,
    job.company,
    job.location,
    job.remote ? 'sí' : 'no',
    salaryCell(job),
    String(score.score),
    score.reasons.join(' | '),
    job.url,
    'pendiente',
  ]);
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: QUEUE_RANGE,
    valueInputOption: 'RAW',
    requestBody: { values },
  });
}

export async function appendSeen(sheets: SheetsClient, spreadsheetId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: SEEN_RANGE,
    valueInputOption: 'RAW',
    requestBody: { values: ids.map((id) => [id]) },
  });
}
