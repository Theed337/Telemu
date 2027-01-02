import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quickPatch } from '../src/core/quick';

const s = { coachVoice: false, coachBeep: true, spotter: false, speech: false, pitRemind: true, voiceVolume: 95, beepVolume: 5, overlays: { flag: { on: true, scale: 2 } } };

test('Schnellmenü schaltet um und lässt Unbekanntes liegen', () => {
  assert.deepEqual(quickPatch(s, 'coachVoice'), { coachVoice: true });
  assert.deepEqual(quickPatch(s, 'ov:flag'), { overlays: { flag: { on: false, scale: 2 } } });
  assert.deepEqual(quickPatch(s, 'volUp'), { voiceVolume: 100, beepVolume: 15 });
  assert.equal(quickPatch(s, 'ov:nix'), null);
  assert.equal(quickPatch(s, 'aiKey'), null);
});
