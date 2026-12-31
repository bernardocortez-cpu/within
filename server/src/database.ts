import pg from 'pg';
import { databaseTls } from './config.ts';
import { ApiError } from './errors.ts';

export type Database = {
  /**
   * Runs one statement in a transaction, as this person: row level security applies to it. One that is `repeatable`, a
   * read or a record whose own date decides if it stays, does no harm when it arrives late or twice, so everything goes in
   * one trip. Without it the statement waits for the transaction to begin, and only what was answered in time is kept.
   */
  asUser<Row = Record<string, unknown>>(user: string, text: string, values?: unknown[], repeatable?: 'repeatable'): Promise<Row[]>;
  ping(): Promise<void>;
  close(): Promise<void>;
};

/** The transaction did not even begin. */
class NotStarted extends Error {}
/** What was asked had not been looked at yet. A role that lost its permission must not look like a record that was refused. */
const notStarted = (cause: unknown) => (cause as { code?: string }).code === '42501' ? new ApiError(503, 'database_role_not_allowed') : cause;
/**
 * Work that could not begin by then is given up. With the 8 seconds a statement may take, everything ends before the 20
 * seconds a phone waits: after that it sends the same again another way, and this one, arriving late, would undo what came next.
 * What is repeatable may end later, when the database takes long to answer.
 */
const BEGIN_WITHIN_MS = 10_000;
/**
 * Connections of one person at the same time. An account writes one thing at a time, and the others of its own would wait
 * with a connection in hand, so they wait here instead.
 */
const EACH = 2;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The server signs in as `within_api`, a role that can do nothing by itself. For each request it becomes `authenticated`
 * and says who is asking, exactly as Supabase's own API does, so a mistake here still cannot reach another person's rows.
 */
export function openDatabase(options: { url: string; ca?: string; poolMax: number; onError?: (error: Error) => void }): Database {
  const pool = new pg.Pool({
    connectionString: options.url,
    max: options.poolMax,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    // Above the statement timeout: only for a connection that went silent.
    query_timeout: 20_000,
    keepAlive: true,
    // Several statements can be on their way at once. The server only uses it for those of one transaction.
    pipeline: true,
    ssl: databaseTls(options.url, options.ca),
  });
  // A connection lost while idle must not stop the server: the pool opens another.
  pool.on('error', error => options.onError?.(error));
  // One lost while in use already fails its request. Without someone listening here too, it would end the whole program.
  pool.on('connect', client => { client.on('error', () => undefined); });

  let checking: Promise<void> | null = null;
  const people = new Map<string, { using: number; waiting: (() => void)[] }>();
  async function inTurn<T>(user: string, work: () => Promise<T>): Promise<T> {
    const person = people.get(user) ?? { using: 0, waiting: [] };
    people.set(user, person);
    if (person.using < EACH) person.using++;
    else await new Promise<void>(resolve => { person.waiting.push(resolve); });
    try { return await work(); } finally {
      const next = person.waiting.shift();
      if (next) next();
      else if (--person.using === 0) people.delete(user);
    }
  }

  return {
    async asUser<Row>(user: string, text: string, values?: unknown[], repeatable?: 'repeatable') {
      // It goes into the statement as text, so nothing but a UUID gets there.
      if (!UUID.test(user)) throw new Error('Not a user id');
      const started = Date.now();
      for (let tries = 1; ; tries++) {
        try { return await inTurn(user, () => once<Row>(user, { text, values: values ?? [] }, repeatable === 'repeatable', started)); } catch (error) {
          // Two phones waiting for each other: the database undid all of this one. Or the connection had died while idle,
          // which is only noticed when it is used: nothing had begun. Either way it can start again.
          const again = (error as { code?: string }).code === '40P01' || error instanceof NotStarted;
          if (!again || tries === 3 || Date.now() - started > BEGIN_WITHIN_MS) throw error instanceof NotStarted ? notStarted(error.cause) : error;
        }
      }
    },
    // Anyone can ask this, without a session or a limit: however many ask at the same time, the database is asked once.
    ping: () => checking ??= check().finally(() => { checking = null; }),
    async close() { await pool.end(); },
  };

  async function check() {
    // With the owner of the database everything would seem to work, but a mistake here could reach other people's rows.
    const { rows: [role] } = await pool.query('select rolsuper or rolbypassrls as strong from pg_roles where rolname = session_user');
    if (role?.strong !== false) throw new ApiError(503, 'database_role_too_strong', 'DATABASE_URL must use the role within_api');
  }

  async function once<Row>(user: string, statement: pg.QueryConfig, repeatable: boolean, started: number): Promise<Row[]> {
    if (Date.now() - started > BEGIN_WITHIN_MS) throw new ApiError(503, 'database_unreachable');
    const client = await pool.connect();
    let broken: Error | undefined;
    try {
      // Rows are dated when the transaction begins, and phones read again the last minute: it must end well before that.
      const begin = client.query({ query_timeout: 4_000, text: `begin; set local role authenticated; set local request.jwt.claims = '{"sub":"${user}","role":"authenticated"}';`
        + ` set local statement_timeout = '8s'; set local lock_timeout = '8s'; set local transaction_timeout = '30s'; set local timezone = 'UTC';` } as pg.QueryConfig)
        .catch((cause: Error) => { broken = cause; throw new NotStarted('', { cause }); });
      if (repeatable) {
        // If one fails the database refuses those behind it, and `commit` undoes everything. If not even the first one
        // got there, the others are nobody: `within_api` can do nothing without it.
        const [began, answer, commit] = await Promise.allSettled([begin, client.query(statement), client.query('commit')]);
        if (began.status === 'rejected') throw began.reason;
        if (commit.status === 'rejected') broken = commit.reason as Error;
        if (answer.status === 'rejected') throw answer.reason;
        if (commit.status === 'rejected') throw commit.reason;
        return answer.value.rows as Row[];
      }
      await begin;
      if (Date.now() - started > BEGIN_WITHIN_MS) throw new ApiError(503, 'database_unreachable');
      const { rows } = await client.query(statement);
      await client.query('commit');
      return rows as Row[];
    } catch (error) {
      // A connection that went silent, or cannot even roll back, is closed, never handed to the next person.
      if ((error as Error).message === 'Query read timeout') broken = error as Error;
      if (!broken && !repeatable) await client.query('rollback').catch((failure: Error) => { broken = failure; });
      throw error;
    } finally {
      client.release(broken);
    }
  }
}
