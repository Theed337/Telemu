import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pitView, PitLimitLearner } from '../src/core/engine/pitHelper';
import { PitExitFinder } from '../src/core/engine/pitReminder';

const car = { lapDist: 6595, trackLength: 7000, speedKmh: 250, inPits: false, limiter: false, wanted: true, entry: 6795, exit: 175 };

test('Einfahrt: Meter, Bremsen, Limiter', () => {
  assert.equal(pitView({ ...car, wanted: false }), null);
  assert.equal(pitView({ ...car, lapDist: 3000 }), null);
  assert.deepEqual(pitView(car), { limit: 60, learned: false, speed: 250, inLane: false, meters: 200, state: 'brake' });
  assert.equal(pitView({ ...car, lapDist: 6300 })!.state, 'approach');
  assert.equal(pitView({ ...car, lapDist: 6750, speedKmh: 65 })!.state, 'limiterOn');
});
test('Boxengasse: zu schnell, Limiter fehlt, Rest bis zum Ende über Start/Ziel', () => {
  const lane = { ...car, inPits: true, lapDist: 6900, speedKmh: 60, limiter: true };
  assert.equal(pitView(lane)!.state, 'ok');
  assert.equal(pitView(lane)!.meters, 275);
  assert.equal(pitView({ ...lane, speedKmh: 70 })!.state, 'tooFast');
  assert.equal(pitView({ ...lane, limiter: false })!.state, 'limiterOn');
  assert.equal(pitView({ ...lane, inGarage: true }), null);
});
test('Limit und Ausfahrt lernen', () => {
  const l = new PitLimitLearner();
  assert.equal(l.update(59.6, true, 1000), null);
  assert.equal(l.update(60.2, true, 1500), null);
  assert.equal(l.update(60, true, 2100), 60);
  assert.equal(l.update(30, true, 2200), null);
  const x = new PitExitFinder();
  x.update(170, true, 60, 0);
  assert.equal(x.update(176, false, 61, 100), 176);
});
