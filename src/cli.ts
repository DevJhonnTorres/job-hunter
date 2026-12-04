import { runJobHunter } from './main.js';

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  const summary = await runJobHunter({ dryRun });
  console.log(
    `${dryRun ? '[dry-run] ' : ''}collected=${summary.collected} afterFilters=${summary.afterFilters} queued=${summary.queued}`,
  );
  for (const e of summary.errors) console.error(`error: ${e}`);
  if (summary.errors.length > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
