import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packShare, unpackShare } from '../src/core/share';
import { DASH_PRESETS, fitDesign, touchPreset, type DashDesign } from '../src/core/dash';

test('Dashboard-Code hin und zurück; Programm-Tasten und Bilder bleiben draußen', () => {
  const d: DashDesign = { ...DASH_PRESETS.classic, pages: [{ name: 'Ä', items: [
    { id: 1, field: 'key', x: 0, y: 0, w: 2, h: 2, color: '', text: 'x', action: 'app:C:\\böse.exe', image: 'abcdef12' },
    { id: 2, field: 'key', x: 2, y: 0, w: 2, h: 2, color: '', action: 'keys:Alt+F4' },
    { id: 3, field: 'key', x: 4, y: 0, w: 2, h: 2, color: '', action: 'media:next' },
  ] }] };
  const back = unpackShare(packShare('touch', 'Mein', d), 'touch')!.data as DashDesign;
  assert.deepEqual(back.pages[0].items.map((i) => [i.action, i.image]), [[undefined, undefined], [undefined, undefined], ['media:next', undefined]]);
  assert.equal(back.pages[0].name, 'Ä');
});

test('Kachel-Dashboards: unbekannte Kacheln fliegen raus, falsche Art und Müll ergeben nichts', () => {
  const code = packShare('board', 'Grafik', { id: 'a', name: 'a', tiles: [{ id: 'map', x: 0, y: 0, w: 6, h: 8 }, { id: 'fremd', x: 6, y: 0, w: 6, h: 8 }] });
  const got = unpackShare(code, 'board', (id) => id === 'map')!;
  assert.equal((got.data as { tiles: unknown[] }).tiles.length, 1);
  assert.equal(unpackShare(code, 'wheel'), null);
  assert.equal(unpackShare('TLM1.!!!', 'board'), null);
});

test('neue Vorlagen sind gültige Designs', () => {
  for (const id of ['tacho', 'graph', 'racer']) assert.deepEqual(fitDesign(DASH_PRESETS[id]).pages.map((p) => p.items.length), DASH_PRESETS[id].pages.map((p) => p.items.length));
  for (const id of ['cockpit', 'graph', 'deck', 'voice'] as const) assert.ok(touchPreset(id, DASH_PRESETS.classic).pages.every((p) => p.items.length));
});
