import { test } from 'node:test';
import assert from 'node:assert/strict';
import { starterPatch, suggest } from '../src/core/starter';

test('Anfänger bekommt mehr Hilfe als Profi', () => {
  const beginner = suggest({ level: 'new', help: 'voice', focus: 'sprint' });
  const pro = suggest({ level: 'pro', help: 'screen', focus: 'sprint' });
  assert.ok(beginner.has('coachVoice') && beginner.has('line') && beginner.has('spotter'));
  assert.ok(!pro.has('coachVoice') && !pro.has('line') && !pro.has('spotter'));
});

test('Übernehmen behält Platz und Größe der Overlays', () => {
  const got = starterPatch(new Set(['flag', 'coachBeep']), { flag: { on: false, scale: 2 }, fuel: { on: true, scale: 1 }, map: { on: true } } as Record<string, { on: boolean; scale?: number }>);
  assert.deepEqual(got.overlays.flag, { on: true, scale: 2 });
  assert.deepEqual(got.overlays.fuel, { on: false, scale: 1 });
  assert.deepEqual(got.overlays.map, { on: true });
  assert.equal(got.coachBeep, true);
  assert.equal(got.spotter, false);
});
