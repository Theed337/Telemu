import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LightDirector, LIGHT_DEFAULT, LIGHT_EVENTS, LIGHT_GROUPS, lampColor, fitLights, hsv, lampEvent, type LightInput } from '../src/core/lights';
import { hueQuery } from '../src/main/lights';

const base: LightInput = { flag: null, inPits: false, rpmShare: 0.5, side: null, boxNow: false, personalBest: 100, place: 5, race: true, lapsOnFuel: 10, rain: 0, speed: 200 };

test('nach Gelb kurz Grün, Bestzeit und Platzgewinn melden sich', () => {
  const d = new LightDirector();
  assert.equal(d.active({ ...base, flag: 'yellow' }, 0)[0], 'yellow');
  assert.deepEqual(d.active({ ...base, personalBest: 99, place: 4 }, 1000), ['green', 'pb', 'gain', 'drive']);
  assert.deepEqual(d.active({ ...base, personalBest: 99, place: 4 }, 9000), ['drive']);
});

test('jede Lampe zeigt nur ihre Funktionen; Flaggen gehen vor, Abgeschaltetes bleibt aus', () => {
  const cfg = fitLights({});
  const lamp = (events: string[]) => ({ key: 'hue:1', name: 'x', events: events as never });
  assert.equal(lampEvent(['left', 'drive'], lamp(['left', 'drive']), cfg), 'left');
  assert.equal(lampEvent(['left', 'drive'], lamp(['right']), cfg), null);
  assert.equal(lampEvent(['yellow', 'left'], lamp(['left', 'yellow']), cfg), 'yellow');
  assert.equal(lampEvent(['box', 'right'], lamp(['box', 'right']), cfg), 'right');
  assert.equal(lampEvent(['shift'], lamp(['shift']), cfg), null);
  assert.ok(fitLights({ lamps: [{ key: 'hue:1', name: 'Play links' }] }).lamps[0].events.includes('left'));
});

test('eigene Lampenfarbe geht vor, Unsinn wird verworfen, jede Funktion steht in einer Gruppe', () => {
  const cfg = fitLights({ lamps: [{ key: 'hue:1', name: 'x', events: ['red', 'blue'], colors: { red: '#00ff00', blue: 'rot' } }] });
  assert.equal(lampColor(cfg.lamps[0], 'red', cfg), '#00ff00');
  assert.equal(lampColor(cfg.lamps[0], 'blue', cfg), cfg.events.blue.color);
  assert.deepEqual(Object.values(LIGHT_GROUPS).flat().sort(), [...LIGHT_EVENTS].sort());
});

test('Suchanfrage nach der Bridge ist ein gültiges DNS-Paket', () => {
  const q = hueQuery();
  assert.equal(q.readUInt16BE(4), 1);
  assert.ok(q.includes('_hue') && q.includes('local'));
  assert.equal(q.length, 12 + 1 + 4 + 1 + 4 + 1 + 5 + 1 + 4);
});

test('Einstellungen: nur Adressen im Heimnetz und gültige Lampen', () => {
  const c = fitLights({ hueIp: '8.8.8.8', lamps: [{ key: 'hue:3', name: 'a' }, { key: 'x' }], events: { red: { on: false, color: 'rot' } } });
  assert.equal(c.hueIp, '');
  assert.equal(c.lamps.length, 1);
  assert.deepEqual(c.events.red, { on: false, color: LIGHT_DEFAULT.events.red.color, blink: true });
  assert.deepEqual(hsv('#ff0000'), { hue: 0, sat: 254, val: 1 });
});
