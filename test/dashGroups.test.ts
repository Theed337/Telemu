import test from 'node:test';
import assert from 'node:assert/strict';
import { DASH_GROUPS, DASH_PRESETS, fitDesign } from '../src/core/dash';

test('jede Vorlage steht in genau einer Kategorie und bleibt gültig', () => {
  const ids = Object.values(DASH_GROUPS).flat();
  assert.deepEqual([...ids].sort(), Object.keys(DASH_PRESETS).sort());
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    const d = DASH_PRESETS[id];
    assert.equal(fitDesign(d).theme, d.theme, id);
    for (const p of d.pages) for (const i of p.items) assert.ok(i.x + i.w <= 12.001 && i.y + i.h <= 8.001, id + ' ' + i.field);
  }
});
