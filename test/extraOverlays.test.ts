import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecastSteps } from '../src/core/engine/forecast';
import { WearTrend } from '../src/core/engine/wearTrend';

test('Vorhersage: Restzeit und Liter', () => {
  const nodes = [0, 0.25, 0.5, 0.75, 1].map((at) => ({ at, tempC: 20, rain: at }));
  const s = forecastSteps(nodes, 900, 2700, 120, 3);
  assert.deepEqual(s.map((x) => x.inSec), [900, 1800, 2700]);
  assert.equal(s[0].litres, 22.5);
  assert.equal(forecastSteps(nodes, 0, null, 120, 3).length, 0);
});
test('Abrieb je Rad erst nach zwei Runden, Neustart nach der Box', () => {
  const w = new WearTrend();
  const f = (lap: number, tread: number, inPits = false) => ({ session: { trackLength: 1000 }, player: { lap, lapDist: 0, inPits, wheels: [0, 1, 2, 3].map(() => ({ treadLeft: tread })) } }) as any;
  assert.equal(w.update(f(3, 0.9)), null);
  assert.equal(w.update(f(4, 0.89)), null);
  assert.ok(Math.abs(w.update(f(5, 0.88))![0] - 0.01) < 1e-9);
  assert.equal(w.update(f(6, 0.88, true)), null);
  assert.equal(w.update(f(7, 1)), null);
});
