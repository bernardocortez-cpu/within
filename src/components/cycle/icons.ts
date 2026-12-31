import type { CycleDay, CycleSymptom } from '@/features/wellness/model';
import type { GlyphName } from './glyph';
import { t } from './strings';

/** 'mood' was the only mood there was before the moods had their own list; days saved with it still show it. */
export const symptomGlyph = (value: CycleSymptom): GlyphName => (value === 'mood' ? 'mood.swings' : `symptom.${value}`);

/** Everything noted on a day, one entry per thing, in the order of the log screen: what it is and what kind of thing. */
export function loggedItems(record: CycleDay): { key: string; icon: GlyphName; label: string; kind: string }[] {
  const items: { key: string; icon: GlyphName; label: string; kind: string }[] = [];
  const add = (key: string, icon: GlyphName, label: string, kind: string) => items.push({ key, icon, label, kind });
  if (record.flow) add('flow', `flow.${record.flow}`, t.flows[record.flow], t.flow);
  if (record.sex) add('sex', `sex.${record.sex}`, t.sexNames[record.sex], t.kinds.sex);
  for (const x of record.acts ?? []) add(`act-${x}`, `sex.${x}`, t.actNames[x], t.kinds.sex);
  if (record.drive) add('drive', `drive.${record.drive}`, t.driveNames[record.drive], t.kinds.drive);
  for (const x of record.moods ?? []) add(`mood-${x}`, `mood.${x}`, t.moodNames[x], t.kinds.mood);
  for (const x of record.symptoms) add(x, symptomGlyph(x), t.symptomNames[x], t.kinds.symptom);
  if (record.discharge) add('discharge', `discharge.${record.discharge}`, t.dischargeNames[record.discharge], t.discharge);
  if (record.pill) add('pill', `pill.${record.pill}`, t.pillNames[record.pill], t.kinds.pill);
  if (record.ovulationTest) add('test', `ovulation.${record.ovulationTest}`, t.testNames[record.ovulationTest], t.ovulationTest);
  if (record.pregnancyTest) add('pregnancy', `pregnancy.${record.pregnancyTest}`, t.pregnancyNames[record.pregnancyTest], t.pregnancyTest);
  for (const x of record.other ?? []) add(`other-${x}`, `other.${x}`, t.otherNames[x], t.other);
  return items;
}
