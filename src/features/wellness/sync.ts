import { supabase } from "../auth/client";
import { db, notify, transaction } from "../activity/store";
import { noteFailure } from "../diagnostics/note";
import { backend, recordsPerRequest } from "../backend";
import { PullError, pullChanges, sameDocument, type PulledRow } from "../sync/pull";
import { validWellnessDocument } from "./validation";
import { classifySyncError, type SyncFailure } from "../activity/sync-error";
import type { WellnessDocument } from "./model";
import { strings } from '@/i18n';
const s = strings({
  pt: {
    offline: "Sem ligação. Os registos estão guardados e voltam a sincronizar automaticamente.",
    session: "A tua sessão expirou. Inicia sessão outra vez para sincronizar. Os registos estão neste telemóvel.",
    notReady: "A sincronização destes registos ainda não está disponível. Estão guardados neste telemóvel.",
    server: "O servidor não respondeu. Os registos estão guardados e voltam a sincronizar automaticamente.",
    refreshFailed: "Não foi possível atualizar a conta. Os teus registos locais continuam disponíveis.",
    refused: (n: number) => n === 1
      ? 'Há 1 registo que a conta não aceitou. Fica guardado neste telemóvel; os restantes foram sincronizados.'
      : `Há ${n} registos que a conta não aceitou. Ficam guardados neste telemóvel; os restantes foram sincronizados.`,
  },
  en: {
    offline: "No connection. Your records are saved and will sync again automatically.",
    session: "Your session expired. Sign in again to sync. Your records are on this phone.",
    notReady: "Syncing these records isn't available yet. They're saved on this phone.",
    server: "The server didn't respond. Your records are saved and will sync again automatically.",
    refreshFailed: "Couldn't update your account. Your local records are still available.",
    refused: (n: number) => n === 1
      ? 'Your account didn\'t accept 1 record. It stays saved on this phone; the others were synced.'
      : `Your account didn't accept ${n} records. They stay saved on this phone; the others were synced.`,
  },
  es: {
    offline: "Sin conexión. Los registros están guardados y volverán a sincronizarse automáticamente.",
    session: "Tu sesión ha caducado. Vuelve a iniciar sesión para sincronizar. Los registros están en este móvil.",
    notReady: "La sincronización de estos registros todavía no está disponible. Están guardados en este móvil.",
    server: "El servidor no ha respondido. Los registros están guardados y volverán a sincronizarse automáticamente.",
    refreshFailed: "No se ha podido actualizar la cuenta. Tus registros locales siguen disponibles.",
    refused: (n: number) => n === 1
      ? 'La cuenta no ha aceptado 1 registro. Se queda guardado en este móvil; los demás se han sincronizado.'
      : `La cuenta no ha aceptado ${n} registros. Se quedan guardados en este móvil; los demás se han sincronizado.`,
  },
  fr: {
    offline: "Pas de connexion. Tes données sont enregistrées et se synchroniseront automatiquement.",
    session: "Ta session a expiré. Reconnecte-toi pour synchroniser. Tes données sont sur ce téléphone.",
    notReady: "La synchronisation de ces données n'est pas encore disponible. Elles sont enregistrées sur ce téléphone.",
    server: "Le serveur n'a pas répondu. Tes données sont enregistrées et se synchroniseront automatiquement.",
    refreshFailed: "Impossible de mettre à jour le compte. Tes données locales restent disponibles.",
    refused: (n: number) => n === 1
      ? 'Le compte n\'a pas accepté 1 élément. Il reste enregistré sur ce téléphone ; les autres ont été synchronisés.'
      : `Le compte n'a pas accepté ${n} éléments. Ils restent enregistrés sur ce téléphone ; les autres ont été synchronisés.`,
  },
  de: {
    offline: "Keine Verbindung. Deine Einträge sind gespeichert und werden automatisch synchronisiert.",
    session: "Deine Sitzung ist abgelaufen. Melde dich erneut an, um zu synchronisieren. Deine Einträge sind auf diesem Handy.",
    notReady: "Diese Einträge können noch nicht synchronisiert werden. Sie sind auf diesem Handy gespeichert.",
    server: "Der Server hat nicht geantwortet. Deine Einträge sind gespeichert und werden automatisch synchronisiert.",
    refreshFailed: "Das Konto konnte nicht aktualisiert werden. Deine lokalen Einträge sind weiterhin verfügbar.",
    refused: (n: number) => n === 1
      ? '1 Eintrag wurde vom Konto nicht angenommen. Er bleibt auf diesem Handy gespeichert; die anderen wurden synchronisiert.'
      : `${n} Einträge wurden vom Konto nicht angenommen. Sie bleiben auf diesem Handy gespeichert; die anderen wurden synchronisiert.`,
  },
  it: {
    offline: "Nessuna connessione. Le voci sono salvate e verranno sincronizzate di nuovo automaticamente.",
    session: "La sessione è scaduta. Accedi di nuovo per sincronizzare. Le voci sono su questo telefono.",
    notReady: "La sincronizzazione di queste voci non è ancora disponibile. Sono salvate su questo telefono.",
    server: "Il server non ha risposto. Le voci sono salvate e verranno sincronizzate di nuovo automaticamente.",
    refreshFailed: "Impossibile aggiornare l'account. Le voci locali restano disponibili.",
    refused: (n: number) => n === 1
      ? 'L\'account non ha accettato 1 voce. Resta salvata su questo telefono; le altre sono state sincronizzate.'
      : `L'account non ha accettato ${n} voci. Restano salvate su questo telefono; le altre sono state sincronizzate.`,
  },
});

