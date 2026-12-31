// Applies the SQL files of database/migrations that this database does not have yet, oldest first.
//   npm run migrate -- --list   shows what is missing and changes nothing
//   npm run migrate             applies it
// Needs MIGRATION_DATABASE_URL, the owner of the database, which the server itself never uses. What was applied is noted
// where the Supabase tools note it, so both can be used.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { certificate, databaseTls, databaseUrl } from './config.ts';

const folder = new URL('../database/migrations/', import.meta.url);

type Migration = { version: string; name: string; sql: string };

export function readMigrations(from: URL = folder): Migration[] {
  return readdirSync(from).filter(file => file.endsWith('.sql')).sort().map(file => {
    const parts = /^(\d{14})_(\w+)\.sql$/.exec(file);
    if (!parts) throw new Error(`${file} is not named like 20270101120000_what_it_does.sql`);
    const sql = readFileSync(new URL(file, from), 'utf8');
    if (!/^begin;$/m.test(sql) || !/^commit;\s*$/m.test(sql.slice(sql.lastIndexOf('commit;')))) throw new Error(`${file} must be one transaction: begin; … commit;`);
    return { version: parts[1]!, name: parts[2]!, sql };
  });
}

/** Returns the migrations that were missing. With `apply` false they are only listed. */
export async function migrate(client: pg.Client, migrations: Migration[], apply: boolean, say: (line: string) => void = () => undefined) {
  // Two of these at once would apply the same file twice.
  await client.query("select pg_advisory_lock(hashtext('within-migrations'))");
  try {
    const { rows: [table] } = await client.query("select to_regclass('supabase_migrations.schema_migrations') is not null as there");
    const done = new Set<string>(table.there ? (await client.query('select version from supabase_migrations.schema_migrations')).rows.map(row => row.version) : []);
    const missing = migrations.filter(migration => !done.has(migration.version));
    for (const { version, name, sql } of missing) {
      say(`${apply ? 'applying' : 'missing'} ${version} ${name}`);
      if (!apply) continue;
      const end = sql.lastIndexOf('commit;');
      const note = `create schema if not exists supabase_migrations;
        create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
        insert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${name}');`;
      // Noted in the same transaction: it is applied and noted, or neither.
      try { await client.query(`${sql.slice(0, end)}\n${note}\ncommit;`); } catch (error) { await client.query('rollback'); throw error; }
    }
    return missing;
  } finally {
    await client.query("select pg_advisory_unlock(hashtext('within-migrations'))");
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const url = databaseUrl('MIGRATION_DATABASE_URL', process.env.MIGRATION_DATABASE_URL?.trim() ?? '');
  const client = new pg.Client({ connectionString: url, ssl: databaseTls(url, certificate(process.env)) });
  await client.connect();
  try {
    const missing = await migrate(client, readMigrations(), !process.argv.includes('--list'), line => console.log(line));
    if (!missing.length) console.log('nothing is missing');
  } finally {
    await client.end();
  }
}
