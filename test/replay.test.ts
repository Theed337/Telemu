import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heading, sampleAt } from '../src/core/engine/replay';
import type { Sample } from '../src/core/types';

const s = (t: number, x: number): Sample => ({ d: x, t, v: 100 + t, th: 1, br: 0, st: 0, g: 3, rpm: 5000, x, z: 0 });
const lap = [s(0, 0), s(2, 20), s(4, 40)];

test('Runden-Film: Werte zwischen zwei Messpunkten, Ränder bleiben stehen', () => {
  assert.equal(sampleAt(lap, 3).x, 30);
  assert.equal(sampleAt(lap, 30, 'd').t, 3);
  assert.equal(sampleAt(lap, -1).x, 0);
  assert.equal(sampleAt(lap, 99).x, 40);
  assert.equal(heading(lap, 2), 0);
});
