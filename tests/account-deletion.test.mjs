import { registerHooks } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

// The real deletion, with everything around it standing in.
const world = globalThis.deletionWorld = { deletion: null, auth: null, cleaned: [], signedOut: 0 };
const fakes = {
  'expo-apple-authentication': 'export const signInAsync=async()=>({});',
  './client': `const w=globalThis.deletionWorld;export const supabase={auth:{getSession:async()=>({data:{session:{user:{app_metadata:{}}}}}),getUser:async()=>({error:w.auth}),signOut:async()=>{w.signedOut++;return {error:null}}}};`,
  '../backend': 'export const backend={deleteAccount:async()=>({error:globalThis.deletionWorld.deletion})};',
  '../activity/tracking': 'export const pauseForAccountChange=async()=>{globalThis.deletionWorld.paused=true};',
  '../activity/store': 'export const clearActivityAccountData=async id=>{globalThis.deletionWorld.cleaned.push(id)};',
  '../activity/live-activity': 'export const endRunLiveActivity=async()=>{globalThis.deletionWorld.liveEnded=true};',
  './leftovers': 'export const clearLeftovers=async id=>{globalThis.deletionWorld.leftovers=id};',
  '../reminders/daily': 'export const cancelDailyReminders=async()=>{};',
};
registerHooks({
  resolve: (name, context, next) => context.parentURL?.endsWith('/account-deletion.ts') && fakes[name] ? { url: `fake:${name}`, shortCircuit: true } : next(name, context),
  load: (url, context, next) => url.startsWith('fake:') ? { format: 'module', source: fakes[url.slice(5)], shortCircuit: true } : next(url, context),
});
const { deleteAccountAndData } = await import('../src/features/auth/account-deletion.ts');

test('an account that is gone leaves the phone too, also when the answer that said so got lost', async () => {
  world.deletion = { code: 'unauthorized' };
  world.auth = { code: 'user_not_found' };
  await deleteAccountAndData('me');
  assert.deepEqual([world.cleaned, world.signedOut], [['me'], 1]);
  assert.deepEqual([world.paused, world.liveEnded, world.leftovers], [true, true, 'me']);
});

test('an account that is still there, or that nobody can say is gone, keeps everything on the phone', async () => {
  for (const auth of [null, { code: 'session_not_found' }, { name: 'AuthRetryableFetchError' }]) {
    world.cleaned = []; world.signedOut = 0; world.auth = auth;
    await assert.rejects(deleteAccountAndData('me'), /deletion_failed/);
    assert.deepEqual([world.cleaned, world.signedOut], [[], 0]);
  }
});
