// A whole back end on this computer: real Postgres 17 with every migration, sign-in tokens, and the server. With
// POSTGREST_BIN it also starts PostgREST, the API of Supabase that the app used before, to compare the two.
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Check } from 'typebox/value';
import EmbeddedPostgres from 'embedded-postgres';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import pg from 'pg';
import { contract, Problem, REFUSALS } from '../api/contract.ts';
import type { DeleteAccount } from '../src/account/deletion.ts';
import { buildApp, type Parts } from '../src/app.ts';
import { authenticator } from '../src/auth.ts';
import { openDatabase } from '../src/database.ts';
import { migrate, readMigrations } from '../src/migrate.ts';

export const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
const AUTH = 'https://auth.test';

/** What Supabase gives a project: roles, sign-in, storage, open default privileges and a stand-in for pg_cron. */
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create role authenticator login noinherit password 'test'; grant anon, authenticated to authenticator;
  create schema auth; create schema storage; create schema cron;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, unique (bucket_id, name));
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create table cron.job (jobid bigint generated always as identity, jobname text, command text);
  create function cron.schedule(text, text, text) returns bigint language sql as $$ insert into cron.job (jobname, command) values ($1, $3) returning jobid $$;
  create function cron.unschedule(bigint) returns boolean language sql as $$ delete from cron.job where jobid = $1 returning true $$;
  grant usage on schema auth, storage, public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  insert into auth.users values ('${A}', 'a@example.com', '{"full_name":"Ana"}'), ('${B}', 'b@example.com', '{}');`;

const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer();
  probe.on('error', reject).listen(0, '127.0.0.1', () => {
    const { port } = probe.address() as { port: number };
    probe.close(() => resolve(port));
  });
});

const { privateKey, publicKey } = await generateKeyPair('ES256', { extractable: true });
const jwks = { keys: [{ ...await exportJWK(publicKey), kid: 'test', alg: 'ES256', use: 'sig' }] };

export function token(user: string, change: Record<string, unknown> = {}, key = privateKey) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ sub: user, role: 'authenticated', aud: 'authenticated', iss: `${AUTH}/auth/v1`, iat: now, exp: now + 3600, ...change })
    .setProtectedHeader({ alg: 'ES256', kid: 'test' }).sign(key);
}

const routes = Object.entries(contract).map(([name, { answer }]) => ({ pattern: new RegExp(`^${name.replace(/:\w+/g, '[^/]+')}$`), answer }));
/** Every answer that a test gets has the shape written in api/contract.ts. */
function asPromised(method: string, path: string, status: number, body: unknown) {
  const route = routes.find(({ pattern }) => pattern.test(`${method} ${path.split('?')[0]}`));
  if (status >= 400) return assert.ok(status in REFUSALS && Check(Problem, body), `${method} ${path}: ${JSON.stringify(body)}`);
  assert.ok(route, `${method} ${path} is not in the contract`);
  if (route.answer) assert.ok(Check(route.answer, body), `${method} ${path}: ${JSON.stringify(body).slice(0, 300)}`); else assert.deepEqual([status, body], [204, null]);
}

export type Answer = { status: number; body: any; headers: Headers };
export type Stack = Awaited<ReturnType<typeof startStack>>;

export async function startStack(options: { deleteAccount?: DeleteAccount; limits?: Parts['limits']; logger?: Parts['logger'] } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'within-pg-'));
  const port = await freePort();
  const postgres = new EmbeddedPostgres({ databaseDir: join(directory, 'data'), user: 'postgres', password: 'test', port, persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => undefined, onError: () => undefined });
  await postgres.initialise();
  await postgres.start();
  const urlFor = (role: string) => `postgres://${role}:test@127.0.0.1:${port}/postgres`;
  const admin = new pg.Pool({ connectionString: urlFor('postgres'), max: 4 });
  admin.on('error', () => undefined);
  await admin.query(SUPABASE);
  const migrations = readMigrations().map(migration => ({ ...migration, sql: migration.sql.replace('create extension if not exists pg_cron;', '') }));
  const owner = new pg.Client({ connectionString: urlFor('postgres') });
  await owner.connect();
  await migrate(owner, migrations, true);
  await owner.end();
  await admin.query("alter role within_api password 'test'");

  const app = await buildApp({
    database: openDatabase({ url: urlFor('within_api'), poolMax: 8 }),
    authenticate: authenticator(AUTH, createLocalJWKSet(jwks)),
    deleteAccount: options.deleteAccount ?? null,
    // The tests ask far more at the same time than a person does.
    limits: { atOnce: 1000, ...options.limits },
    ...(options.logger ? { logger: options.logger } : {}),
  });
  const url = await app.listen({ host: '127.0.0.1', port: 0 });

  let postgrest: ChildProcess | null = null, postgrestUrl = '';
  if (process.env.POSTGREST_BIN) {
    const restPort = await freePort();
    postgrestUrl = `http://127.0.0.1:${restPort}`;
    const child = postgrest = spawn(process.env.POSTGREST_BIN, [], { stdio: 'ignore', env: { ...process.env,
      PGRST_DB_URI: urlFor('authenticator'), PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_SERVER_PORT: String(restPort),
      PGRST_SERVER_HOST: '127.0.0.1', PGRST_JWT_SECRET: JSON.stringify(jwks), PGRST_JWT_AUD: 'authenticated', PGRST_DB_MAX_ROWS: '1000' } });
    for (let i = 0; ; i++) {
      if (await fetch(postgrestUrl).then(answer => answer.status < 500, () => false)) break;
      if (i > 100 || child.exitCode !== null) throw new Error('PostgREST did not start');
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  return {
    app, admin, url, urlFor, jwks, postgrestUrl, migrations,
    async call(user: string | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Answer> {
      const answer = await fetch(url + path, { method, headers: {
        ...(user ? { authorization: `Bearer ${await token(user)}` } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
      ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) });
      const text = await answer.text(), read = text ? JSON.parse(text) : null;
      asPromised(method, path, answer.status, read);
      return { status: answer.status, body: read, headers: answer.headers };
    },
    async clear() {
      await admin.query('truncate public.within_wellness, public.within_activities, public.within_activity_settings, public.within_wellness_purges, public.client_diagnostics, public.within_cycle_invites, public.within_cycle_shares, public.within_cycle_code_attempts');
    },
    async stop() {
      postgrest?.kill();
      await app.close();
      await admin.end();
      await postgres.stop();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

export const uuid = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
export const record = (owner: string, id: string, updatedAt: number, kind = 'water', data: unknown = {}, deletedAt: number | null = null) =>
  ({ id, owner, kind, version: 1, updatedAt, deletedAt, data });
export const workout = (owner: string, id: string, updatedAt: number, more: Record<string, unknown> = {}) =>
  ({ id, owner, status: 'completed', sport: 'run', pointCount: 0, deletedAt: null, updatedAt, ...more });
export const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
