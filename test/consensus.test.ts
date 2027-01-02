import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consensus } from '../src/core/engine/setupConsensus';

const p = (wing: number, fuel = 50, arb = 2) => ({ 'REARWING.RWSetting': { index: wing, note: `W${wing}` }, 'GENERAL.FuelSetting': { index: fuel, note: '' }, 'SUSPENSION.FrontAntiSwaySetting': { index: arb, note: `P${arb}` } });

test('nur wo zwei Drittel in dieselbe Richtung gehen, ohne Tankmenge', () => {
  assert.deepEqual(consensus(p(5), [p(2, 90, 3), p(3, 90, 1), p(4, 90, 2)]), [{ key: 'REARWING.RWSetting', from: 'W5', to: 'W3', delta: -2, count: 3, of: 3 }]);
  assert.deepEqual(consensus(p(5), [p(2)]), []);
  assert.equal(consensus(p(1), [p(2), p(3)])[0].delta, 1);
});
