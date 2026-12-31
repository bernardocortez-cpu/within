// A phone in a process of its own: the real sync code of the app over a real SQLite, without the parts that need iOS.
// It obeys messages: load a module of the app and call it, read its database, change its connection.
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const { APP_ROOT, POSTGREST_URL, SERVER_URL, SEED, CLOCK } = process.env;
const root = pathToFileURL(`${APP_ROOT}/`);

// The same ids and moments in every run, so that two runs can be compared letter by letter.
let clock = Number(CLOCK), ids = 0;
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) { if (args.length) super(...args); else super(++clock); }
  static now() { return ++clock; }
};
const phone = globalThis.phone = {
  user: null, token: null, network: 'ok', requests: [],
  uuid: () => `${SEED}0000000-0000-4000-a000-${String(++ids).padStart(12, '0')}`,
};

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input instanceof Request ? input.url : input), toServer = url.startsWith('https://api.test');
  const { network } = phone;
  phone.requests.push(`${toServer ? 'server' : 'direct'} ${init.method ?? 'GET'} ${new URL(url).pathname.replace(/[0-9a-f-]{36}/, ':id')}`);
  if (network === 'offline' || (toServer && network === 'server-down')) throw new TypeError('Network request failed');
  if (toServer && network === 'bad-gateway') return new Response('<html>502</html>', { status: 502 });
  if (toServer && network === 'no-routes') return new Response('{"code":"unknown_route"}', { status: 404 });
  const { signal, ...rest } = init;
  const answer = await realFetch(toServer ? url.replace('https://api.test', SERVER_URL) : url.replace('https://project.test/rest/v1', POSTGREST_URL), rest);
  // It arrived and was done, but the phone never knew.
  if (toServer && network === 'answers-lost') { await answer.arrayBuffer(); throw new TypeError('Network request failed'); }
  return answer;
};

const { createClient } = createRequire(new URL('package.json', root))('@supabase/supabase-js');
phone.client = createClient('https://project.test', 'key', { accessToken: async () => phone.token });

const stubs = {
  'react-native': `export const Platform={OS:'ios',Version:'26'}; export const AppState={addEventListener(){}};`,
  expo: `export const requireNativeModule=()=>({excludeAsync:async()=>0});`,
  'expo-crypto': `import {createHash} from 'node:crypto'; export const randomUUID=()=>globalThis.phone.uuid(); export const CryptoDigestAlgorithm={SHA256:'sha256'}; export const digestStringAsync=async(a,s)=>createHash(a).update(s).digest('hex');`,
  'expo-sqlite': `import {DatabaseSync} from 'node:sqlite'; const c=new DatabaseSync(':memory:'); const tx={async execAsync(s){c.exec(s)},async runAsync(s,...p){return c.prepare(s).run(...p)},async getFirstAsync(s,...p){return c.prepare(s).get(...p)??null},async getAllAsync(s,...p){return c.prepare(s).all(...p)},async withExclusiveTransactionAsync(w){c.exec('BEGIN IMMEDIATE');try{await w(tx);c.exec('COMMIT')}catch(e){c.exec('ROLLBACK');throw e}}};export async function openDatabaseAsync(){return tx;}`,
};
const auth = `const p=globalThis.phone; export const authStorage={getItem:async()=>null,setItem:async()=>{},removeItem:async()=>{}};
  export const supabase={auth:{getSession:async()=>({data:{session:p.user?{access_token:p.token,user:{id:p.user,app_metadata:{}}}:null}})},rpc:(...a)=>p.client.rpc(...a),from:t=>p.client.from(t)};`;
await import(new URL('tests/ts-resolve.mjs', root).href);
registerHooks({
  resolve: (specifier, context, next) => specifier in stubs ? { url: `test-stub:${specifier}`, shortCircuit: true } : next(specifier, context),
  load(url, context, next) {
    if (url.endsWith('/src/features/auth/client.ts')) return { format: 'module', source: auth, shortCircuit: true };
    if (url.startsWith('test-stub:')) return { format: 'module', source: stubs[url.slice(10)], shortCircuit: true };
    return next(url, context);
  },
});
const load = path => import(new URL(`src/features/${path}.ts`, root).href);

const orders = {
  set({ clock: moment, ...change }) { if (moment !== undefined) clock = moment; Object.assign(phone, change); },
  async call({ module, name, args }) { return (await load(module))[name](...args); },
  /** Changes a record as a screen would: the fields given are merged into it. */
  async change({ id, owner, kind, fields }) { await (await load('wellness/store')).changeDocument(id, owner, kind, data => ({ ...data, ...fields })); },
  async changeActivity({ id, owner, fields }) { await (await load('activity/store')).updateActivity(id, owner, activity => ({ ...activity, ...fields })); },
  async sql({ sql, params = [] }) { return (await (await load('activity/store')).db()).getAllAsync(sql, ...params); },
  async diagnostics() {
    const { pendingEvents } = await load('diagnostics/note');
    return pendingEvents();
  },
  takeRequests() { return phone.requests.splice(0); },
};
process.on('message', async ({ n, order, args }) => {
  try { process.send({ n, value: await orders[order](args ?? {}) }); }
  catch (error) { process.send({ n, error: error.message }); }
});
process.send({ ready: true });