let tail: Promise<unknown> = Promise.resolve();
const UPLOAD_FAILURE: Record<Exclude<SyncFailure, "rejected">, string> = {
  offline: s.offline,
  session: s.session,
  "not-ready": s.notReady,
  server: s.server,
};
/** Sends what is waiting and downloads what changed. Returns whether anything on this phone changed. */
export function syncWellness(owner: string): Promise<boolean> {
  const next = tail.then(() => synchronize(owner)).then((changed) => {
    if (changed) notify("wellness");
    return changed;
  }, (error) => {
    // Part of it may have been stored before it failed.
    notify("wellness");
    throw error;
  });
  tail = next.catch(() => undefined);
  return next;
}
/** Whether someone keeps a cycle log is private, so diagnostics never say it. */
const kindLabel = (d: WellnessDocument | null) => d?.kind && !d.kind.startsWith("cycle-") ? d.kind : "record";
/** Daily health numbers and the cycle log that the server refuses stay on the phone, and must not block or alarm the other records. */
const isQuiet = (d: WellnessDocument) => d.kind === "body-day" || d.kind.startsWith("cycle-");
type Waiting = { d: WellnessDocument; body: string };
/** How many of the next records go together: up to `most`, and about 1 MB. */
function fitting(waiting: Waiting[], most: number) {
  let count = 1, size = waiting[0].body.length;
  while (count < Math.min(most, waiting.length) && (size += waiting[count].body.length) <= 1_000_000) count++;
  return count;
}
/**
 * The account has this record. `newer` is what another phone wrote after it: that version stays, here too, unless this one
 * was edited meanwhile. Returns whether anything on this phone changed.
 */
