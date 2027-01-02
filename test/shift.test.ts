import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShiftLearner, type ShiftSample } from '../src/core/engine/shift';

/** Motor mit Leistungsmaximum bei 6500, Begrenzer 7500; Gänge als km/h je 1000 U/min */
const GEARS = [15, 21, 27, 33, 39, 45];
const P = (rpm: number) => 3000 - ((rpm - 6500) / 90) ** 2;
const C = 0.0007;

function drive(l: ShiftLearner) {
  let t = 0;
  GEARS.forEach((k, i) => {
    let v = (k * 3500) / 1000 / 3.6;
    for (let rpm = 3500; rpm < 7500 && t < 3000; rpm = (v * 3.6 * 1000) / k) {
      l.add({ car: 'x', gear: i + 1, rpm, speedKmh: v * 3.6, throttle: 1, brake: 0, steering: 0, elapsed: t, inPits: false } as ShiftSample);
      v += (P(rpm) / 4 / v - C * v * v) * 0.02; t += 0.02;
    }
    t += 5;
  });
}

test('ohne Daten nur eine gekennzeichnete Schätzung', () => {
  const got = new ShiftLearner().target('x', 2, 7500)!;
  assert.equal(got.learned, false);
  assert.equal(Math.round(got.rpm), 7238);
});

test('lernt den Punkt, an dem der nächste Gang mehr Leistung hat', () => {
  const l = new ShiftLearner();
  for (let i = 0; i < 6; i++) drive(l);
  const got = l.target('x', 3, 7500)!;
  // rechnerisch: P(r) = P(r * 27/33)  →  r = 2·6500 / (1 + 27/33)
  assert.ok(got.learned);
  assert.ok(Math.abs(got.rpm - 13000 / (1 + 27 / 33)) < 300, String(got.rpm));
  assert.equal(l.target('x', 6, 7500), null);
});
