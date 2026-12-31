import type { AppleConfig } from './account/apple.ts';
import { appleConfig } from './account/apple.ts';

type Config = {
  host: string;
  port: number;
  logLevel: string;
  /** How many proxies stand in front, so that limits per address see the real one. */
  trustProxy: number;
  database: { url: string; ca?: string; poolMax: number };
  /** Where people sign in: it issues the tokens this server checks. */
  authUrl: string;
  /** Only needed to delete accounts. Without it that route answers 503 and the rest works. */
  adminKey?: string;
  apple: AppleConfig | null;
};

type Env = Record<string, string | undefined>;

function integer(env: Env, name: string, fallback: number, min: number, max: number) {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${name} must be a whole number from ${min} to ${max}`);
  return value;
}

/**
 * The address of a database, checked here because the error of Node would print it, password included. Options after `?`
 * are refused: `sslmode` there would silently win over the certificate check.
 */
export function databaseUrl(name: string, value: string) {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || !/^postgres(ql)?:$/.test(url.protocol) || !url.hostname || !url.username) throw new Error(`${name} must look like postgres://user:password@host:port/database (special characters in the password written as %XX)`);
  if (url.search) throw new Error(`${name} must not have options after "?"`);
  return value;
}

export const certificate = (env: Env) => env.DATABASE_CA_CERT?.replace(/\\n/g, '\n').trim();

/** Always checked outside this computer. Supabase signs with its own authority, given in `ca`. */
export function databaseTls(url: string, ca: string | undefined) {
  return /^(localhost|127\.0\.0\.1)$/.test(new URL(url).hostname) ? false : { rejectUnauthorized: true, ...(ca ? { ca } : {}) };
}

/** Reads the settings once, at start: a missing one stops the server instead of failing later in front of someone. */
export function readConfig(env: Env): Config {
  const need = (name: string) => {
    const value = env[name]?.trim();
    if (!value) throw new Error(`${name} is missing`);
    return value;
  };
  const authUrl = need('SUPABASE_URL').replace(/\/+$/, '');
  if (!/^https:\/\//.test(authUrl) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(authUrl)) throw new Error('SUPABASE_URL must use https');
  const ca = certificate(env);
  const adminKey = env.SUPABASE_SECRET_KEY?.trim();
  return {
    host: env.HOST?.trim() || '0.0.0.0',
    port: integer(env, 'PORT', 3000, 0, 65535),
    logLevel: env.LOG_LEVEL?.trim() || 'info',
    trustProxy: integer(env, 'TRUST_PROXY', 0, 0, 10),
    database: { url: databaseUrl('DATABASE_URL', need('DATABASE_URL')), poolMax: integer(env, 'DATABASE_POOL_MAX', 20, 1, 50), ...(ca ? { ca } : {}) },
    authUrl,
    ...(adminKey ? { adminKey } : {}),
    apple: appleConfig(name => env[name]),
  };
}
