import { validateEnv } from './env.validation';

const baseValid = {
  NODE_ENV: 'test',
  PORT: '3000',
  POSTGRES_HOST: 'db',
  POSTGRES_PORT: '5432',
  POSTGRES_USER: 'u',
  POSTGRES_PASSWORD: 'p',
  POSTGRES_DB: 'd',
  REDIS_HOST: 'redis',
  REDIS_PORT: '6379',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
};

describe('validateEnv', () => {
  it('passes with minimal valid configuration', () => {
    const out = validateEnv(baseValid);
    expect(out.PORT).toBe(3000);
    expect(out.POSTGRES_PORT).toBe(5432);
  });

  it('rejects short JWT secrets', () => {
    expect(() =>
      validateEnv({ ...baseValid, JWT_ACCESS_SECRET: 'short' }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects missing required vars', () => {
    const partial = { ...baseValid } as Record<string, unknown>;
    delete partial.POSTGRES_HOST;
    expect(() => validateEnv(partial)).toThrow(/POSTGRES_HOST/);
  });

  it('rejects invalid NODE_ENV', () => {
    expect(() => validateEnv({ ...baseValid, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });
});
