import test from 'node:test';
import assert from 'node:assert';
import { APP_SCREEN_DEFAULT, programList, toMove } from '../src/core/appScreen';
import { openWindows } from '../src/main/appWindows';

const win = (handle: number, exe: string) => ({ handle, exe, title: exe });

test('ab Werk aus und ohne Programme', () => {
  assert.deepStrictEqual(APP_SCREEN_DEFAULT, { on: false, display: -1, apps: [] });
});
test('nur neu erschienene Fenster angehakter Programme werden verschoben', () => {
  const list = [win(1, 'discord.exe'), win(2, 'spotify.exe'), win(3, 'lmu.exe')];
  assert.deepStrictEqual(toMove(list, new Set([1]), ['discord.exe', 'spotify.exe']).map((w) => w.handle), [2]);
});
test('Liste enthält offene und schon angehakte Programme einmal', () => {
  const list = programList([win(1, 'discord.exe'), win(2, 'discord.exe')], ['spotify.exe']);
  assert.deepStrictEqual(list.map((p) => [p.exe, p.open, p.on]), [['discord.exe', true, false], ['spotify.exe', false, true]]);
});
test('unter Windows lassen sich die Fenster abfragen', () => {
  assert.ok(Array.isArray(openWindows()));
});