async function markSent(owner: string, d: WellnessDocument, body: string, newer: unknown): Promise<boolean> {
  const winner = newer as WellnessDocument | null;
  const take = winner && validWellnessDocument(winner, owner, d.id) && winner.kind === d.kind;
  await transaction(async (tx) => {
    if (take) await tx.runAsync("UPDATE wellness_documents SET updated_at=?,body=?,dirty=0 WHERE id=? AND owner=? AND body=?", winner.updatedAt, JSON.stringify(winner), d.id, owner, body);
    else await tx.runAsync("UPDATE wellness_documents SET dirty=0 WHERE id=? AND owner=? AND body=?", d.id, owner, body);
  });
  return Boolean(take);
}
async function synchronize(owner: string): Promise<boolean> {
  if (!supabase) return false;
  if ((await supabase.auth.getSession()).data.session?.user.id !== owner)
    return false;
  const { removed, news } = await applyPurges(owner), changed = removed > 0, there = new Set<string>();
  const c = await db(),
    rows = await c.getAllAsync<{ id: string; body: string }>(
      "SELECT id,body FROM wellness_documents WHERE owner=? AND dirty=1",
      owner,
    );
  // A record the account refuses stays on the phone and must not hold back the others.
  let refused = 0, stored = changed;
  const waiting: Waiting[] = [];
  for (const row of rows) {
    let d: WellnessDocument;
    try {
      d = JSON.parse(row.body) as WellnessDocument;
    } catch {
      refused++;
      continue;
    }
    // Strength sessions no longer exist in the app. One left from an old version stays on the phone and is not sent.
    if ((d?.kind as string) === "strength-session") {
      await transaction(async (tx) => { await tx.runAsync("UPDATE wellness_documents SET dirty=0 WHERE id=? AND owner=?", row.id, owner); });
      continue;
    }
    if (!validWellnessDocument(d, owner, row.id)) {
      noteFailure("sync_wellness", `invalid ${kindLabel(d)}`);
      refused++;
      continue;
    }
    waiting.push({ d, body: row.body });
  }
  // Above 0 after a refusal of a whole request: that many records go one by one, to find the one it is about.
  let alone = 0;
  while (waiting.length) {
    if ((await supabase.auth.getSession()).data.session?.user.id !== owner) return stored;
    const sending = waiting.splice(0, alone > 0 ? 1 : fitting(waiting, recordsPerRequest()));
    if (alone > 0) alone--;
    const { data, error, status } = await backend.putWellness(sending.map((item) => item.d));
    const answers = data ?? [];
    for (const [index, answer] of answers.entries()) {
      const { d, body } = sending[index];
      if (answer.status !== "rejected") {
        if (await markSent(owner, d, body, answer.status === "stale" ? answer.data : null)) stored = true;
        continue;
      }
      noteFailure("sync_wellness", `rejected ${answer.code} ${kindLabel(d)}`);
      if (!isQuiet(d)) refused++;
    }
    if (!error) continue;
    const failure = classifySyncError(error, status), left = sending.slice(answers.length);
    if (failure === "offline") throw new Error(UPLOAD_FAILURE.offline);
    noteFailure("sync_wellness", `${failure} ${error.code || status} ${left.length === 1 ? kindLabel(left[0].d) : "several"}`);
    if (failure === "rejected" && left.length > 1) {
      alone = left.length;
      waiting.unshift(...left);
      continue;
    }
    if (left.every((item) => isQuiet(item.d))) continue;
    if (failure !== "rejected") throw new Error(UPLOAD_FAILURE[failure]);
    refused++;
  }
  const pulled = await pullChanges<PulledRow & { kind: string; data: WellnessDocument }>(owner, "within_wellness", async (tx, row) => {
    const d = row.data;
    there.add(row.id);
    if (!validWellnessDocument(d, owner, row.id) || d.kind !== row.kind) return "same";
    const local = await tx.getFirstAsync<{ dirty: number; updated_at: number; body: string }>(
      "SELECT dirty,updated_at,body FROM wellness_documents WHERE id=? AND owner=?",
      d.id,
      owner,
    );
    // Two phones can give the same moment to different edits, when both follow one from a clock ahead: the account decides.
    // After a purge, a record from before it can be the newer one here, when it came from a clock ahead: the account decides too.
    const purged = news.some((purge) => purge.kind === d.kind) && local?.dirty === 0;
    if (local && ((local.updated_at > d.updatedAt && !purged) || ((local.updated_at === d.updatedAt || purged) && (local.dirty || sameDocument(JSON.parse(local.body), d))))) return "same";
    if (local?.dirty) return "waiting";
    await tx.runAsync(
      "INSERT INTO wellness_documents VALUES (?,?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET updated_at=excluded.updated_at,body=excluded.body,dirty=0 WHERE wellness_documents.owner=excluded.owner AND wellness_documents.dirty=0",
      d.id,
      owner,
      d.kind,
      d.updatedAt,
      JSON.stringify(d),
    );
    return "changed";
  }).catch((error) => {
    if (!(error instanceof PullError)) throw error;
    if (error.code) noteFailure("sync_wellness", `download ${error.code}`);
    throw new Error(s.refreshFailed);
  });
  if (pulled === null) return stored;
  if (news.length && await finishPurges(owner, news, there)) stored = true;
  if (refused)
    throw new Error(s.refused(refused));
  return stored || pulled;
}
type Purge = { kind: string; at: number };
/**
 * Data of a kind deleted for good on another phone also leaves this one. Only asked when this phone has such data, and
 * ignored when it fails: the account refuses the old records anyway.
 */
async function applyPurges(owner: string): Promise<{ removed: number; news: Purge[] }> {
  const c = await db(), news: Purge[] = [];
  let removed = 0;
  if (!(await c.getFirstAsync("SELECT 1 FROM wellness_documents WHERE owner=? AND kind IN ('cycle-day','cycle-settings') LIMIT 1", owner))) return { removed, news };
  const { data, error } = await backend.purges(owner);
  if (error || !data?.length) return { removed, news };
  await transaction(async (tx) => {
    for (const purge of data) {
      removed += (await tx.runAsync("DELETE FROM wellness_documents WHERE owner=? AND kind=? AND updated_at<=?", owner, purge.kind, purge.at)).changes;
      const seen = await tx.getFirstAsync<{ value: string }>("SELECT value FROM sync_state WHERE owner=? AND name=?", owner, `purge ${purge.kind}`);
      if (seen?.value !== String(purge.at)) news.push(purge);
    }
    // The download starts over, to know what the account still has.
    if (news.length) await tx.runAsync("DELETE FROM sync_state WHERE owner=? AND name='within_wellness'", owner);
  });
  return { removed, news };
}
/**
 * The first time a purge is seen, what a clock ahead dated after it also goes. Only after downloading everything: until
 * then nobody knows which records were written since, and without a connection they would be gone from this phone.
 */
async function finishPurges(owner: string, news: Purge[], there: Set<string>): Promise<boolean> {
  let removed = 0;
  await transaction(async (tx) => {
    for (const { kind, at } of news) {
      for (const { id } of await tx.getAllAsync<{ id: string }>("SELECT id FROM wellness_documents WHERE owner=? AND kind=? AND dirty=0", owner, kind))
        if (!there.has(id)) removed += (await tx.runAsync("DELETE FROM wellness_documents WHERE id=? AND owner=? AND dirty=0", id, owner)).changes;
      await tx.runAsync("INSERT OR REPLACE INTO sync_state VALUES (?,?,?)", owner, `purge ${kind}`, String(at));
    }
  });
  return removed > 0;
}
