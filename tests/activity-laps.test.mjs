import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentSpeed, manualLaps } from '../src/features/activity/laps.ts';
import { routeAnalysis, paceScale, speedSamples } from '../src/features/activity/analysis.ts';
import { manualActivity, newActivity, splits, transition } from '../src/features/activity/model.ts';
const start = Date.UTC(2026,9,10,10);
const fix = (offset, seconds, rest = {}) => ({ latitude: 38 + offset / 111195, longitude: -9, timestamp: start + seconds * 1000, accuracy: 4, altitude: 100, altitudeAccuracy: 4, speed: 2, ...rest });
const track = [0,30,60,90].map((distanceM,i) => ({ ...fix(distanceM, i * 10), distanceM, elapsedMs: i * 10000, segment: 0 }));
test('manual laps retain zero-distance rest laps and a partial final lap', () => {
  assert.deepEqual(manualLaps([{elapsedMs:10000,distanceM:100,timestamp:1},{elapsedMs:20000,distanceM:100,timestamp:2}],25000,130).map(l => [l.timeMs,l.distanceM,l.partial]), [[10000,100,false],[10000,0,false],[5000,30,true]]);
  assert.equal(manualLaps([{elapsedMs:50000,distanceM:1000,timestamp:1}],25000,130).length,1);
});
test('live speed expires with GPS and never bridges paused segments', () => {
  assert.equal(currentSpeed(track,start+30000),10.8);
  assert.equal(currentSpeed(track,start+50000),null);
  assert.equal(currentSpeed([...track,{...track.at(-1),timestamp:start+40000,segment:1}],start+40000),null);
});
test('speed/altitude analysis rejects imprecise elevations and keeps segments separate', () => {
  const samples = speedSamples([...track,{...track.at(-1),timestamp:start+40000,distanceM:999,segment:1}]);
  assert.equal(samples.at(-1).distanceM,90);
  const analysis = routeAnalysis(track.map((p,i) => ({...p,altitude:100-i*4})));
  assert.equal(analysis.descentM,12); assert.equal(analysis.maxAltitude,100); assert.equal(analysis.minAltitude,88);
  assert.equal(routeAnalysis(track.map(p=>({...p,altitudeAccuracy:100}))).minAltitude,null);
});
test('manual workouts validate values, dates, speeds and never fabricate a GPS track', () => {
  const input = {id:'x',owner:'owner',sport:'ride',title:'Bicicleta estática',startedAt:start,durationMin:30,distanceKm:15,ascentM:0,weightKg:null,notes:''};
  const a = manualActivity(input,start+3600000);
  assert.equal(a.source,'manual'); assert.equal(a.lastPoint,null); assert.equal(a.pointCount,0); assert.equal(a.distanceM,15000);
  for (const invalid of [{durationMin:NaN},{distanceKm:-1},{startedAt:start+7200000},{ascentM:Infinity},{durationMin:0},{sport:'run',distanceKm:100}]) assert.throws(() => manualActivity({...input,...invalid},start+3600000));
});
test('remote payload validation rejects ownership changes and corrupted GPS ordering', async () => {
  const { validRemoteActivity, validRemoteTrack } = await import('../src/features/activity/validation.ts');
  const a = transition(newActivity('x','o','run',start),'finish',start+30000);
  assert.equal(validRemoteActivity(a,'x','o'),true);
  assert.equal(validRemoteActivity({...a,owner:'another'},'x','o'),false);
  assert.equal(validRemoteActivity({...a,laps:[{elapsedMs:99999999,distanceM:0,timestamp:start}]},'x','o'),false);
  assert.equal(validRemoteTrack(track),true);
  assert.equal(validRemoteTrack([...track].reverse()),false);
  assert.equal(validRemoteTrack([{...track[0],distanceM:NaN}]),false);
});

test('the final partial split includes active time after the final GPS fix', () => {
  const rows = splits(track,60000);
  assert.equal(rows.length,1);
  assert.equal(rows[0].timeMs,60000);
  assert.equal(rows[0].distanceM,90);
});

test('malformed remote lap entries and invalid weight cannot crash account synchronization', async () => {
  const { validRemoteActivity } = await import('../src/features/activity/validation.ts');
  const a = transition(newActivity('x','o','run',start),'finish',start+30000);
  for (const laps of [[null],[false],[{}]]) assert.equal(validRemoteActivity({...a,laps},'x','o'),false);
  for (const weightKg of [-1,NaN,1000]) assert.equal(validRemoteActivity({...a,weightKg},'x','o'),false);
});

test('the pace chart fits the effort: minutes per kilometre on foot, km/h by bike, never more than seven lines', () => {
  const run = paceScale([10, 11, 12, 10.5, 11.5], false);
  assert.deepEqual(run.ticks, [5, 6, 7, 8]);
  assert.ok(run.position(12) < run.position(10)); // fastest at the top
  const walk = paceScale([4, 4.5, 5, 4.2], false);
  assert.ok(walk.ticks[0] <= 12 && walk.ticks.at(-1) >= 14);
  const ride = paceScale([18, 25, 30, 22, 27], true);
  assert.deepEqual(ride.ticks, [30, 25, 20, 15]);
  assert.ok(ride.position(30) < ride.position(18));
  for (const [speeds, bike] of [[[0.2, 1, 5, 14], false], [[1, 20, 45, 70], true], [[], true], [[], false], [[5], false]]) {
    const { ticks, position } = paceScale(speeds, bike);
    assert.ok(ticks.length >= 3 && ticks.length <= 7 && ticks.every(Number.isFinite), `${ticks}`);
    for (const speed of [0, ...speeds, 200]) assert.ok(position(speed) >= 0 && position(speed) <= 1);
  }
});
