import { validWellnessDocument } from "./validation";
import { randomUUID } from "expo-crypto";
import { db, notify, transaction } from "../activity/store";
import type { WellnessData, WellnessDocument, WellnessKind } from "./model";
import { strings } from '@/i18n';
const s = strings({
  pt: {
    review: "Revê os valores antes de guardar.",
    notYours: "Este registo não pertence à tua conta.",
    notFound: "Registo não encontrado.",
    deleted: "Este registo foi eliminado.",
  },
  en: {
    review: "Check the values before saving.",
    notYours: "This record doesn't belong to your account.",
    notFound: "Record not found.",
    deleted: "This record was deleted.",
  },
  es: {
    review: "Revisa los valores antes de guardar.",
    notYours: "Este registro no pertenece a tu cuenta.",
    notFound: "Registro no encontrado.",
    deleted: "Este registro se ha eliminado.",
  },
  fr: {
    review: "Vérifie les valeurs avant d'enregistrer.",
    notYours: "Cet élément n'appartient pas à ton compte.",
    notFound: "Élément introuvable.",
    deleted: "Cet élément a été supprimé.",
  },
  de: {
    review: "Prüf die Werte vor dem Speichern.",
    notYours: "Dieser Eintrag gehört nicht zu deinem Konto.",
    notFound: "Eintrag nicht gefunden.",
    deleted: "Dieser Eintrag wurde gelöscht.",
  },
  it: {
    review: "Controlla i valori prima di salvare.",
    notYours: "Questa voce non appartiene al tuo account.",
    notFound: "Voce non trovata.",
    deleted: "Questa voce è stata eliminata.",
  },
});

/** Every document of the account, newest first, or only those of one kind. */
export async function listDocuments(
  owner: string,
  kind?: WellnessKind,
): Promise<WellnessDocument[]> {
  const rows = await (
    await db()
  ).getAllAsync<{ body: string }>(
    `SELECT body FROM wellness_documents WHERE owner=?${kind ? " AND kind=?" : ""} ORDER BY updated_at DESC`,
    ...(kind ? [owner, kind] : [owner]),
  );
  return rows.flatMap(({ body }) => {
    try {
      const document = JSON.parse(body) as WellnessDocument;
      return validWellnessDocument(document, owner, document.id, body.length) ? [document] : [];
    } catch {
      return [];
    }
  });
}
export async function saveDocument<K extends WellnessKind>(
  owner: string,
  kind: K,
  data: WellnessData[K],
  id = randomUUID(),
): Promise<WellnessDocument<K>> {
  const document: WellnessDocument<K> = {
    id,
    owner,
    kind,
    data,
    updatedAt: Date.now(),
    deletedAt: null,
    version: 1,
  };
  if (!validWellnessDocument(document, owner, id))
    throw new Error(s.review);
  await transaction(async (tx) => {
    const existing = await tx.getFirstAsync<{ owner: string; kind: string; updated_at:number }>(
      "SELECT owner,kind,updated_at FROM wellness_documents WHERE id=?",
      id,
    );
    if (existing && (existing.owner !== owner || existing.kind !== kind))
      throw new Error(s.notYours);
    if(existing)document.updatedAt=Math.max(document.updatedAt,existing.updated_at+1);
    // Written after everything of its kind was deleted for good, also when the clock of this phone is behind and says before.
    const purge = await tx.getFirstAsync<{ value: string }>("SELECT value FROM sync_state WHERE owner=? AND name=?", owner, `purge ${kind}`);
    if(purge)document.updatedAt=Math.max(document.updatedAt,Number(purge.value)+1);
    await tx.runAsync(
      "INSERT INTO wellness_documents VALUES (?,?,?,?,1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at,dirty=1",
      id,
      owner,
      kind,
      document.updatedAt,
      JSON.stringify(document),
    );
  }, owner);
  notify("wellness");
  return document;
}
export async function changeDocument<K extends WellnessKind>(
  id: string,
  owner: string,
  kind: K,
  change: (data: WellnessData[K]) => WellnessData[K],
): Promise<WellnessDocument<K>> {
  let result: WellnessDocument<K> | undefined;
  await transaction(async (tx) => {
    const row = await tx.getFirstAsync<{ body: string }>(
      "SELECT body FROM wellness_documents WHERE id=? AND owner=? AND kind=?",
      id,
      owner,
      kind,
    );
    if (!row) throw new Error(s.notFound);
    const current = JSON.parse(row.body) as WellnessDocument<K>;
    if (current.deletedAt) throw new Error(s.deleted);
    result = { ...current, data: change(current.data), updatedAt: Math.max(Date.now(),current.updatedAt+1) };
    if (!validWellnessDocument(result, owner, id))
      throw new Error(s.review);
    await tx.runAsync(
      "UPDATE wellness_documents SET body=?,updated_at=?,dirty=1 WHERE id=? AND owner=?",
      JSON.stringify(result),
      result.updatedAt,
      id,
      owner,
    );
  });
  notify("wellness");
  return result!;
}
export async function removeDocument(id: string, owner: string) {
  await transaction(async (tx) => {
    const row = await tx.getFirstAsync<{ body: string }>(
      "SELECT body FROM wellness_documents WHERE id=? AND owner=?",
      id,
      owner,
    );
    if (!row) throw new Error(s.notFound);
    const current = JSON.parse(row.body) as WellnessDocument;
    const next = { ...current, deletedAt: Date.now(), updatedAt: Math.max(Date.now(),current.updatedAt+1) };
    await tx.runAsync(
      "UPDATE wellness_documents SET body=?,updated_at=?,dirty=1 WHERE id=? AND owner=?",
      JSON.stringify(next),
      next.updatedAt,
      id,
      owner,
    );
  });
  notify("wellness");
}
