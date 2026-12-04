import { existsSync, readFileSync } from 'node:fs';
import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';

export const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
];

export function newOAuthClient(redirectUri = 'http://localhost:53682'): OAuth2Client {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) throw new Error('Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET');
  return new google.auth.OAuth2(id, secret, redirectUri);
}

export async function getAuthClient(tokenPath = 'token.json'): Promise<OAuth2Client> {
  const fromEnv = process.env.GOOGLE_TOKEN_JSON;
  if (!fromEnv && !existsSync(tokenPath)) {
    throw new Error(`Missing ${tokenPath}. Run "npm run authorize" once to grant Gmail and Sheets access.`);
  }
  const client = newOAuthClient();
  client.setCredentials(JSON.parse(fromEnv ?? readFileSync(tokenPath, 'utf8')));
  return client;
}
