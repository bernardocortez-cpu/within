import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';

const Label = Type.Optional(Type.Union([Type.String(), Type.Null()]));

/** Technical events from the app: names, short error codes and the start of an error message. Nobody can read them back from here. */
export const diagnostics: FastifyPluginAsyncTypebox = async app => {
  app.post('/', {
    bodyLimit: 1_000_000,
    schema: { body: Type.Object({ platform: Type.String(), app_version: Label, app_build: Label, os_version: Label, events: Type.Array(Type.Unknown()) }) },
  }, async (request, reply) => {
    const { platform, app_version, app_build, os_version, events } = request.body;
    await app.database.asUser(request.user,
      'insert into public.client_diagnostics (platform, app_version, app_build, os_version, events) values ($1, $2, $3, $4, $5)',
      [platform, app_version ?? null, app_build ?? null, os_version ?? null, JSON.stringify(events)]);
    return reply.code(204).send();
  });
};
