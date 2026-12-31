// Pure rules of the sharing: no React and no network, so they run in tests/partner-rules.test.mjs.
// The server decides what a partner may see; this only refuses to show anything it did not expect.

export type Scopes = { fertile: boolean; symptoms: boolean; pill: boolean; sex: boolean };
export const NO_SCOPES: Scopes = { fertile: false, symptoms: false, pill: false, sex: false };

type OwnerShare = Scopes & ({ state: 'invited'; expiresAt: string } | { state: 'active'; name: string; since: string });
type ShareStatus = { asOwner: OwnerShare | null; asPartner: { name: string; since: string } | null };

export type SharedDay = {
  date: string; flow: 'unspecified' | null; symptoms: string[]; moods: string[];
  ovulationTest: 'positive' | null; pill: string | null; sex: string | null; acts: string[]; drive: string | null;
};
export type SharedView = Scopes & { name: string; cycleDays: number | null; periodDays: number | null; days: SharedDay[] };

/** Same cleaning the server does before comparing. */
export const normalizeCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
export const formatCode = (code: string) => { const c = normalizeCode(code); return c.length > 5 ? `${c.slice(0, 5)}-${c.slice(5)}` : c; };
export const completeCode = (text: string) => normalizeCode(text).length === 10;

const object = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null);
const word = (v: unknown) => (typeof v === 'string' && /^[a-z]{1,20}$/i.test(v) ? v : null);
const words = (v: unknown) => (Array.isArray(v) ? v.map(word).filter((x): x is string => x !== null).slice(0, 40) : []);
const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 200) : '');
const count = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null);
const scopesOf = (v: Record<string, unknown>): Scopes => ({ fertile: v.fertile === true, symptoms: v.symptoms === true, pill: v.pill === true, sex: v.sex === true });

export function parseStatus(raw: unknown): ShareStatus {
  const all = object(raw), owner = object(all?.asOwner), partner = object(all?.asPartner);
  return {
    asOwner: owner?.state === 'active' ? { ...scopesOf(owner), state: 'active', name: text(owner.name), since: text(owner.since) }
      : owner?.state === 'invited' ? { ...scopesOf(owner), state: 'invited', expiresAt: text(owner.expiresAt) } : null,
    asPartner: partner ? { name: text(partner.name), since: text(partner.since) } : null,
  };
}

/** `null` when nothing is shared with this person. A field whose scope is off is dropped even if it came. */
export function parseView(raw: unknown): SharedView | null {
  const all = object(raw);
  if (!all) return null;
  const scopes = scopesOf(all);
  const days = (Array.isArray(all.days) ? all.days : []).flatMap((item): SharedDay[] => {
    const d = object(item);
    if (!d || typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return [];
    return [{
      date: d.date,
      flow: d.bleeding === true ? 'unspecified' : null,
      symptoms: scopes.symptoms ? words(d.symptoms) : [],
      moods: scopes.symptoms ? words(d.moods) : [],
      ovulationTest: scopes.fertile && d.ovulationTest === 'positive' ? 'positive' : null,
      pill: scopes.pill ? word(d.pill) : null,
      sex: scopes.sex ? word(d.sex) : null,
      acts: scopes.sex ? words(d.acts) : [],
      drive: scopes.sex ? word(d.drive) : null,
    }];
  });
  return { ...scopes, name: text(all.name), cycleDays: count(all.cycleDays, 15, 60), periodDays: count(all.periodDays, 1, 14), days };
}
