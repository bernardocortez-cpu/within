import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { ApiError } from '../errors.ts';
import { LARGE } from '../room.ts';

const Scopes = Type.Object({ fertile: Type.Boolean(), symptoms: Type.Boolean(), pill: Type.Boolean(), sex: Type.Boolean() });

/**
 * Sharing the cycle with a partner. The rules (what a partner may see, single-use codes, five wrong codes an hour) are in
 * the database functions: this server cannot read the share tables, nor get around them.
 */
export const cycleShare: FastifyPluginAsyncTypebox = async app => {
  const call = async (user: string, sql: string, values: unknown[] = [], repeatable?: 'repeatable') =>
    (await app.database.asUser<{ answer: unknown }>(user, `select public.${sql} as answer`, values, repeatable))[0]!.answer;
  const scopes = (body: { fertile: boolean; symptoms: boolean; pill: boolean; sex: boolean }) => [body.fertile, body.symptoms, body.pill, body.sex];

  app.get('/', async request => ({ share: await call(request.user, 'within_share_status()', [], 'repeatable') }));

  app.get('/view', async (request, reply) => {
    // What the owner wrote decides its size: a year of real days is about 30 KB.
    const [row] = await app.database.asUser<{ body: string | null }>(request.user,
      "with answer as materialized (select json_build_object('view', public.within_share_view())::text as body) select case when octet_length(body) <= $1 then body end as body from answer", [LARGE], 'repeatable');
    if (row!.body === null) throw new ApiError(413, 'too_large');
    return reply.type('application/json; charset=utf-8').send(row!.body);
  });

  app.post('/invite', { schema: { body: Scopes } }, async request => call(request.user, 'within_share_invite($1, $2, $3, $4)', scopes(request.body)));

  app.post('/accept', { schema: { body: Type.Object({ code: Type.String({ maxLength: 100 }) }) } }, async request =>
    call(request.user, 'within_share_accept($1)', [request.body.code]));

  app.put('/scopes', { schema: { body: Scopes } }, async (request, reply) => {
    await call(request.user, 'within_share_scopes($1, $2, $3, $4)', scopes(request.body));
    return reply.code(204).send();
  });

  app.delete('/:role', { schema: { params: Type.Object({ role: Type.Enum(['owner', 'partner']) }) } }, async (request, reply) => {
    await call(request.user, 'within_share_end($1)', [request.params.role]);
    return reply.code(204).send();
  });
};
