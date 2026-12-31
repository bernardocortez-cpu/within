import { randomUUID } from 'node:crypto';
import { constants } from 'node:zlib';
import compress from '@fastify/compress';
import rateLimit from '@fastify/rate-limit';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import Fastify, { LogController, type FastifyError, type FastifyReply, type FastifyServerOptions, type RouteOptions } from 'fastify';
import type { DeleteAccount } from './account/deletion.ts';
import type { Authenticate } from './auth.ts';
import type { Database } from './database.ts';
import { ApiError, fromDatabase } from './errors.ts';
import { turns } from './room.ts';
import { account } from './routes/account.ts';
import { activities, activitySettings } from './routes/activities.ts';
import { cycleShare } from './routes/cycle-share.ts';
import { diagnostics } from './routes/diagnostics.ts';
import { wellness } from './routes/wellness.ts';

declare module 'fastify' {
  interface FastifyInstance { database: Database; deleteAccount: DeleteAccount | null }
  interface FastifyRequest {
    user: string;
    token: string;
    /** Waits until there is memory for something this large. It is given back when the answer has been sent. */
    reserve(bytes: number): Promise<void>;
    /** The work of this request ended, whether or not someone is still there to read the answer. */
    answered(): void;
  }
}

export type Parts = {
  database: Database;
  authenticate: Authenticate;
  deleteAccount: DeleteAccount | null;
  logger?: FastifyServerOptions['logger'];
  trustProxy?: number;
  /** Told about every route, to describe the API. */
  onRoute?: (route: RouteOptions) => void;
  /** Other limits than the ones below, for the tests. */
  limits?: Partial<typeof LIMITS>;
};

const LIMITS = {
  /** Requests a minute. A first upload of a long history has to fit. */
  perPerson: 1200, perAddress: 6000,
  /** Requests of one person at the same time. A phone makes six at the most. */
  atOnce: 20,
  /** Bytes of large requests and answers in memory, and how long one waits for room. */
  memory: 64_000_000, patienceMs: 15_000,
  /** No phone waits longer than two minutes. One that never reads its answer would keep its memory for ever. */
  longestMs: 130_000,
};
/** Values, lists and objects in one body, and what each is taken to need in memory next to its letters. Both at their most fit in
 * the half that one person may have. */
const MOST_PARTS = 500_000, PART_BYTES = 48;

