// How fast the same work is through Supabase's own API, one call for each record as the app did, and through this server.
// Same computer, same Postgres, same data. The distances are simulated, and Supabase's API answers without compressing,
// which the real one does at its edge: the bytes that come down are only comparable with that in mind.
//   POSTGREST_BIN=/path/to/postgrest node tests/bench.ts results.json
import { fork, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createServer as createAuth } from 'node:http';
import { connect, createServer, type Socket } from 'node:net';
import { fileURLToPath } from 'node:url';
import { here, record, startStack, token, workout } from './stack.ts';

type Wire = { up: number; down: number; url: string };
type Way = 'old' | 'new';
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** A wire with a length, in a process of its own: everything arrives `delay` later, each way, and is counted. */
if (process.send) {
  const [port, delay] = process.argv.slice(2).map(Number) as [number, number];
  const count = { up: 0, down: 0 };
  const carry = (from: Socket, to: Socket, way: 'up' | 'down') => {
    from.setNoDelay(true).on('error', () => to.destroy()).on('close', () => setTimeout(() => to.destroy(), delay));
    from.on('data', data => { count[way] += data.length; if (delay) setTimeout(() => to.write(data), delay); else to.write(data); });
  };
  const wire = createServer(near => { const far = connect(port, '127.0.0.1'); carry(near, far, 'up'); carry(far, near, 'down'); });
  wire.listen(0, '127.0.0.1', () => process.send!({ port: (wire.address() as { port: number }).port }));
  process.on('disconnect', () => process.exit());
  process.on('message', () => { process.send!({ ...count }); count.up = count.down = 0; });
} else await main();

async function startWire(target: string, delay: number) {
  const child = fork(fileURLToPath(import.meta.url), [new URL(target).port, String(delay)]);
  const next = () => new Promise<any>(resolve => { child.once('message', resolve); });
  const { port } = await next();
  const url = new URL(target);
  url.port = String(port);
  return { url: url.href.replace(/\/$/, ''), read: async (): Promise<Wire> => { const answer = next(); child.send('read'); return answer; }, stop: () => child.kill() };
}

