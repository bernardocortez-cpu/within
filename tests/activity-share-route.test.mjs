import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareRoutePath } from '../src/features/activity/share-route.ts';

function track(distance, count = 29) {
  return Array.from({ length: count }, (_, index) => {
    const progress = index / (count - 1);
    return {
      latitude: 38 + progress * 0.001,
      longitude: -9 + Math.sin(progress * Math.PI * 2) * 0.001,
      segment: 0,
      distanceM: distance * progress,
    };
  });
}

const numbers = path => path.match(/-?\d+\.\d/g).map(Number);

test('the shared route is one rounded line that stays inside the image, however short or long', () => {
  for (const points of [track(280), track(5_000, 2_001)]) {
    const path = shareRoutePath(points);
    assert.ok(path.startsWith('M'));
    assert.ok(path.includes(' Q'), 'the line should round GPS corners');
    assert.ok(path.includes(' L'));
    assert.ok(numbers(path).every(n => n >= 24 && n <= 616), path);
  }
});

test('pauses separate the line, and there is nothing to draw without two points', () => {
  const points = track(800, 81).map((point, index) => ({ ...point, segment: index < 40 ? 0 : 1 }));
  assert.equal((shareRoutePath(points).match(/M/g) ?? []).length, 2);
  assert.equal(shareRoutePath(points.slice(0, 1)), '');
  assert.equal(shareRoutePath([]), '');
});
