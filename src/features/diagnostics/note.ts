import { cleanDetail, cleanEventName, type DiagnosticEvent } from './payload';

// The list of events waiting to be sent. No native code here, so any module can note an event.

const BUFFER_LIMIT = 100;
const REPEAT_MS = 60 * 60_000;
let buffer: DiagnosticEvent[] = [];
const lastNoted = new Map<string, number>();
let onNote: ((urgent: boolean) => void) | null = null;

/** Records one event (name + optional short code). `urgent` sends it within a few seconds. */
export function noteDiagnostic(event: string, options: { detail?: unknown; urgent?: boolean } = {}) {
  const name = cleanEventName(event);
  if (!name) return;
  const detail = cleanDetail(options.detail);
  const last = buffer[buffer.length - 1];
  if (last && last.event === name && last.detail === detail && Date.now() - last.at < 2_000) return;
  buffer.push({
    event: name,
    at: Date.now(),
    ...(detail ? { detail } : {}),
  });
  if (buffer.length > BUFFER_LIMIT) buffer = buffer.slice(-BUFFER_LIMIT);
  onNote?.(options.urgent === true);
}

/** For something that fails again on every try: the same event and code is noted at most once an hour. Only a code, never the message. */
export function noteFailure(event: string, code: string) {
  const key = `${event}:${code}`, now = Date.now(), before = lastNoted.get(key);
  if (before !== undefined && now >= before && now - before < REPEAT_MS) return;
  lastNoted.set(key, now);
  noteDiagnostic(event, { detail: code });
}

export const setNoteListener = (listener: ((urgent: boolean) => void) | null) => { onNote = listener; };
export const pendingEvents = () => buffer;
export function takeEvents() { const events = buffer; buffer = []; return events; }
/** Puts events back in front of the newer ones. */
export function returnEvents(events: DiagnosticEvent[]) { buffer = [...events, ...buffer].slice(-BUFFER_LIMIT); }
