import type { RouteOptions } from 'fastify';
import { Type, type TSchema } from 'typebox';

/*
 * What each route answers. The requests are in the routes themselves, which refuse anything else. Together they make
 * `openapi.json` (`npm run openapi`). The tests check every answer they get against this file, so it cannot fall behind.
 */
const nullable = <T extends TSchema>(type: T) => Type.Union([type, Type.Null()]);
const exact = <T extends Record<string, TSchema>>(fields: T) => Type.Object(fields, { additionalProperties: false });
const Uuid = Type.String({ format: 'uuid' });
const Moment = Type.String({ format: 'date-time', description: 'With microseconds. Send it back exactly as it came.' });
const Document = Type.Object({}, { additionalProperties: true, description: 'The record as the app wrote it.' });
const Status = (...names: string[]) => Type.Union(names.map(name => Type.Literal(name)));

export const Problem = exact({ code: Type.String({ description: 'A name, or the SQL state of the rule that refused it.' }), message: Type.String() });

type Contract = { summary: string; answer: TSchema | null };
export const contract: Record<string, Contract> = {
  'GET /health/live': { summary: 'The program runs', answer: exact({ status: Type.Literal('ok') }) },
  'GET /health/ready': { summary: 'The program reaches the database, with a role that respects row level security', answer: exact({ status: Type.Literal('ok') }) },
  'GET /v1/wellness/changes': { summary: 'Records that changed, oldest first, a page at a time', answer: exact({ rows: Type.Array(exact({ id: Uuid, kind: Type.String(), data: Document, updated_at: Moment })), more: Type.Boolean() }) },
  'POST /v1/wellness': { summary: 'Stores up to 50 records. One answer each, in the same order. After a 413, send them one by one', answer: exact({ results: Type.Array(Type.Union([
    exact({ status: Type.Literal('ok') }),
    exact({ status: Type.Literal('stale'), data: Document }),
    exact({ status: Type.Literal('rejected'), code: Type.String() }),
  ])) }) },
  'GET /v1/wellness/purges': { summary: 'Kinds of record that were deleted for good', answer: exact({ purges: Type.Array(exact({ kind: Type.String(), at: Type.Number() })) }) },
  'POST /v1/wellness/purges': { summary: 'Deletes kinds of record for good, on every phone', answer: null },
  'GET /v1/activities/changes': { summary: 'Workouts that changed, without their routes', answer: exact({ rows: Type.Array(exact({ id: Uuid, data: Document, updated_at: Moment })), more: Type.Boolean() }) },
  'PUT /v1/activities/:id': { summary: 'Stores a workout. `need_track`: send it again with its route', answer: Type.Union([
    exact({ status: Status('ok', 'need_track') }), exact({ status: Type.Literal('stale'), data: Document }),
  ]) },
  'GET /v1/activities/:id/track': { summary: 'The route of a workout', answer: exact({ track: Type.Array(Type.Unknown()) }) },
  'GET /v1/activity-settings': { summary: 'Goals and weight', answer: exact({ settings: nullable(Type.Object({ updated_at: Moment, goal: nullable(Type.Number()), weight: nullable(Type.Number()), time_h: nullable(Type.Number()), energy_kcal: nullable(Type.Number()) })) }) },
  'PUT /v1/activity-settings': { summary: 'Changes goals and weight', answer: null },
  'GET /v1/cycle-share': { summary: 'Who this person shares the cycle with, in both directions', answer: exact({ share: exact({
    asOwner: nullable(Type.Object({ state: Status('active', 'invited') }, { additionalProperties: true })),
    asPartner: nullable(exact({ name: nullable(Type.String()), since: Moment })),
  }) }) },
  'GET /v1/cycle-share/view': { summary: 'What a partner is allowed to see', answer: exact({ view: nullable(Type.Object({}, { additionalProperties: true })) }) },
  'POST /v1/cycle-share/invite': { summary: 'Creates a code, valid once and for 24 hours', answer: Type.Union([
    exact({ status: Type.Literal('ok'), code: Type.String(), expiresAt: Moment }), exact({ status: Status('cycle_off', 'already_shared') }),
  ]) },
  'POST /v1/cycle-share/accept': { summary: 'Enters a code', answer: exact({ status: Status('ok', 'invalid', 'own_code', 'already_partner', 'too_many') }) },
  'PUT /v1/cycle-share/scopes': { summary: 'Changes what the partner sees', answer: null },
  'DELETE /v1/cycle-share/:role': { summary: 'Stops sharing', answer: null },
  'POST /v1/diagnostics': { summary: 'Technical events of the app, without content', answer: null },
  'POST /v1/account/deletion': { summary: 'Deletes the account and everything in it', answer: exact({ deleted: Type.Literal(true) }) },
};

export const REFUSALS: Record<string, string> = {
  400: 'The request, or the record in it, is not valid', 401: 'No session, or it ended', 403: 'The database does not allow it', 404: 'Not found',
  409: 'It clashes with what is stored', 413: 'Too large', 415: 'Only JSON is accepted', 429: 'Too many requests, or too many at once. Come back later', 500: 'Something went wrong in the server. Try again', 503: 'Something it needs did not answer. Try again',
};

/** The OpenAPI document of the routes that Fastify registered. */
export function openapi(routes: RouteOptions[]) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const { method, url: written, schema, config } of routes) {
    // Fastify also registers the first route of each group with a slash at the end.
    const url = written.replace(/\/$/, ''), name = `${String(method)} ${url}`, known = contract[name];
    if (!known) throw new Error(`${name} is not in contract.ts`);
    const { params, querystring, body } = { ...(config as object | undefined), ...(schema as object | undefined) } as Record<string, { properties: Record<string, TSchema>; required?: string[] } | undefined>;
    const parameters = [...Object.entries(params?.properties ?? {}).map(([key, type]) => ({ name: key, in: 'path', required: true, schema: type })),
      ...Object.entries(querystring?.properties ?? {}).map(([key, type]) => ({ name: key, in: 'query', required: false, schema: type }))];
    const json = (type: unknown) => ({ 'application/json': { schema: type } });
    const open = url.startsWith('/health');
    (paths[url.replace(/:(\w+)/g, '{$1}')] ??= {})[String(method).toLowerCase()] = {
      summary: known.summary,
      ...(open ? { security: [] } : {}),
      ...(parameters.length ? { parameters } : {}),
      ...(body ? { requestBody: { required: true, content: json(body) } } : {}),
      responses: {
        ...(known.answer ? { 200: { description: 'Done', content: json(known.answer) } } : { 204: { description: 'Done' } }),
        ...(open ? { 503: { description: REFUSALS[503], content: json({ $ref: '#/components/schemas/Problem' }) } }
          : Object.fromEntries(Object.entries(REFUSALS).map(([status, description]) => [status, { description, content: json({ $ref: '#/components/schemas/Problem' }) }]))),
      },
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Within', version: '1', license: { name: 'MIT', identifier: 'MIT' }, description: 'The API between the Within app and its server. What each part is for is in docs/architecture.md.' },
    servers: [{ url: 'https://YOUR_SERVER' }],
    security: [{ session: [] }],
    paths,
    components: {
      securitySchemes: { session: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'The session of Supabase Auth.' } },
      schemas: { Problem },
    },
  };
}
