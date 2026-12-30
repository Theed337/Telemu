import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAction, parseKeys, spotifyTitle, webUrl } from '../src/core/deck';
import { fitDesign, freeSlot, touchStart, DASH_PRESETS } from '../src/core/dash';
import { shortcutApps } from '../src/core/appList';
import { OVERLAY_GROUPS, groupOverlays, FIELD_GROUPS } from '../src/core/categories';
import { FIELDS } from '../src/ui/widgets';

test('Touch-Tasten: nur gültige Aktionen lösen etwas aus', () => {
  assert.deepEqual(parseKeys('Strg+Umschalt+M'), [0x11, 0x10, 0x4d]);
  assert.deepEqual(parseKeys('F13'), [0x7c]);
  assert.equal(parseKeys('Strg+Quatsch'), null);
  assert.deepEqual(parseKeys('-'), [0xbd]);
  assert.deepEqual(parseKeys('Strg+-'), [0x11, 0xbd]);
  assert.deepEqual(parseKeys('+'), [0xbb]);
  assert.deepEqual(parseKeys('Strg++'), [0x11, 0xbb]);
  assert.deepEqual(parseKeys('Num+'), [0x6b]);
  assert.deepEqual(parseKeys('Num-'), [0x6d]);
  assert.equal(parseKeys('Strg+'), null);
  assert.equal(parseKeys(''), null);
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

test('Programmliste: Spiele-Links bleiben, Deinstallieren und Webseiten fallen weg', () => {
  const list = shortcutApps([
    { name: 'Le Mans Ultimate', path: 'C:\\D\\Le Mans Ultimate.url', content: '[InternetShortcut]\r\nURL=steam://rungameid/2399420\r\n' },
    { name: 'Uninstall X', path: 'C:\\D\\u.lnk', content: '' },
    { name: 'Seite', path: 'C:\\D\\Seite.url', content: 'URL=https://x.de' },
    { name: 'Discord', path: 'C:\\D\\Discord.lnk', content: '' },
    { name: 'discord', path: 'C:\\E\\discord.lnk', content: '' },
  ]);
  assert.deepEqual(list.map((a) => a.action), ['app:C:\\D\\Discord.lnk', 'url:steam://rungameid/2399420']);
});

test('Tasten finden den nächsten freien Platz', () => {
  const at = (x: number, y: number) => ({ id: 1, field: 'key', x, y, w: 2, h: 2, color: '' });
  assert.deepEqual(freeSlot([], 2, 2), { x: 0, y: 0 });
  assert.deepEqual(freeSlot([at(0, 0)], 2, 2), { x: 2, y: 0 });
  assert.equal(freeSlot([{ ...at(0, 0), w: 12, h: 8 }], 2, 2), null);
});

test('Jedes Overlay steht genau in einer Kategorie', () => {
  const all = OVERLAY_GROUPS.flatMap(([, l]) => l);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual(groupOverlays(['pip', 'line', 'neu']), [['ov_coach', ['line']], ['ov_stream', ['pip']], ['', ['neu']]]);
});

test('Hinzufügen-Menü: jedes Messfeld steht genau in einer Gruppe', () => {
  const all = FIELD_GROUPS.flatMap(([, l]) => l);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), ['leds', 'tyres', ...Object.keys(FIELDS)].sort());
});
