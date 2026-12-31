import { supabase } from '../auth/client';
import { classifySyncError } from '../activity/sync-error';
import type { Backend, Changed, PutActivity, Reply, Scopes, Settings, Stored } from './types';

/*
 * The way before the Node server: the same database functions, called through Supabase's own API. It stays as the way
 * back while the server proves itself, and goes away with `supabase/functions` after that.
 */

const PAGE = 200;
const client = () => supabase!;
const reply = <T>(result: { data?: unknown; error: { code?: string } | null; status: number }) => ({ data: (result.data ?? null) as T | null, error: result.error, status: result.status });
const rpc = async <T>(name: string, args?: Record<string, unknown>): Promise<Reply<T>> => reply<T>(await client().rpc(name, args));
const scopeArgs = (s: Scopes) => ({ p_fertile: s.fertile, p_symptoms: s.symptoms, p_pill: s.pill, p_sex: s.sex });

export const direct: Backend = {
  async putWellness(documents) {
    const stored: Stored[] = [];
    let status = 0;
    for (const document of documents) {
      const result = await client().rpc('within_put_wellness', { p_id: document.id, p_kind: document.kind, p_data: document });
      status = result.status;
      if (!result.error) stored.push({ status: 'ok' });
      else if (classifySyncError(result.error, result.status) === 'rejected') stored.push({ status: 'rejected', code: result.error.code || String(result.status) });
      else return { data: stored, error: result.error, status };
    }
    return { data: stored, error: null, status };
  },
  async changes(owner, table, { since, after }) {
    let query = client().from(table).select(`id,${table === 'within_wellness' ? 'kind,' : ''}data,updated_at`).eq('user_id', owner);
    if (after) query = query.gte('updated_at', after.updated_at).or(`updated_at.gt."${after.updated_at}",id.gt.${after.id}`);
    else if (since) query = query.gte('updated_at', since);
    const { data, error, status } = await query.order('updated_at').order('id').limit(PAGE);
    const rows = (data ?? []) as unknown as Changed[];
    return { data: error ? null : { rows, more: rows.length === PAGE }, error, status };
  },
  async purges(owner) { return reply(await client().from('within_wellness_purges').select('kind,at').eq('user_id', owner)); },
  purge: (kinds, at) => rpc('within_purge_wellness', { p_kinds: kinds, p_at: at }),
  putActivity: (id, data, track) => rpc<PutActivity>('within_put_activity', { p_id: id, p_data: data, p_track: track }),
  async track(owner, id) {
    const { data, error, status } = await client().from('within_activities').select('track').eq('id', id).eq('user_id', owner).single();
    return { data: data?.track ?? null, error, status };
  },
  async settings(owner) { return reply<Settings & { updated_at: string }>(await client().from('within_activity_settings').select('*').eq('user_id', owner).maybeSingle()); },
  async putSettings(owner, settings) { return reply(await client().from('within_activity_settings').upsert({ user_id: owner, ...settings })); },
  shareStatus: () => rpc('within_share_status'),
  shareView: () => rpc('within_share_view'),
  shareInvite: scopes => rpc('within_share_invite', scopeArgs(scopes)),
  shareAccept: code => rpc('within_share_accept', { p_code: code }),
  shareScopes: scopes => rpc('within_share_scopes', scopeArgs(scopes)),
  shareEnd: role => rpc('within_share_end', { p_role: role }),
  async diagnostics(batch) { return reply(await client().from('client_diagnostics').insert(batch)); },
  async deleteAccount(appleCode) {
    const { error } = await client().functions.invoke('delete-account', appleCode ? { body: { apple_authorization_code: appleCode } } : undefined);
    return { data: null, error, status: error ? Number((error as { context?: { status?: number } }).context?.status ?? 0) : 200 };
  },
};
