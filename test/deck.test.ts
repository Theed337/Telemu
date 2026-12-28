import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAction, parseKeys, spotifyTitle, webUrl } from '../src/core/deck';
import { fitDesign, touchStart, DASH_PRESETS } from '../src/core/dash';

test('Touch-Tasten: nur gültige Aktionen lösen etwas aus', () => {
  assert.deepEqual(parseKeys('Strg+Umschalt+M'), [0x11, 0x10, 0x4d]);
  assert.deepEqual(parseKeys('F13'), [0x7c]);
  assert.equal(parseKeys('Strg+Quatsch'), null);
  assert.deepEqual(parseAction('url:steam://rungameid/2399420'), { kind: 'url', value: 'steam://rungameid/2399420' });
  assert.equal(parseAction('app:C:\\Programme\\x.exe')?.kind, 'app');
  for (const bad of ['app:\\\\server\\x.exe', 'app:C:\\x.bat', 'url:file:///c:/x', 'media:boom', 'x:y', '', undefined]) assert.equal(parseAction(bad), null, String(bad));
  assert.equal(webUrl('http://x.de'), null);
  assert.equal(webUrl('javascript:alert(1)'), null);
  assert.equal(spotifyTitle('Band - Lied').title, 'Lied');
  assert.equal(spotifyTitle('Spotify Premium').playing, false);
});

test('Touch-Layout: entsteht aus dem Lenkrad-Dash und behält die Aktionen', () => {
  const d = fitDesign(touchStart(DASH_PRESETS.classic));
  assert.ok(d.pages[0].items.some((i) => i.field === 'key' && i.action?.startsWith('url:steam')));
  assert.ok(d.pages[0].items.every((i) => i.y + i.h <= 8));
  assert.ok(d.pages.at(-1)!.items.some((i) => i.field === 'web'));
});
