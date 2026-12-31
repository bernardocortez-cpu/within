import { readFileSync, writeFileSync } from 'node:fs';
import type { RouteOptions } from 'fastify';
import { buildApp } from '../src/app.ts';
import { openapi } from './contract.ts';

/** Writes `openapi.json`. With `--check` it only says whether the file is up to date. */
const routes: RouteOptions[] = [];
const app = await buildApp({
  database: { asUser: () => Promise.reject(new Error('unused')), ping: async () => undefined, close: async () => undefined },
  authenticate: () => Promise.reject(new Error('unused')), deleteAccount: null, onRoute: route => { if (route.method !== 'HEAD') routes.push(route); },
});
await app.ready();
await app.close();
const file = new URL('openapi.json', import.meta.url), text = `${JSON.stringify(openapi(routes), null, 2)}\n`;
if (!process.argv.includes('--check')) writeFileSync(file, text);
else if (readFileSync(file, 'utf8') !== text) throw new Error('api/openapi.json is old: npm run openapi');
