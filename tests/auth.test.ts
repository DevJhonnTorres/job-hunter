import { describe, it, expect } from 'vitest';
import { isAuthorized } from '../src/auth.js';

describe('isAuthorized', () => {
  it('accepts the exact bearer secret', () => {
    expect(isAuthorized('Bearer s3cret', 's3cret')).toBe(true);
  });
  it('rejects a wrong or missing header', () => {
    expect(isAuthorized('Bearer nope', 's3cret')).toBe(false);
    expect(isAuthorized(null, 's3cret')).toBe(false);
    expect(isAuthorized('s3cret', 's3cret')).toBe(false);
  });
  it('rejects everything when no secret is configured', () => {
    expect(isAuthorized('Bearer ', '')).toBe(false);
    expect(isAuthorized('Bearer undefined', undefined)).toBe(false);
  });
});
