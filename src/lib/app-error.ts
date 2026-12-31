import { noteFailure } from '@/features/diagnostics/note';

/**
 * The sentence to show for a failure. The app's own errors are plain `Error`s already written for the person. Anything
 * else (SQLite, a native module, a bug) has a code or another name: only that code goes to diagnostics and the person
 * reads the fallback.
 */
export function appMessage(cause: unknown, fallback: string): string {
  if (!(cause instanceof Error) || !cause.message) return fallback;
  const code = (cause as { code?: unknown }).code;
  if (code === undefined && cause.name === 'Error') return cause.message;
  // SQLite names its own reason only inside the message.
  const sqlite = /error code (\d+)/i.exec(cause.message)?.[1];
  noteFailure('screen_error', sqlite ? `sqlite ${sqlite}` : String(code ?? cause.name));
  return fallback;
}
