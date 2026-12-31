import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accuracyGeometry, chooseDisplayTrack, needsDisplayTrackRefresh, routeBounds, routeGeometry } from '../src/features/activity/map-geometry.ts';
import { distanceBetween } from '../src/features/activity/model.ts';
const point = (i, segment = 0) => ({ latitude: 38 + i / 100000, longitude: -9, accuracy: 18, segment });
test('display decimation preserves both ends of every GPS segment without bridging pauses', () => {
  const points = Array.from({ length: 6000 }, (_, i) => point(i, i < 301 ? 0 : i < 599 ? 1 : 2));
  const original = JSON.stringify(points);
  const lines = routeGeometry(points).geometry.coordinates;
  assert.equal(lines.length, 3);
  for (const [index, limits] of [[0, [0, 300]], [1, [301, 598]], [2, [599, 5999]]]) {
    assert.deepEqual(lines[index][0], [-9, points[limits[0]].latitude]);
    assert.deepEqual(lines[index].at(-1), [-9, points[limits[1]].latitude]);
  }
  assert.equal(JSON.stringify(points), original);
  assert.ok(lines.flat().length < 2010);
});
test('map hydration fetches the remote route when stale pointCount leaves only one local fix', () => {
  const local = [point(0)];
  const remote = [point(0), point(1), point(2)];
  assert.equal(needsDisplayTrackRefresh(local.length, 1, true), true);
  assert.strictEqual(chooseDisplayTrack(local, remote, 1, true), remote);
  assert.deepEqual(routeGeometry(chooseDisplayTrack(local, remote, 1, true)).geometry.coordinates, [[
    [-9, remote[0].latitude], [-9, remote[1].latitude], [-9, remote[2].latitude],
  ]]);
  assert.equal(needsDisplayTrackRefresh(2, 1, true), false);
});
test('accuracy ring is a closed polygon with the actual measured radius in metres', () => {
  for (const latitude of [0, 38, 80]) {
    const center = { ...point(0), latitude };
    const ring = accuracyGeometry(center).geometry.coordinates[0];
    assert.deepEqual(ring[0], ring.at(-1));
    for (const [longitude, latitude] of ring) assert.ok(Math.abs(distanceBetween(center, { longitude, latitude }) - 18) < 0.01);
  }
});
test('route bounds handle a single point and a long track without a spread stack overflow', () => {
  const single = routeBounds([point(0)]);
  assert.ok(single[0] < -9 && single[2] > -9 && single[1] < 38 && single[3] > 38);
  const bounds = routeBounds(Array.from({ length: 150000 }, (_, i) => point(i)));
  assert.ok(bounds[3] > 39.49);
});
