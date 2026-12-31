import { fork } from 'node:child_process';
import { here, token, type Stack } from './stack.ts';

export type Way = {
  /** Which copy of the app runs. */
  root?: string;
  /** Without it, the app talks to Supabase's API, as it did before the server. */
  server: boolean;
};
export type Phone = Awaited<ReturnType<typeof startPhone>>;

export async function startPhone(stack: Stack, seed: string, way: Way, clock: number) {
  const child = fork(here('phone.mjs'), [], { serialization: 'advanced', execArgv: ['--no-warnings', '--experimental-transform-types'], env: {
    ...process.env, APP_ROOT: way.root ?? here('../..'), POSTGREST_URL: stack.postgrestUrl, SERVER_URL: stack.url, SEED: seed, CLOCK: String(clock), TZ: 'Europe/Lisbon',
    EXPO_PUBLIC_API_URL: way.server ? 'https://api.test/' : '' } });
  const waiting = new Map<number, { resolve(value: any): void; reject(error: Error): void }>();
  let last = 0;
  await new Promise<void>((resolve, reject) => {
    child.on('exit', code => { reject(new Error(`the phone stopped (${code})`)); for (const { reject: fail } of waiting.values()) fail(new Error('the phone stopped')); });
    child.on('message', (message: { ready?: true; n: number; value?: unknown; error?: string }) => {
      if (message.ready) return resolve();
      const { resolve: done, reject: fail } = waiting.get(message.n)!;
      waiting.delete(message.n);
      if (message.error === undefined) done(message.value); else fail(new Error(message.error));
    });
  });
  const order = (name: string, args: Record<string, unknown> = {}) => new Promise<any>((resolve, reject) => {
    waiting.set(++last, { resolve, reject });
    child.send({ n: last, order: name, args });
  });
  return {
    order,
    call: (module: string, name: string, ...args: unknown[]) => order('call', { module, name, args }),
    signIn: async (user: string) => order('set', { user, token: await token(user) }),
    sql: (sql: string, ...params: unknown[]) => order('sql', { sql, params }) as Promise<any[]>,
    stop: () => { child.kill(); },
  };
}

/** Everything on a phone that a person can see, or that decides what is sent next. */
export async function contents(phone: Phone) {
  return {
    documents: (await phone.sql('SELECT id,owner,kind,updated_at,dirty,body FROM wellness_documents ORDER BY id')).map(row => ({ ...row, body: JSON.parse(row.body) })),
    activities: (await phone.sql('SELECT id,owner,status,updated_at,dirty,body FROM activities ORDER BY id')).map(row => ({ ...row, body: JSON.parse(row.body) })),
    points: (await phone.sql('SELECT activity_id,timestamp,body FROM activity_points ORDER BY activity_id,timestamp')).map(row => ({ ...row, body: JSON.parse(row.body) })),
    settings: await phone.sql('SELECT owner,goal,weight,dirty FROM activity_settings ORDER BY owner'),
    goals: await phone.sql('SELECT * FROM activity_goals ORDER BY owner'),
  };
}

export async function stored(stack: Stack) {
  const all = async (sql: string) => (await stack.admin.query(sql)).rows;
  return {
    documents: await all('select id, user_id, kind, data, deleted_at from public.within_wellness order by id'),
    activities: await all('select id, user_id, data, track, deleted_at from public.within_activities order by id'),
    settings: await all('select user_id, goal, weight, time_h, energy_kcal from public.within_activity_settings order by user_id'),
    purges: await all('select user_id, kind, at / 60000 as minute from public.within_wellness_purges order by user_id, kind'),
    shares: await all('select owner, partner, share_fertile, share_symptoms, share_pill, share_sex from public.within_cycle_shares order by 1'),
  };
}
