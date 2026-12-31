import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { FastifyRequest } from 'fastify';
import { Type } from 'typebox';
import { changes, changesQuery, Id } from '../changes.ts';
import { ApiError } from '../errors.ts';
import { LARGE } from '../room.ts';

/** Runs, rides and walks. Routes are large, so they travel once and only when needed. */
export const activities: FastifyPluginAsyncTypebox = async app => {
  app.get('/changes', { schema: { querystring: changesQuery } }, async (request, reply) => {
    const body = await changes(app.database, 'within_activities', request);
    return reply.type('application/json; charset=utf-8').send(body);
  });

  // A route is not read here, only passed on to the database: as JavaScript values it could take ten times its size.
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, async (_request: FastifyRequest, body: string) => body);

  /** Answers `ok`, `need_track` (send it again with the route) or `stale` with the newer version that stays. */
  app.put('/:id', {
    // A route may have 100 000 points and 30 MB, the limits of the database.
    bodyLimit: 32_000_000,
    schema: { params: Type.Object({ id: Id }) },
    // Only to describe it: the database checks it.
    config: { body: Type.Object({ data: Type.Object({}, { additionalProperties: true }), track: Type.Union([Type.Array(Type.Unknown()), Type.Null()]) }) },
  }, async (request, reply) => {
    if (typeof request.body !== 'string') throw new ApiError(400, 'invalid_request');
    const [row] = await app.database.asUser<{ answer: string }>(request.user, `
      with sent as materialized (select $2::jsonb as body), parts as materialized (select body->'data' as data, body->'track' as track from sent)
      select public.within_put_activity($1, data, nullif(track, 'null'))::text as answer from parts
      where jsonb_typeof(data) = 'object' and jsonb_typeof(track) in ('array', 'null')`, [request.params.id, request.body], 'repeatable');
    if (!row) throw new ApiError(400, 'invalid_request');
    return reply.type('application/json; charset=utf-8').send(row.answer);
  });

  app.get('/:id/track', { schema: { params: Type.Object({ id: Id }) } }, async (request, reply) => {
    // Only a size when there is more than there is memory for. Writing a long route out to measure it takes as long as
    // reading it, so the first size is a guess. A route is three to four times what is stored, and one that is more is asked for again.
    const read = async (most: number) => (await app.database.asUser<{ bytes: number; body: string | null }>(request.user, `
      with stored as materialized (select track, pg_column_size(track) * 5 as guess from public.within_activities where id = $1 and user_id = $2),
      route as materialized (select guess, case when guess <= $3 then track::text end as points from stored)
      select coalesce(octet_length(points), guess) as bytes, case when octet_length(points) <= $3 then '{"track":' || points || '}' end as body from route`,
    [request.params.id, request.user, most], 'repeatable'))[0];
    let row = await read(LARGE);
    while (row && row.body === null) { await request.reserve(row.bytes); row = await read(row.bytes); }
    if (!row) throw new ApiError(404, 'not_found');
    return reply.type('application/json; charset=utf-8').send(row.body);
  });
};

const Goal = Type.Union([Type.Number(), Type.Null()]);

/** Goals and weight: one row per account, the last one sent stays. */
export const activitySettings: FastifyPluginAsyncTypebox = async app => {
  app.get('/', async (request, reply) => {
    const [row] = await app.database.asUser<{ body: string }>(request.user,
      "select json_build_object('settings', (select to_json(s) from public.within_activity_settings s where s.user_id = $1))::text as body", [request.user], 'repeatable');
    return reply.type('application/json; charset=utf-8').send(row!.body);
  });

  app.put('/', { schema: { body: Type.Object({ goal: Goal, weight: Goal, time_h: Goal, energy_kcal: Goal }) } }, async (request, reply) => {
    const { goal, weight, time_h, energy_kcal } = request.body;
    await app.database.asUser(request.user, `
      insert into public.within_activity_settings (user_id, goal, weight, time_h, energy_kcal) values ($1, $2, $3, $4, $5)
      on conflict (user_id) do update set goal = excluded.goal, weight = excluded.weight, time_h = excluded.time_h, energy_kcal = excluded.energy_kcal`,
    [request.user, goal, weight, time_h, energy_kcal]);
    return reply.code(204).send();
  });
};
