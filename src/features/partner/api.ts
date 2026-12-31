import { backend } from '../backend';
import type { Reply } from '../backend/types';
import { supabase } from '../auth/client';
import { syncWellness } from '../wellness/sync';
import { parseStatus, parseView, type Scopes } from './rules';

// The rules are in the within_share_* functions of the database. Nothing read here is ever written to the phone.

/** 'unavailable' while the database does not have the functions; 'offline' for everything else that fails. */
export class ShareError extends Error {
  constructor(readonly reason: 'unavailable' | 'offline') { super(reason); }
}

async function answer(asked: Promise<Reply<unknown>>): Promise<unknown> {
  if (!supabase) throw new ShareError('unavailable');
  const { data, error } = await asked;
  if (error) throw new ShareError(error.code === 'PGRST202' ? 'unavailable' : 'offline');
  return data;
}

const statusOf = (raw: unknown) => (raw && typeof raw === 'object' && 'status' in raw ? String((raw as { status: unknown }).status) : '');

export const shareStatus = async () => parseStatus(await answer(backend.shareStatus()));
export const sharedView = async () => parseView(await answer(backend.shareView()));
export const setScopes = async (scopes: Scopes) => { await answer(backend.shareScopes(scopes)); };
export const endShare = async (role: 'owner' | 'partner') => { await answer(backend.shareEnd(role)); };

export async function createInvite(owner: string, scopes: Scopes) {
  // The server only invites when it knows the cycle is on; a change still waiting to be sent goes first.
  await syncWellness(owner).catch(() => undefined);
  const raw = await answer(backend.shareInvite(scopes)) as { code?: unknown } | null;
  return { status: statusOf(raw) as 'ok' | 'cycle_off' | 'already_shared', code: typeof raw?.code === 'string' ? raw.code : '' };
}

export const acceptCode = async (code: string) => statusOf(await answer(backend.shareAccept(code))) as 'ok' | 'invalid' | 'too_many' | 'own_code' | 'already_partner';
