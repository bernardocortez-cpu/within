import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { ApiError } from '../errors.ts';

export const account: FastifyPluginAsyncTypebox = async app => {
  /** Deletes the account and everything in it, for good. */
  app.post('/deletion', { schema: { body: Type.Object({ apple_authorization_code: Type.Optional(Type.String({ maxLength: 2048 })) }) } }, async request => {
    if (!app.deleteAccount) throw new ApiError(503, 'not_configured');
    const { apple } = await app.deleteAccount(request.token, request.user, request.body.apple_authorization_code);
    if (apple) request.log.info({ apple }, 'account deleted');
    return { deleted: true };
  });
};
