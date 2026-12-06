import { parseCorsOrigins } from './cors';
import { validateEnv } from './validation';

const valid = {
  DATABASE_URL: 'postgresql://user:pass@host/db',
  JWT_SECRET: 'x'.repeat(32),
};

describe('validateEnv', () => {
  it('accepts a minimal valid configuration and returns it unchanged', () => {
    expect(validateEnv(valid)).toBe(valid);
  });

  it('reports every missing required variable at once', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL is required[\s\S]*JWT_SECRET is required/);
  });

  it('rejects a JWT secret shorter than 32 characters', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'short' })).toThrow(
      /JWT_SECRET must be at least 32 characters/,
    );
  });

  it.each(['abc', '0', '-5', '1.5'])('rejects PORT=%s', (port) => {
    expect(() => validateEnv({ ...valid, PORT: port })).toThrow(/PORT must be a positive integer/);
  });

  it('rejects an invalid token lifetime', () => {
    expect(() => validateEnv({ ...valid, JWT_EXPIRES_IN_SECONDS: 'soon' })).toThrow(
      /JWT_EXPIRES_IN_SECONDS must be a positive integer/,
    );
  });

  it('accepts valid CORS origins and rejects malformed ones', () => {
    expect(() =>
      validateEnv({ ...valid, CORS_ORIGINS: 'http://localhost:5173, https://app.efoy.et' }),
    ).not.toThrow();
    expect(() => validateEnv({ ...valid, CORS_ORIGINS: 'not a url' })).toThrow(
      /CORS_ORIGINS contains an invalid URL/,
    );
  });
});

describe('parseCorsOrigins', () => {
  it('splits, trims and removes trailing slashes', () => {
    expect(parseCorsOrigins(' http://a.com/ , https://b.com ')).toEqual([
      'http://a.com',
      'https://b.com',
    ]);
  });

  it.each([undefined, '', ' , '])('returns an empty list for %j', (value) => {
    expect(parseCorsOrigins(value)).toEqual([]);
  });
});
