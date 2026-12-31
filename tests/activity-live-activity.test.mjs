import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elapsedMs, newActivity, pace, transition } from '../src/features/activity/model.ts';
import { activityLiveSnapshot, shouldEndActivityLiveActivity } from '../src/features/activity/live-activity-state.ts';

function liveTimerSecondsAt(snapshot, renderedAt) {
  const stopAt = snapshot.timerPauseMs ?? renderedAt;
  return Math.floor((stopAt - snapshot.timerStartMs) / 1_000);
}

test('Live Activity supports every recorded sport with its matching island symbol', () => {
  const start = 1_000_000;
  for (const [sport, symbol] of [['run', 'figure.run'], ['walk', 'figure.walk'], ['ride', 'bicycle']]) {
    const activity = newActivity(`activity-${sport}`, 'owner', sport, start);
    const snapshot = activityLiveSnapshot(activity, elapsedMs(activity, start + 1_000), start + 1_000);
    assert.equal(snapshot.sportSymbol, symbol);
    assert.equal(shouldEndActivityLiveActivity(activity), false);
  }
  assert.equal(shouldEndActivityLiveActivity(transition(newActivity('done', 'owner', 'walk', start), 'finish', start + 60_000)), true);
});

test('Live Activity timer advances natively from elapsed time and remains aligned after pause/resume', () => {
  const start = 1_000_000;
  let activity = newActivity('activity', 'owner', 'walk', start);
  const beforePause = activityLiveSnapshot(activity, elapsedMs(activity, start + 45_000), start + 45_000);
  assert.equal(beforePause.timerStartMs, start);
  assert.equal(beforePause.timerPauseMs, null);

  activity = transition(activity, 'pause', start + 45_000);
  const paused = activityLiveSnapshot(activity, elapsedMs(activity, start + 90_000), start + 90_000);
  assert.equal(paused.timerStartMs, start + 45_000);
  assert.equal(paused.timerPauseMs, start + 90_000);
  assert.equal(liveTimerSecondsAt(paused, start + 180_000), 45);
  assert.equal(elapsedMs(activity, start + 90_000), 45_000);

  activity = transition(activity, 'resume', start + 120_000);
  const resumed = activityLiveSnapshot(activity, elapsedMs(activity, start + 135_000), start + 135_000);
  assert.equal(resumed.timerStartMs, start + 75_000);
  assert.equal(resumed.timerPauseMs, null);
  assert.equal(liveTimerSecondsAt(resumed, start + 135_000), 60);
  assert.equal(elapsedMs(activity, start + 135_000), 60_000);
});

test('Live Activity pace and distance use the same elapsed and recorded distance as the activity screen', () => {
  const start = 1_000_000;
  const activity = { ...newActivity('activity', 'owner', 'run', start), distanceM: 300 };
  const now = start + 120_000;
  const snapshot = activityLiveSnapshot(activity, elapsedMs(activity, now), now);
  assert.equal(snapshot.distance, '0,30');
  assert.equal(pace(elapsedMs(activity, now), activity.distanceM), '6:40');
  const unknownDistance = { ...activity, distanceKnown: false };
  assert.equal(activityLiveSnapshot(unknownDistance, elapsedMs(unknownDistance, now), now).distance, '—');
});
