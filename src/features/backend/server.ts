import { supabase } from '../auth/client';
import type { Backend, Reply } from './types';

/** The Node server (`server/`). Same shape of answers as Supabase's API, so the rest of the app does not notice. */
export function serverBackend(base: string): Backend {
  async function ask<T>(method: string, path: string, body?: unknown, timeoutMs = 20_000, owner?: string): Promise<Reply<T>> {
    const session = (await supabase?.auth.getSession())?.data.session, token = session?.access_token;
    // No session at hand, or no connection to renew it: not an answer of the server. And the server only knows who is signed
    // in now: if that changed during a sync, what is about the account before must not reach this one.
    if (!token) return { data: null, error: { code: '' }, status: 0 };
    if (owner && session.user.id !== owner) return { data: null, error: { code: 'account_changed' }, status: 0 };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const answer = await fetch(`${base}/v1${path}`, {
        method, signal: controller.signal,
        headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const text = await answer.text();
      if (answer.ok) return { data: text ? JSON.parse(text) as T : null, error: null, status: answer.status };
      let code = '';
      // A proxy in front of the server may answer with a page instead of JSON.
      try { code = String((JSON.parse(text) as { code?: unknown }).code ?? ''); } catch { /* the status is enough */ }
      return { data: null, error: { code }, status: answer.status };
    } catch {
      return { data: null, error: { code: '' }, status: 0 };
    } finally {
      clearTimeout(timer);
    }
  }
  const pick = async <T>(answer: Promise<Reply<Record<string, unknown>>>, name: string): Promise<Reply<T>> => {
    const { data, error, status } = await answer;
    return { data: (data?.[name] ?? null) as T | null, error, status };
  };

  return {
    putWellness: documents => pick(ask('POST', '/wellness', { documents }), 'results'),
    changes(owner, table, { since, after }) {
      const query = after ? `?afterAt=${encodeURIComponent(after.updated_at)}&afterId=${after.id}` : since ? `?since=${encodeURIComponent(since)}` : '';
      return ask('GET', `/${table === 'within_wellness' ? 'wellness' : 'activities'}/changes${query}`, undefined, 60_000, owner);
    },
    purges: owner => pick(ask('GET', '/wellness/purges', undefined, undefined, owner), 'purges'),
    purge: (kinds, at) => ask('POST', '/wellness/purges', { kinds, at }),
    // A long route on a slow connection takes its time.
    putActivity: (id, data, track) => ask('PUT', `/activities/${id}`, { data, track }, track ? 120_000 : 20_000),
    track: (owner, id) => pick(ask('GET', `/activities/${id}/track`, undefined, 120_000, owner), 'track'),
    settings: owner => pick(ask('GET', '/activity-settings', undefined, undefined, owner), 'settings'),
    putSettings: (owner, settings) => ask('PUT', '/activity-settings', settings, undefined, owner),
    shareStatus: () => pick(ask('GET', '/cycle-share'), 'share'),
    shareView: () => pick(ask('GET', '/cycle-share/view'), 'view'),
    shareInvite: scopes => ask('POST', '/cycle-share/invite', scopes),
    shareAccept: code => ask('POST', '/cycle-share/accept', { code }),
    shareScopes: scopes => ask('PUT', '/cycle-share/scopes', scopes),
    shareEnd: role => ask('DELETE', `/cycle-share/${role}`),
    diagnostics: batch => ask('POST', '/diagnostics', batch),
    deleteAccount: async appleCode => {
      const { error, status } = await ask('POST', '/account/deletion', appleCode ? { apple_authorization_code: appleCode } : {}, 60_000);
      return { data: null, error, status };
    },
  };
}
