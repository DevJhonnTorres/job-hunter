const ENTITIES: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
  '&amp;': '&',
};

function decode(s: string): string {
  return s.replace(/&(lt|gt|quot|#39|nbsp|amp);/g, (m) => ENTITIES[m] ?? m);
}

export function stripHtml(html: string, maxChars = 6000): string {
  const text = decode(decode(html).replace(/<[^>]*>/g, ' '));
  return text.replace(/\s+/g, ' ').trim().slice(0, maxChars);
}

export async function getJson(url: string, fetchFn: typeof fetch = fetch): Promise<unknown | null> {
  try {
    const res = await fetchFn(url, { headers: { 'User-Agent': 'job-hunter/0.1' } });
    if (!res.ok) return null;
    return JSON.parse(await res.text());
  } catch {
    return null;
  }
}

export function looksRemote(...texts: (string | undefined)[]): boolean {
  return texts.some((t) => /remote|remoto/i.test(t ?? ''));
}

export async function getText(url: string, fetchFn: typeof fetch = fetch): Promise<string | null> {
  try {
    const res = await fetchFn(url, { headers: { 'User-Agent': 'job-hunter/0.1' } });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}
