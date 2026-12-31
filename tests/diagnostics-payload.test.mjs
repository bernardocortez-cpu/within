import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanDetail, cleanEventName, mergeEvents, normalizeEvent } from '../src/features/diagnostics/payload.ts';

test('cleanDetail removes emails, links, tokens and long numbers and truncates', () => {
  const text = cleanDetail('erro para ana@exemplo.pt em https://x.pt/a?b=1 token abcdefghijklmnopqrstuvwxyz123 id 123456789 ' + 'x'.repeat(300));
  assert.ok(text && text.length <= 120);
  assert.ok(!text.includes('@') && !text.includes('http') && !text.includes('abcdefghijklmnopqrstuvwxyz') && !text.includes('123456789'));
  assert.equal(cleanDetail(5), undefined);
  assert.equal(cleanDetail('   '), undefined);
});

test('cleanEventName only accepts short technical names', () => {
  assert.equal(cleanEventName('sync_wellness'), 'sync_wellness');
  assert.equal(cleanEventName('não pode ter espaços'), null);
  assert.equal(cleanEventName(''), null);
  assert.equal(cleanEventName(42), null);
});

test('normalizeEvent drops invalid events and keeps only what is sent', () => {
  assert.equal(normalizeEvent(null), null);
  assert.equal(normalizeEvent({ event: 'a', at: 'x' }), null);
  assert.deepEqual(normalizeEvent({ event: 'a', at: 10, note: 'private' }), { event: 'a', at: 10 });
  assert.deepEqual(normalizeEvent({ event: 'a', at: 10.4, detail: 'http 500' }), { event: 'a', at: 10, detail: 'http 500' });
});

test('mergeEvents sorts by time, drops invalid and keeps the newest 300', () => {
  const many = Array.from({ length: 350 }, (_, i) => ({ event: 'e', at: i + 1 }));
  const merged = mergeEvents(many, [{ event: 'bad name', at: 5 }, { event: 'late', at: 9999 }]);
  assert.equal(merged.length, 300);
  assert.equal(merged[merged.length - 1].event, 'late');
  assert.ok(merged.every((event, i) => i === 0 || merged[i - 1].at <= event.at));
});
