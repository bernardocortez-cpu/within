import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { supabase } from '@/features/auth/client';
import { backend } from '../backend';
import { authStorage } from '@/features/auth/storage';
import { noteDiagnostic, pendingEvents, returnEvents, setNoteListener, takeEvents } from './note';
import { mergeEvents } from './payload';

// Sends technical diagnostics (event names, short error codes) to the `client_diagnostics` table so the
// team can see why something fails on a phone. Runs on its own: no screens, no prompts, never blocks the app.
// What the person writes or records (text, photos, health values, locations) is never sent.

const MIN_GAP_MS = 60_000;
const FOREGROUND_GAP_MS = 5 * 60_000;
const SAVE_DELAY_MS = 2_000;
const SINCE_KEY = 'horus.diagnostics.since.v1';

let installed = false;
let userId: string | null = null;
let lastFlushAt = 0;
let flushing = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

// What is waiting to be sent survives a crash. Codes only, in the cache folder, which is not backed up.
const waitingFile = () => new File(Paths.cache, 'within-diagnostics.json');
function saveWaiting() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  try { waitingFile().write(JSON.stringify(pendingEvents())); } catch { /* diagnostics must never affect the app */ }
}
function loadWaiting() {
  try {
    const file = waitingFile();
    const stored: unknown = file.exists ? JSON.parse(file.textSync()) : null;
    if (Array.isArray(stored)) returnEvents(mergeEvents(stored));
  } catch { /* an unreadable file is only lost diagnostics */ }
}

function scheduleFlush(delayMs: number) {
  if (timer) return;
  timer = setTimeout(() => { timer = null; void flushDiagnostics(); }, delayMs);
}

async function readSince() {
  const stored = Number(await authStorage.getItem(SINCE_KEY).catch(() => null));
  return Number.isFinite(stored) && stored > 0 ? stored : 0;
}

async function flushDiagnostics() {
  if (flushing || !supabase || !userId) return;
  if (Date.now() - lastFlushAt < MIN_GAP_MS) { scheduleFlush(MIN_GAP_MS - (Date.now() - lastFlushAt) + 500); return; }
  flushing = true;
  lastFlushAt = Date.now();
  const sending = takeEvents();
  try {
    const since = await readSince();
    const events = mergeEvents(sending).filter(item => item.at > since);
    if (!events.length) return;
    const { error } = await backend.diagnostics({
      platform: 'ios',
      app_version: String(Constants.expoConfig?.version ?? '').slice(0, 20) || null,
      app_build: (String(Constants.platform?.ios?.buildNumber ?? '').slice(0, 20) || null),
      os_version: String(Platform.Version).slice(0, 40),
      events,
    });
    if (error) throw error;
    await authStorage.setItem(SINCE_KEY, String(Math.max(...events.map(item => item.at)))).catch(() => undefined);
  } catch {
    // Keep what was not sent (bounded) and try again later; diagnostics must never affect the app.
    returnEvents(sending);
  } finally {
    flushing = false;
    saveWaiting();
  }
}

/** Call once at app start. Safe to call again. */
export function installDiagnostics() {
  if (installed) return;
  installed = true;
  loadWaiting();
  setNoteListener(urgent => {
    if (urgent) { saveWaiting(); scheduleFlush(5_000); }
    else saveTimer ??= setTimeout(saveWaiting, SAVE_DELAY_MS);
  });

  // Uncaught JavaScript errors (name and a short cleaned message only).
  const errorUtils = (globalThis as { ErrorUtils?: { getGlobalHandler(): (error: unknown, fatal?: boolean) => void; setGlobalHandler(handler: (error: unknown, fatal?: boolean) => void): void } }).ErrorUtils;
  const previous = errorUtils?.getGlobalHandler();
  errorUtils?.setGlobalHandler((error, fatal) => {
    const e = error as { name?: unknown; message?: unknown } | null;
    noteDiagnostic(fatal ? 'js_fatal' : 'js_error', { detail: `${typeof e?.name === 'string' ? e.name : 'Error'}: ${typeof e?.message === 'string' ? e.message : ''}`, urgent: true });
    previous?.(error, fatal);
  });

  // Warnings and errors the app itself tags with "Within …": the tag and a short cleaned message.
  for (const level of ['warn', 'error'] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      original(...args);
      try {
        const [tag, second] = args;
        if (typeof tag !== 'string' || !tag.startsWith('Within')) return;
        const text = second instanceof Error ? second.message : typeof second === 'string' ? second : '';
        noteDiagnostic(level === 'error' ? 'app_error' : 'app_warn', { detail: `${tag} ${text}` });
      } catch { /* never let reporting break logging */ }
    };
  }

  AppState.addEventListener('change', state => {
    if (state === 'active' && Date.now() - lastFlushAt > FOREGROUND_GAP_MS) scheduleFlush(3_000);
  });
}

/** Tells the reporter who is signed in (null when signed out) and schedules the first upload. */
export function setDiagnosticsUser(id: string | null) {
  userId = id;
  if (id) scheduleFlush(15_000);
}