async function main() {
  if (!process.env.POSTGREST_BIN) throw new Error('POSTGREST_BIN is missing: without it there is nothing to compare with');
  const stack = await startStack();
  const auth = createAuth((_request, response) => { response.setHeader('content-type', 'application/json').end(JSON.stringify(stack.jwks)); });
  await new Promise<void>(resolve => { auth.listen(0, '127.0.0.1', resolve); });
  const authUrl = `http://127.0.0.1:${(auth.address() as { port: number }).port}`;
  const results: Record<string, unknown>[] = [];

  let people = 0;
  const person = async () => {
    const id = `00000000-0000-4000-8000-${String(++people).padStart(12, '0')}`.replace(/^0/, '1');
    await stack.admin.query('insert into auth.users (id) values ($1)', [id]);
    return { id, address: `10.0.${people >> 8}.${people & 255}`, token: await token(id, { iss: `${authUrl}/auth/v1`, exp: Math.floor(Date.now() / 1000) + 7200 }) };
  };
  type Person = Awaited<ReturnType<typeof person>>;
  let ids = 0;
  const uuid = () => `20000000-0000-4000-9000-${String(++ids).padStart(12, '0')}`;
  const meal = (owner: string) => record(owner, uuid(), Date.now(), 'meal', { date: '2026-12-30', name: 'Arroz com frango', meal: 'lunch', grams: 350, kcal: 512.5, protein: 38.2, carbs: 61.4, fat: 11.3, note: 'x'.repeat(200) });
  const route = (bytes: number) => Array.from({ length: Math.round(bytes / 262) }, (_, i) => ({ latitude: 38.7 + Math.random(), longitude: -9.1 - Math.random(), altitude: Math.random() * 100, accuracy: 4.5, altitudeAccuracy: 3.25,
    timestamp: 1.7e12 + i * 1000, speed: Math.random() * 5, segment: 0, distanceM: i * 2.7, elapsedMs: i * 1000, ...(bytes > 5e6 ? { pad: 'x'.repeat(40) } : {}) }));

  for (const far of [false, true]) {
    // Round trips: 40 ms from the phone to either, 15 ms from the server to the database. Supabase's API is next to it.
    const toDatabase = await startWire(stack.urlFor('within_api'), far ? 7.5 : 0);
    const born = performance.now();
    const child = spawn(process.execPath, [here('../src/main.ts')], { stdio: ['ignore', 'pipe', 'inherit'], env: { PATH: process.env.PATH, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: '0', SUPABASE_URL: authUrl, DATABASE_URL: toDatabase.url, TRUST_PROXY: '1' } });
    process.once('exit', () => child.kill());
    const address = await new Promise<string>(resolve => { let said = ''; child.stdout.on('data', data => { const url = /http:\/\/127\.0\.0\.1:\d+/.exec(said += data)?.[0]; if (url) resolve(url); }); });
    const wires = { old: await startWire(stack.postgrestUrl, far ? 20 : 0), new: await startWire(address, far ? 20 : 0) };
    let requests = 0;
    const ask = async (way: Way, who: Person, method: string, path: string, body?: unknown) => {
      requests++;
      const answer = await fetch(wires[way].url + path, { method, headers: { authorization: `Bearer ${who.token}`, 'x-forwarded-for': who.address, ...(way === 'old' ? { apikey: 'sb_publishable_xxxxxxxxxxxxxxxxxxxxxx_xxxxxxxx', 'x-client-info': 'supabase-js-react-native/2.117.2', prefer: '' } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const text = await answer.text();
      if (!answer.ok) throw new Error(`${way} ${path}: ${answer.status} ${text}`);
      return text ? JSON.parse(text) : null;
    };
    await ask('new', await person(), 'GET', '/v1/wellness/purges');
    const coldStartMs = Math.round(performance.now() - born);

    const changes = async (way: Way, who: Person, table: 'wellness' | 'activities', since?: string) => {
      const columns = table === 'wellness' ? 'id,kind,data,updated_at' : 'id,data,updated_at';
      for (let after: { id: string; updated_at: string } | undefined, more = true; more;) {
        let rows: { id: string; updated_at: string }[];
        if (way === 'new') ({ rows, more } = await ask(way, who, 'GET', `/v1/${table}/changes${after ? `?afterAt=${encodeURIComponent(after.updated_at)}&afterId=${after.id}` : since ? `?since=${since}` : ''}`));
        else {
          const from = after ? `&updated_at=gte.${encodeURIComponent(after.updated_at)}&or=(updated_at.gt."${encodeURIComponent(after.updated_at)}",id.gt.${after.id})` : since ? `&updated_at=gte.${since}` : '';
          rows = await ask(way, who, 'GET', `/within_${table}?select=${columns}&user_id=eq.${who.id}${from}&order=updated_at,id&limit=200`);
          more = rows.length === 200;
        }
        after = rows.at(-1);
      }
    };
    /** What the app asks each time it syncs, besides what it has to send. */
    const look = async (way: Way, who: Person, since: string) => {
      await changes(way, who, 'wellness', since);
      await changes(way, who, 'activities', since);
      await ask(way, who, 'GET', way === 'new' ? '/v1/activity-settings' : `/within_activity_settings?select=*&user_id=eq.${who.id}`);
    };
    const send = async (way: Way, who: Person, count: number) => {
      const documents = Array.from({ length: count }, () => meal(who.id));
      if (way === 'new') while (documents.length) await ask(way, who, 'POST', '/v1/wellness', { documents: documents.splice(0, 25) });
      else for (const document of documents) await ask(way, who, 'POST', '/rpc/within_put_wellness', { p_id: document.id, p_kind: document.kind, p_data: document });
    };
    const put = async (way: Way, who: Person, track: unknown[]) => {
      const data = workout(who.id, uuid(), Date.now(), { pointCount: track.length });
      const once = (points: unknown[] | null) => way === 'new' ? ask(way, who, 'PUT', `/v1/activities/${data.id}`, { data, track: points }) : ask(way, who, 'POST', '/rpc/within_put_activity', { p_id: data.id, p_data: data, p_track: points });
      if ((await once(null)).status !== 'need_track' || (await once(track)).status !== 'ok') throw new Error('not stored');
      return data.id as string;
    };
    const routes = { small: route(1e6), large: route(25e6) };
    const soon = () => new Date(Date.now() - 60_000).toISOString();
    const scenarios: [string, number, (way: Way, who: Person) => Promise<unknown>][] = [
      ['nothing new', 200, (way, who) => look(way, who, new Date(Date.now() + 60_000).toISOString())],
      ['1 record', 200, async (way, who) => { const since = new Date().toISOString(); await send(way, who, 1); await changes(way, who, 'wellness', since); }],
      ['25 records', 40, async (way, who) => { const since = new Date().toISOString(); await send(way, who, 25); await changes(way, who, 'wellness', since); }],
      ['first sync, 700 records', 5, async way => { const who = await person(); await send(way, who, 700); await look(way, who, soon()); }],
      ['route of 1 MB, up', 20, async (way, who) => put(way, who, routes.small)],
      ['route of 25 MB, up', 4, async way => put(way, await person(), routes.large)],
    ];

    /** Time the database spent working. It counts what a connection did only once that has been idle for ten seconds. */
    const databaseMs = async () => { await wait(11_000); return (await stack.admin.query("select active_time as ms from pg_stat_database where datname = 'postgres'")).rows[0].ms as number; };
    const measure = async (name: string, way: Way, times: number, work: () => Promise<unknown>) => {
      const before = await databaseMs();
      await wires[way].read(); requests = 0;
      const took: number[] = [];
      for (let i = 0; i < times; i++) { const start = performance.now(); await work(); took.push(performance.now() - start); }
      const { up, down } = await wires[way].read(), asked = requests;
      took.sort((a, b) => a - b);
      const at = (q: number) => Number(took[Math.min(took.length - 1, Math.ceil(q * took.length) - 1)]!.toFixed(1)), each = (total: number) => Math.round(total / times);
      const line = { far, name, way, times, p50: at(0.5), p95: at(0.95), p99: at(0.99), requests: asked / times, bytesUp: each(up), bytesDown: each(down), databaseMs: Number(((await databaseMs() - before) / times).toFixed(2)) };
      results.push(line);
      console.log(JSON.stringify(line));
    };

    for (const [name, times, work] of scenarios) for (const way of ['old', 'new'] as const) {
      const who = await person();
      await work(way, who);
      await measure(name, way, times, () => work(way, who));
    }
    for (const way of ['old', 'new'] as const) {
      const who = await person(), id = await put(way, who, routes.large);
      await measure('route of 25 MB, down', way, 4, () => ask(way, who, 'GET', way === 'new' ? `/v1/activities/${id}/track` : `/within_activities?select=track&id=eq.${id}&user_id=eq.${who.id}`));
    }
    // Forty phones at the same time, always different ones, each with one record, for five seconds.
    for (const way of ['old', 'new'] as const) {
      const phones: Person[] = [], took: number[] = [];
      for (let i = 0; i < 400; i++) phones.push(await person());
      let turn = 0;
      const start = performance.now();
      await Promise.all(Array.from({ length: 40 }, async () => { while (performance.now() - start < 5_000) { const who = phones[turn++ % phones.length]!, from = performance.now(); await send(way, who, 1); await look(way, who, new Date().toISOString()); took.push(performance.now() - from); } }));
      took.sort((a, b) => a - b);
      const line = { far, name: '40 phones at once, 1 record each', way, syncsPerSecond: Math.round(took.length / (performance.now() - start) * 1000), p50: Math.round(took[took.length >> 1]!), p99: Math.round(took[Math.floor(took.length * 0.99)]!) };
      results.push(line);
      console.log(JSON.stringify(line));
    }
    results.push({ far, name: 'start of the server until its first answer', way: 'new', ms: coldStartMs });
    console.log(JSON.stringify(results.at(-1)));
    child.kill();
    for (const wire of [toDatabase, wires.old, wires.new]) wire.stop();
  }
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ node: process.version, results }, null, 1));
  auth.close(); auth.closeAllConnections();
  await stack.stop();
}
