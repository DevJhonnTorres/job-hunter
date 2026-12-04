import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { newOAuthClient, SCOPES } from './google.js';

const PORT = 53682;

async function main(): Promise<void> {
  const client = newOAuthClient(`http://localhost:${PORT}`);
  const url = client.generateAuthUrl({ access_type: 'offline', prompt: 'consent', scope: SCOPES });
  console.log(`Open this URL in your browser and approve access:\n\n${url}\n`);

  const code = await new Promise<string>((resolve, reject) => {
    const server = createServer((req, res) => {
      const code = new URL(req.url ?? '/', `http://localhost:${PORT}`).searchParams.get('code');
      res.end(code ? 'Authorized. You can close this tab.' : 'Missing code.');
      server.close();
      code ? resolve(code) : reject(new Error('No authorization code received'));
    });
    server.listen(PORT);
  });

  const { tokens } = await client.getToken(code);
  writeFileSync('token.json', JSON.stringify(tokens), { mode: 0o600 });
  console.log('Saved token.json (git-ignored).');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
