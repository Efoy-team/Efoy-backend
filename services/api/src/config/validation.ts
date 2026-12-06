import { parseCorsOrigins } from './cors';

/**
 * Runs once at startup (ConfigModule `validate`). A bad or missing value stops the
 * app with a clear message instead of failing later on the first request.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const errors: string[] = [];
  const text = (key: string): string => {
    const value = config[key];
    return typeof value === 'string' ? value.trim() : '';
  };

  if (!text('DATABASE_URL')) errors.push('DATABASE_URL is required');

  const jwtSecret = text('JWT_SECRET');
  if (!jwtSecret) errors.push('JWT_SECRET is required');
  else if (jwtSecret.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters');
  }

  for (const key of ['PORT', 'JWT_EXPIRES_IN_SECONDS']) {
    const value = text(key);
    if (value && !(Number.isInteger(Number(value)) && Number(value) > 0)) {
      errors.push(`${key} must be a positive integer`);
    }
  }

  for (const origin of parseCorsOrigins(text('CORS_ORIGINS'))) {
    try {
      new URL(origin);
    } catch {
      errors.push(`CORS_ORIGINS contains an invalid URL: "${origin}"`);
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join('\n- ')}`,
    );
  }
  return config;
}
