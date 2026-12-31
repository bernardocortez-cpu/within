// Technical diagnostics sent to the Within team: event names and short error codes only.
// Never text the person wrote, photos, locations, health values or account details.

export type DiagnosticEvent = { event: string; at: number; detail?: string };

const MAX_EVENTS_PER_UPLOAD = 300;
const MAX_DETAIL = 120;

/** Keeps a free-text detail short and strips what could identify someone (emails, links, long numbers, tokens). */
export function cleanDetail(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const text = raw
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, '[token]')
    .replace(/\d{6,}/g, '[n]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_DETAIL);
  return text || undefined;
}

export function cleanEventName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().slice(0, 60);
  return /^[a-z0-9_.:-]+$/i.test(name) ? name : null;
}

/** Validates one event; returns null when it is not usable. */
export function normalizeEvent(input: unknown): DiagnosticEvent | null {
  if (!input || typeof input !== 'object') return null;
  const item = input as Record<string, unknown>;
  const event = cleanEventName(item.event);
  const at = Number(item.at);
  if (!event || !Number.isFinite(at) || at <= 0) return null;
  const detail = cleanDetail(item.detail);
  return {
    event,
    at: Math.round(at),
    ...(detail ? { detail } : {}),
  };
}

/** Joins events in time order, drops invalid ones and keeps the newest MAX_EVENTS_PER_UPLOAD. */
export function mergeEvents(...lists: unknown[][]): DiagnosticEvent[] {
  const events = lists.flat().map(normalizeEvent).filter((event): event is DiagnosticEvent => event !== null);
  events.sort((a, b) => a.at - b.at);
  return events.slice(-MAX_EVENTS_PER_UPLOAD);
}
