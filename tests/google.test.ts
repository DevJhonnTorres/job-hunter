import { describe, it, expect, afterEach } from 'vitest';
import { getAuthClient } from '../src/google.js';

describe('getAuthClient', () => {
  afterEach(() => {
    delete process.env.GOOGLE_TOKEN_JSON;
  });
  it('reads the token from GOOGLE_TOKEN_JSON when set (no token.json needed)', async () => {
    process.env.GOOGLE_CLIENT_ID = 'id';
    process.env.GOOGLE_CLIENT_SECRET = 'secret';
    process.env.GOOGLE_TOKEN_JSON = '{"refresh_token":"r-123"}';
    const client = await getAuthClient('does-not-exist.json');
    expect(client.credentials.refresh_token).toBe('r-123');
  });
  it('fails with a clear message when neither env nor file exist', async () => {
    process.env.GOOGLE_CLIENT_ID = 'id';
    process.env.GOOGLE_CLIENT_SECRET = 'secret';
    await expect(getAuthClient('does-not-exist.json')).rejects.toThrow(/npm run authorize/);
  });
});
