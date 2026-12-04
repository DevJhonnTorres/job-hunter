import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { stripHtml } from './http.js';
import type { Job, Profile, Score } from './types.js';

const MAX_DESCRIPTION = 8000;

const replySchema = z.object({
  score: z.number().int().min(0).max(100),
  reasons: z.array(z.string()).min(1).max(4),
});

function buildPrompt(job: Job, profile: Profile): string {
  const projects = profile.projects
    .map((p) => `- ${p.name} (${p.stack.join(', ')}): ${p.description}`)
    .join('\n');
  return [
    'You rate how well a job offer fits a candidate, from 0 (no fit) to 100 (excellent fit).',
    'Base your judgment only on the facts in the candidate profile below. Never assume skills or experience that are not listed.',
    'Reply with JSON only, no other text: {"score": <integer 0-100>, "reasons": [<1 to 4 short strings>]}.',
    '',
    '## Candidate',
    profile.summary,
    `Skills: ${profile.skills.join(', ')}`,
    'Projects:',
    projects,
    `Based in ${profile.rules.city}, Colombia.`,
    '',
    '## Job offer',
    `Title: ${job.title}`,
    `Company: ${job.company}`,
    `Location: ${job.location || 'not stated'}${job.remote ? ' (remote)' : ''}`,
    `Salary: ${job.salary === 'unknown' ? 'not stated' : JSON.stringify(job.salary)}`,
    'Description:',
    stripHtml(job.description, MAX_DESCRIPTION),
  ].join('\n');
}

function parseReply(text: string): z.infer<typeof replySchema> {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return replySchema.parse(JSON.parse(cleaned));
}

export async function scoreJob(
  job: Job,
  profile: Profile,
  client: Pick<Anthropic, 'messages'>,
  model: string = process.env.SCORING_MODEL ?? 'claude-sonnet-5-5',
): Promise<Score> {
  try {
    const res = await client.messages.create({
      model,
      max_tokens: 400,
      messages: [{ role: 'user', content: buildPrompt(job, profile) }],
    });
    const block = res.content.find((b) => b.type === 'text');
    const text = block && block.type === 'text' ? block.text : '';
    const { score, reasons } = parseReply(text);
    return { jobId: job.id, score, reasons, status: 'ok' };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { jobId: job.id, score: 0, reasons: [`score_error: ${message}`], status: 'score_error' };
  }
}
