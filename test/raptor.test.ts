import test from 'node:test';
import assert from 'node:assert/strict';
import { rejoin } from '../src/core/engine/rejoin';
import { CornerCoach, cornerVerdict } from '../src/core/engine/cornerFeedback';
import type { Frame, Sample } from '../src/core/types';

const car = (lapDist: number, isPlayer = false, className = 'GT3') => ({ isPlayer, className, laps: 3, lapDist, bestLap: 100, estLap: 100 });
const frame = (cars: object[]) => ({ source: 'live', session: { type: 'race', trackLength: 5000 }, player: { classPlace: 4, inPits: false }, cars }) as unknown as Frame;

test('Rejoin: nur Autos der eigenen Klasse innerhalb des Zeitverlusts ziehen vorbei', () => {
  // 100 s je 5000 m: 500 m = 10 s
  const f = frame([car(4000, true), car(3500), car(2000), car(500), car(3000, false, 'LMP2'), car(4500)]);
  assert.deepEqual(rejoin(f, 30, 20), { place: 6, passed: 2, lossSec: 50, stopKnown: true });
  assert.equal(rejoin(f, 30, null)!.place, 5);
});

test('Kurven-Rückmeldung: spätes Gas wird nach der Kurve gemeldet', () => {
  const lap = (throttleAt: number): Sample[] => Array.from({ length: 201 }, (_, i) => {
    const d = i * 5, braking = d >= 300 && d < 380;
    return { d, t: d / 50, v: d < 300 ? 250 : d < 400 ? 250 - (d - 300) * 1.9 : 60 + (d - 400) * 0.4, th: d < 300 || d >= throttleAt ? 1 : 0, br: braking ? 0.9 : 0, st: 0, g: 3, rpm: 6000, x: d, z: 0 };
  });
  const ref = lap(420), coach = new CornerCoach();
  let got = null;
  for (const x of lap(480)) got = coach.update({ source: 'live', session: {}, cars: [], player: { lap: 1, inPits: false, lapDist: x.d, elapsed: x.t, lapStartET: 0, speedKmh: x.v, throttle: x.th, brake: x.br, steering: 0, gear: 3, rpm: 0, x: 0, z: 0 } } as unknown as Frame, ref, 1000) ?? got;
  assert.ok(got);
  assert.equal(got.throttleDiff, 60);
  assert.equal(cornerVerdict(got).key, 'cf_throttleLate');
});