export async function buildApp(parts: Parts) {
  const limits = { ...LIMITS, ...parts.limits };
  const proxies = parts.trustProxy ?? 0;
  const app = Fastify({
    logger: parts.logger ?? false,
    // As many addresses as there are proxies in front; the next one is the phone.
    trustProxy: proxies > 0 ? (_address, hop) => hop < proxies : false,
    genReqId: () => randomUUID(),
    // An address that cannot be read. The answer of Fastify would repeat it.
    frameworkErrors: (_error, _request, reply) => { void (reply as FastifyReply).code(400).send({ code: 'invalid_request', message: 'The request is not valid' }); },
    // Its own lines have the address of the request, which can have ids. The one below does not.
    logController: new LogController({ disableRequestLogging: true }),
    bodyLimit: 100_000,
    // A long route on a slow connection may take as long as the phone gives it.
    requestTimeout: 120_000,
    // A phone that went silent, half way through sending or receiving, must not hold memory that the others wait for.
    connectionTimeout: 60_000,
    // Documents are only written out again, never merged into other objects, so any field name is safe.
    onProtoPoisoning: 'ignore',
    onConstructorPoisoning: 'ignore',
    // Records are stored exactly as they came: nothing is converted, added or taken away.
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false, useDefaults: false, allErrors: false } },
  }).withTypeProvider<TypeBoxTypeProvider>();

  if (parts.onRoute) app.addHook('onRoute', parts.onRoute);
  app.decorate('database', parts.database);
  app.decorate('deleteAccount', parts.deleteAccount);
  app.decorateRequest('user', '');
  app.decorateRequest('token', '');
  app.decorateRequest('reserve', async () => undefined);
  app.decorateRequest('answered', () => undefined);

  // One request at a time on each connection. Node never says that an answer waiting behind another one is over when the
  // connection closes, so its memory and its turn would never be given back. No phone and no proxy sends them like that.
  app.addHook('onRequest', async (request, reply) => {
    if (reply.raw.socket) return;
    request.raw.socket.destroy();
    throw new ApiError(400, 'one_at_a_time');
  });

  // Phones keep connections open. While stopping, each one is told to close after its answer, or the stop would wait for them.
  let stopping = false;
  app.addHook('preClose', async () => { stopping = true; });
  app.addHook('onSend', async (request, reply) => {
    request.answered();
    if (stopping) reply.header('connection', 'close');
    reply.header('x-request-id', request.id).header('cache-control', 'no-store').header('x-content-type-options', 'nosniff');
  });
  app.addHook('onResponse', async (request, reply) => {
    if (request.routeOptions.url?.startsWith('/health')) return;
    request.log.info({ method: request.method, route: request.routeOptions.url ?? 'unknown', status: reply.statusCode, ms: Math.round(reply.elapsedTime) }, 'request');
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    // The phone hung up in the middle of sending. It looks like a lost connection to the database, and is not one.
    if (error.code === 'ECONNRESET' && request.raw.destroyed && !request.raw.complete) return reply.code(400).send({ code: 'gone', message: 'gone' });
    const known = (error as unknown) instanceof ApiError ? error as unknown as ApiError : fromDatabase(error);
    if (known) {
      if (known.status >= 500) request.log.error({ code: known.code, route: request.routeOptions.url }, 'failed');
      return reply.code(known.status).send({ code: known.code, message: known.message });
    }
    // A request that is not what the route expects. The text of the error could repeat what was sent.
    const status = error.statusCode ?? 500;
    if (status === 429) return reply.code(429).send({ code: 'too_many_requests', message: 'Too many requests' });
    if (status >= 400 && status < 500) return reply.code(status).send({ code: status === 413 ? 'too_large' : 'invalid_request', message: 'The request is not valid' });
    // Only where it happened: a message could carry someone's data.
    request.log.error({ route: request.routeOptions.url, name: error.name, stack: error.stack?.split('\n').filter(line => /^ +at /.test(line)).slice(0, 5).join('\n') }, 'unexpected error');
    return reply.code(500).send({ code: 'internal', message: 'Something went wrong' });
  });
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ code: 'unknown_route', message: 'Not found' }));

  await app.register(compress, {
    threshold: 1024, encodings: ['br', 'gzip'],
    // The app sends plain JSON, and a small compressed body can unpack into a huge one.
    globalDecompression: false,
    // The default is the strongest, made for files compressed once. On a long route 4 takes more than twice the time of 1
    // and saves one byte in a hundred.
    brotliOptions: { params: { [constants.BROTLI_PARAM_QUALITY]: 1 } },
  });
  await app.register(rateLimit, { global: false });
  // Before anything else, the session included, and also for routes that do not exist. Left to the plugin it would run last.
  const perAddress = app.createRateLimit({ max: limits.perAddress, timeWindow: 60_000 });
  const slowDown = (limit: Awaited<ReturnType<typeof perAddress>>, reply: FastifyReply) => {
    if (limit.isAllowed || !limit.isExceeded) return;
    reply.header('retry-after', limit.ttlInSeconds);
    throw new ApiError(429, 'too_many_requests');
  };
  app.addHook('onRequest', async (request, reply) => {
    if (!request.routeOptions.url?.startsWith('/health')) slowDown(await perAddress(request), reply);
  });

  // A few letters of JSON can take a hundred bytes once read, and one body made for it would end the server. What it takes
  // is counted before it is read, by its commas and brackets. One emoji makes every letter of a text take two bytes. A record of the app has far less than
  // the most here.
  const read = app.getDefaultJsonParser('ignore', 'ignore');
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser<string>('application/json', { parseAs: 'string' }, (request, body, done) => {
    let count = 0, wide = 1;
    for (let i = 0; i < body.length; i++) { const letter = body.charCodeAt(i); if (letter === 44 || letter === 91 || letter === 123) count++; else if (letter > 255) wide = 2; }
    if (count > MOST_PARTS) return done(new ApiError(413, 'too_large'));
    request.reserve(body.length * wide + count * PART_BYTES).then(() => read(request, body, done), done);
  });

  // For the machine that runs the server: alive, and able to reach the database.
  app.get('/health/live', async () => ({ status: 'ok' }));
  app.get('/health/ready', async () => {
    await parts.database.ping();
    return { status: 'ok' };
  });

  await app.register(async v1 => {
    v1.addHook('onRequest', async request => {
      const { user, token } = await parts.authenticate(request.headers.authorization);
      request.user = user;
      request.token = token;
    });
    const perPerson = v1.createRateLimit({ max: limits.perPerson, timeWindow: 60_000, keyGenerator: request => request.user });
    v1.addHook('onRequest', async (request, reply) => {
      slowDown(await perPerson(request), reply);
    });
    v1.addHook('onRequest', turns(limits));
    await v1.register(wellness, { prefix: '/wellness' });
    await v1.register(activities, { prefix: '/activities' });
    await v1.register(activitySettings, { prefix: '/activity-settings' });
    await v1.register(cycleShare, { prefix: '/cycle-share' });
    await v1.register(diagnostics, { prefix: '/diagnostics' });
    await v1.register(account, { prefix: '/account' });
  }, { prefix: '/v1' });

  app.addHook('onClose', async () => { await parts.database.close(); });
  return app;
}
