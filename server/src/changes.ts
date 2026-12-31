import { Type, type Static } from 'typebox';
import type { FastifyRequest } from 'fastify';
import type { Database } from './database.ts';
import { LARGE } from './room.ts';

/** A moment as the database wrote it. It has microseconds: a JavaScript date would cut them and skip records. */
const Moment = Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,6})?(Z|[+-]\\d{2}:\\d{2})$' });
export const Id = Type.String({ pattern: '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$' });

export const changesQuery = Type.Object({
  /** Only what changed from this moment on. Without it, everything. */
  since: Type.Optional(Moment),
  /** The last row of the page before. */
  afterAt: Type.Optional(Moment),
  afterId: Type.Optional(Id),
});

const PAGE = 200;
/** A page also ends here, so that many large records do not have to fit in memory at once. */
const PAGE_BYTES = 8_000_000;
const COLUMNS = { within_wellness: ['id', 'kind', 'data'], within_activities: ['id', 'data'] } as const;

/**
 * One page of what changed, oldest first: `{ rows, more }`, as JSON text. The database writes the JSON, so documents go
 * from there to the phone without being read and written again here.
 */
export async function changes(database: Database, table: keyof typeof COLUMNS, request: FastifyRequest<{ Querystring: Static<typeof changesQuery> }>): Promise<string> {
  const read = (size: number, most: number) => page(database, table, request.user, request.query, size, most);
  const first = await read(PAGE_BYTES, LARGE);
  if (first.body !== null) return first.body;
  // Only its size came. A large page is read again when there is memory for it. What was written meanwhile comes in the next one.
  await request.reserve(Number(first.bytes));
  return (await read(Number(first.bytes), PAGE_BYTES * 2)).body!;
}

/** A page of up to `size` bytes, or only its size when it has more than `most`. */
async function page(database: Database, table: keyof typeof COLUMNS, user: string, from: Static<typeof changesQuery>, size: number, most: number) {
  const values: unknown[] = [user];
  let where = 'user_id = $1';
  if (from.afterAt && from.afterId) {
    values.push(from.afterAt, from.afterId);
    where += ' and (updated_at, id) > ($2::timestamptz, $3::uuid)';
  } else if (from.since) {
    values.push(from.since);
    where += ' and updated_at >= $2::timestamptz';
  }
  const columns = COLUMNS[table].join(', ');
  values.push(most);
  const [row] = await database.asUser<{ bytes: string; body: string | null }>(user, `
    with found as (
      select ${columns}, updated_at from public.${table} where ${where} order by updated_at, id limit ${PAGE + 1}
    ), counted as (
      select *, row_number() over sofar as n, sum(octet_length(data::text)) over sofar as bytes from found window sofar as (order by updated_at, id)
    ), page as (
      select *, n <= ${PAGE} and (n = 1 or bytes <= ${size}) as fits from counted
    ), size as (
      select coalesce(sum(octet_length(data::text)) filter (where fits), 0) as bytes from page
    )
    select bytes, case when bytes <= $${values.length} then (select json_build_object(
      'rows', coalesce(json_agg(json_build_object(${COLUMNS[table].map(name => `'${name}', ${name}`).join(', ')}, 'updated_at', updated_at) order by updated_at, id) filter (where fits), '[]'),
      'more', coalesce(bool_or(not fits), false))::text from page) end as body
    from size`, values, 'repeatable');
  return row!;
}
