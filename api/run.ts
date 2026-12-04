import { isAuthorized } from '../src/auth.js';
import { runJobHunter } from '../src/main.js';

export const maxDuration = 300;

export async function GET(request: Request): Promise<Response> {
  if (!isAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  try {
    const summary = await runJobHunter({ maxScore: Number(process.env.MAX_SCORE_PER_RUN) || 40 });
    return Response.json(summary, { status: summary.errors.length > 0 ? 207 : 200 });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
