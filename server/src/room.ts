import type { onRequestAsyncHookHandler } from 'fastify';
import { ApiError } from './errors.ts';

/** A request or an answer of this size or less does not wait for room. */
export const LARGE = 250_000;

type Waiting = { person: string; bytes: number; start(): void };

/**
 * How many bytes of large requests are in memory at once. A long route takes up several times its size while it is read
 * and stored, so a few at the same time would end the whole server. The others wait their turn, not yet read, and then
 * are turned away. No person can take more than half, so nobody can keep everybody else out.
 */
export function makeRoom(total: number, patienceMs: number) {
  const share = total / 2;
  const held = new Map<string, number>();
  const line: Waiting[] = [];
  let used = 0;
  const holds = (person: string) => held.get(person) ?? 0;
  const next = () => {
    for (let i = 0; i < line.length;) {
      const { person, bytes, start } = line[i]!;
      // Somebody over their own share waits without holding up those behind.
      if (holds(person) + bytes > share) { i++; continue; }
      if (used + bytes > total) return;
      line.splice(i, 1);
      used += bytes;
      held.set(person, holds(person) + bytes);
      start();
    }
  };
  return {
    /** Waits for room, and answers with what gives it back. `gone` ends the wait when the phone hangs up. */
    take(person: string, size: number, gone: AbortSignal): Promise<() => void> {
      const bytes = Math.min(size, share);
      return new Promise((resolve, reject) => {
        const leave = () => {
          clearTimeout(timer);
          const at = line.indexOf(me);
          if (at >= 0) line.splice(at, 1);
          // Full because of this person: they come back later. Because of others: the app goes the other way meanwhile.
          reject(new ApiError(holds(person) + bytes > share ? 429 : 503, 'busy'));
          next();
        };
        const timer = setTimeout(leave, patienceMs);
        const me: Waiting = { person, bytes, start() {
          clearTimeout(timer);
          gone.removeEventListener('abort', leave);
          let back = false;
          resolve(() => {
            if (back) return;
            back = true;
            used -= bytes;
            const left = holds(person) - bytes;
            if (left > 0) held.set(person, left); else held.delete(person);
            next();
          });
        } };
        if (gone.aborted) return leave();
        gone.addEventListener('abort', leave, { once: true });
        line.push(me);
        next();
      });
    },
    used: () => used,
  };
}

/**
 * Follows each request, before its body is read, until it holds nothing: how many of one person there are at once, and
 * the memory they take. Gives requests their `reserve` and `answered`.
 */
export function turns(limits: { atOnce: number; memory: number; patienceMs: number; longestMs: number }): onRequestAsyncHookHandler {
  const room = makeRoom(limits.memory, limits.patienceMs);
  const busy = new Map<string, number>();
  return async (request, reply) => {
    // It hung up while its session was being checked: nobody would say again that it is over.
    if (request.raw.socket.destroyed) throw new ApiError(400, 'gone');
    const { user } = request, now = (busy.get(user) ?? 0) + 1;
    if (now > limits.atOnce) throw new ApiError(429, 'busy');
    busy.set(user, now);

    const gone = new AbortController(), closed = Promise.withResolvers<void>(), answered = Promise.withResolvers<void>();
    const longest = setTimeout(() => reply.raw.destroy(), limits.longestMs);
    reply.raw.once('close', () => { clearTimeout(longest); gone.abort(); closed.resolve(); });
    request.answered = answered.resolve;
    const taken: (() => void)[] = [];
    // Both have to end: the connection, because an answer takes memory until a slow phone has read it, and the work. What was
    // sent stays in memory while it waits for the database, and someone could send and hang up again and again.
    void Promise.all([closed.promise, answered.promise]).then(() => {
      const left = busy.get(user)! - 1;
      if (left > 0) busy.set(user, left); else busy.delete(user);
      for (const giveBack of taken) giveBack();
    });

    let kept = 0;
    request.reserve = async bytes => {
      // What came in is stored by the time of the answer, and its memory does for both. Holding it while waiting for as
      // much again, a few phones would wait for each other until all were turned away.
      const more = bytes - kept;
      if (more <= LARGE) return;
      taken.push(await room.take(user, more, gone.signal));
      kept = bytes;
    };
    // One that does not say its size counts as the largest.
    const { 'content-length': length, 'transfer-encoding': chunked } = request.headers;
    await request.reserve(chunked ? request.routeOptions.bodyLimit ?? 0 : Number(length ?? 0));
  };
}
