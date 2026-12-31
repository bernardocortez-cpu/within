/** What the server answers. `status` is the HTTP status, 0 when the request never got there. */
export type Reply<T> = { data: T | null; error: { code?: string } | null; status: number };
export type Changed = { id: string; updated_at: string };
export type Table = 'within_wellness' | 'within_activities';
/** Where a download starts: what changed since a moment, or after the last row of the page before. */
type From = { since?: string | null; after?: Changed | null };
export type Stored = { status: 'ok' } | { status: 'stale'; data: unknown } | { status: 'rejected'; code: string };
export type PutActivity = { status: 'ok' | 'need_track' } | { status: 'stale'; data: unknown };
export type Settings = { goal: number | null; weight: number | null; time_h: number | null; energy_kcal: number | null };
export type Scopes = { fertile: boolean; symptoms: boolean; pill: boolean; sex: boolean };
type Batch = { platform: string; app_version: string | null; app_build: string | null; os_version: string; events: unknown[] };

/** Everything the app asks of its server. Signing in and photos go to Supabase directly. */
export type Backend = {
  /** Answers in the order of `documents`. Fewer answers than documents, with an error: the others were not sent. */
  putWellness(documents: { id: string; kind: string }[]): Promise<Reply<Stored[]>>;
  /** One page, oldest change first. */
  changes(owner: string, table: Table, from: From): Promise<Reply<{ rows: Changed[]; more: boolean }>>;
  purges(owner: string): Promise<Reply<{ kind: string; at: number }[]>>;
  purge(kinds: string[], at: number): Promise<Reply<null>>;
  putActivity(id: string, data: unknown, track: unknown[] | null): Promise<Reply<PutActivity>>;
  track(owner: string, id: string): Promise<Reply<unknown>>;
  settings(owner: string): Promise<Reply<Settings & { updated_at: string }>>;
  putSettings(owner: string, settings: Settings): Promise<Reply<null>>;
  shareStatus(): Promise<Reply<unknown>>;
  shareView(): Promise<Reply<unknown>>;
  shareInvite(scopes: Scopes): Promise<Reply<unknown>>;
  shareAccept(code: string): Promise<Reply<unknown>>;
  shareScopes(scopes: Scopes): Promise<Reply<null>>;
  shareEnd(role: 'owner' | 'partner'): Promise<Reply<null>>;
  diagnostics(batch: Batch): Promise<Reply<null>>;
  deleteAccount(appleCode: string | null): Promise<Reply<null>>;
};
