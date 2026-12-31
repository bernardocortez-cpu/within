/**
 * Why an upload failed. Only `rejected` is about the record itself: the sync loop keeps that record on the
 * phone and carries on. Every other cause affects all records, so the loop stops and reports it.
 */
export type SyncFailure = 'offline' | 'session' | 'not-ready' | 'server' | 'rejected';

/** `status` is the HTTP status from supabase-js; it is 0 when the request never reached the server. */
export function classifySyncError(error: { code?: string }, status?: number): SyncFailure {
  const code = error.code ?? '';
  if (code === 'PGRST205' || code === 'PGRST202' || code === '42P01' || code === '42883') return 'not-ready';
  if (status === 401 || code === 'PGRST301' || code === 'PGRST303') return 'session';
  if (!status) return 'offline';
  if (status === 408 || status === 429 || status >= 500) return 'server';
  // Data exceptions, constraint violations, explicit raises and row level security.
  if (/^(22|23)[0-9A-Z]{3}$/.test(code) || code === 'P0001' || code === '42501') return 'rejected';
  return [400, 403, 409, 413, 422].includes(status) ? 'rejected' : 'server';
}
