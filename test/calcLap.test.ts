import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcLap, type InLap } from '../src/core/engine/calcLap';
import type { Sample } from '../src/core/types';

/** 2000 m mit zwei Kurven; `slow` senkt das Tempo in der jeweiligen Kurve (km/h) */
function lap(slowA: number, slowB: number): InLap {
  const samples: Sample[] = [];
  let t = 0;
  for (let d = 0; d <= 2000; d += 5) {
    const dip = (from: number, slow: number) => (d < from - 200 || d > from + 200 ? 0 : (1 - Math.abs(d - from) / 200) * (100 + slow));
    const v = 220 - dip(600, slowA) - dip(1500, slowB);
    t += 5 / (v / 3.6);
    const turn = d < 550 ? 0 : d < 650 ? (d - 550) / 100 : 1;
    samples.push({ d, t, v, th: 1, br: 0, st: 0, g: 3, rpm: 6000, x: turn ? 550 + 100 * Math.sin(turn) : d, z: 100 * (1 - Math.cos(turn)) });
  }
  return { time: t, samples };
}

test('Rechen-Runde verbindet die besten Stellen und ist nie langsamer als die Bestzeit', () => {
  const laps = [lap(0, 20), lap(20, 0), lap(15, 15), lap(10, 25)];
  const best = Math.min(...laps.map((l) => l.time));
  const r = calcLap(laps)!;
  assert.ok(r.time < best - 0.2, `${r.time} < ${best}`);
  assert.ok(r.time > best * 0.95, 'nicht unrealistisch schnell');
  assert.equal(r.best, best);
  assert.ok(r.zones.length >= 1 && r.zones[0].gain > 0);
  assert.ok(r.confirmed <= r.gain);
  assert.equal(r.laps, 4);
  assert.equal(r.history.at(-1)!.laps, 4);
});

test('zu wenige oder viel langsamere Runden ergeben keine Zahl', () => {
  assert.equal(calcLap([lap(0, 0), lap(5, 5)]), null);
  assert.equal(calcLap([lap(0, 0), lap(90, 90), lap(95, 95)]), null);
  const same = calcLap([lap(0, 0), lap(0, 0), lap(0, 0)])!;
  assert.ok(same.gain < 0.5 && same.time <= same.best);
});
