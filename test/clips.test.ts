import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Moments } from '../src/core/engine/moments';
import { saveClip, listClips, clipPath } from '../src/main/clips';
import type { Frame } from '../src/core/types';

const frame = (place: number, rivalPlace: number, x: number, damage = 0) => ({ session: { type: 'race' },
  player: { classPlace: place, lap: 2, damage, inPits: false, speedKmh: 150, heading: 0 },
  cars: [{ isPlayer: true, className: 'GT3', x: 0, z: 0, classPlace: place }, { isPlayer: false, className: 'GT3', x, z: 0, classPlace: rivalPlace }] }) as unknown as Frame;

test('Momente: Überholen nur mit dem Gegner in der Nähe, Schaden immer', () => {
  const near = new Moments();
  near.update(frame(3, 2, 20), 1000);
  assert.equal(near.update(frame(2, 3, 20), 1100), 'overtake');
  const pit = new Moments();
  pit.update(frame(3, 2, 900), 1000);
  assert.equal(pit.update(frame(2, 3, 900), 1100), null);
  assert.equal(pit.update(frame(2, 3, 900, 2), 1200), 'damage');
});

test('Clips: älteste weichen dem Speicherlimit, fremde Pfade sind gesperrt', () => {
  const dir = mkdtempSync(join(tmpdir(), 'clip-'));
  saveClip(dir, 'spin', 'Spa', 'mp4', new Uint8Array(60), 100, 1_700_000_000_000);
  saveClip(dir, 'lead', '../x', 'mp4', new Uint8Array(60), 100, 1_700_000_000_001);
  assert.deepEqual(listClips(dir).map((c) => c.kind), ['lead']);
  assert.throws(() => clipPath(dir, '../settings.json'));
});
