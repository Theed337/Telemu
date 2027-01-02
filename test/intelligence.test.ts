import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyMemory, personal, pieces, recommend, validate, weaknesses, type IntelLap } from '../src/core/engine/intelligence';
import type { Sample } from '../src/core/types';

/** eine Bremszone bei 500 m; `early` Meter früher gebremst und langsamer am Scheitel */
function lap(id: number, early: number): IntelLap {
  const samples: Sample[] = [];
  let t = 0;
  for (let d = 0; d <= 1200; d += 5) {
    const from = 500 - early;
    const br = d >= from && d < 580 ? 0.8 : 0;
    const v = d < from ? 220 : d < 600 ? 220 - (120 + early / 2) * ((d - from) / (600 - from)) : Math.min(220, 100 - early / 2 + (d - 600));
    t += 5 / (v / 3.6);
    samples.push({ d, t, v, th: d < from || d > 610 ? 1 : 0, br, st: 0, g: 3, rpm: 6000, x: d, z: 0 });
  }
  return { id, started: '2027-01-01T10:00:00Z', track: 'Imola', className: 'GT3', vehicle: 'x', time: t, samples };
}

test('wiederkehrendes frühes Bremsen wird erkannt, empfohlen und später geprüft', () => {
  const laps = [lap(1, 0), lap(2, 25), lap(3, 25), lap(4, 28), lap(5, 22)];
  const w = weaknesses(laps);
  assert.equal(w.length, 1);
  assert.equal(w[0].code, 'brakeEarly');
  assert.ok(w[0].value >= 20 && w[0].loss > 0.1 && w[0].seen === 4);
  const first = recommend(emptyMemory(), laps, 'a');
  assert.equal(first.recs[0].status, 'new');
  assert.equal(first.memory.recs.length, 1);
  // zu wenige neue Runden: noch offen
  assert.equal(validate(first.memory, [...laps, lap(6, 5)], 'b').recs[0].status, 'open');
  const good = validate(first.memory, [...laps, lap(6, 5), lap(7, 5), lap(8, 0)], 'b');
  assert.equal(good.recs[0].status, 'worked');
  assert.equal(good.score.brakeEarly, 1);
  const bad = validate(first.memory, [...laps, lap(6, 45), lap(7, 47), lap(8, 45)], 'b');
  assert.equal(bad.recs[0].status, 'failed');
  assert.equal(bad.log.length, 1);
  assert.ok(personal(laps).habits.some((h) => h.code === 'brakeEarly'));
});

test('zu wenige Runden: keine Behauptung; Stücke nur, wo gefahren wurde', () => {
  assert.deepEqual(weaknesses([lap(1, 0), lap(2, 40)]), []);
  const p = pieces(lap(1, 0).samples, 1500);
  assert.equal(p.length, 10);
  assert.ok(p[0]! > 2 && p[9] === null);
});
