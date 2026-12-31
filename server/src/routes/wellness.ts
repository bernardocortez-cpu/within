import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { changes, changesQuery } from '../changes.ts';
import { ApiError } from '../errors.ts';

/** The app sends about 1 MB at a time, so the newer versions are about that too. One record is never more than 1 MB. */
const MOST = 2_000_000;

/** Food, water, weight, routines, daily health numbers and cycle: one document per record. */
export const wellness: FastifyPluginAsyncTypebox = async app => {
  app.get('/changes', { schema: { querystring: changesQuery } }, async (request, reply) => {
    const body = await changes(app.database, 'within_wellness', request);
    return reply.type('application/json; charset=utf-8').send(body);
  });

  /**
   * Stores up to 50 records, each on its own: one the database refuses does not hold back the others. The answers come in
   * the order the records were sent: `ok`, `rejected` with a code, or `stale` with the newer version another phone wrote,
   * so that this phone has it at once.
   */
  app.post('/', {
    bodyLimit: 8_000_000,
    schema: { body: Type.Object({ documents: Type.Array(Type.Unknown(), { minItems: 1, maxItems: 50 }) }) },
  }, async (request, reply) => {
    // One text that the database takes apart. As a list, the driver writes every quote again in each record, and a few bodies
    // full of them took all the memory. `json`, not `jsonb`: it leaves each record as it came, to be refused alone.
    const documents = JSON.stringify(request.body.documents);
    // The cycle can be deleted for good. By a phone whose clock is ahead, a day from before that looks written after it, so
    // one that arrives late would come back.
    const deletable = documents.includes('"kind":"cycle-');
    const [row] = await app.database.asUser<{ body: string | null }>(request.user,
      `with sent as materialized (select array(select value::text from json_array_elements($1::json) with ordinality as list(value, place) order by place) as documents),
      answer as materialized (select json_build_object('results', public.within_put_wellness_many(documents))::text as body from sent)
      select case when octet_length(body) <= $2 then body end as body from answer`,
      [documents, MOST], deletable ? undefined : 'repeatable');
    // Small records can be answered with fifty large ones. They were stored, and sent again one by one, with the same dates.
    if (row!.body === null) throw new ApiError(413, 'too_large');
    await request.reserve(row!.body.length);
    return reply.type('application/json; charset=utf-8').send(row!.body);
  });

  /** Data of a kind deleted for good, so that every phone deletes its copy. */
  app.get('/purges', async request => ({
    purges: (await app.database.asUser<{ kind: string; at: string }>(request.user, 'select kind, at from public.within_wellness_purges where user_id = $1', [request.user], 'repeatable'))
      .map(row => ({ kind: row.kind, at: Number(row.at) })),
  }));

  app.post('/purges', {
    schema: { body: Type.Object({ kinds: Type.Array(Type.String({ maxLength: 40 }), { minItems: 1, maxItems: 10 }), at: Type.Integer({ minimum: 0 }) }) },
  }, async (request, reply) => {
    await app.database.asUser(request.user, 'select public.within_purge_wellness($1, $2)', [request.body.kinds, request.body.at]);
    return reply.code(204).send();
  });
};
