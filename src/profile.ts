import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { z } from 'zod';
import type { Profile } from './types.js';

const schema = z.object({
  summary: z.string(),
  skills: z.array(z.string()),
  projects: z.array(
    z.object({ name: z.string(), stack: z.array(z.string()), description: z.string() }),
  ),
  rules: z.object({
    minSalary: z.object({ COP: z.number(), USD: z.number() }),
    scoreThreshold: z.number().min(0).max(100),
    modalities: z.array(z.enum(['remote', 'hybrid', 'onsite'])),
    city: z.string(),
  }),
});

export function parseProfile(text: string, label: string): Profile {
  const result = schema.safeParse(parse(text));
  if (!result.success) {
    const fields = result.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid profile ${label}: ${fields}`);
  }
  return result.data;
}

export function loadProfile(path: string): Profile {
  return parseProfile(readFileSync(path, 'utf8'), path);
}
