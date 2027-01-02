import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CondMeter, condReport, isWet } from '../src/core/engine/conditions';
import { groups, type IntelLap } from '../src/core/engine/intelligence';
import { Storage } from '../src/core/storage';
import type { Frame } from '../src/core/types';

const frame = (temp: number, optimal: number, wetness = 0, game = 'lmu') => ({
  game, source: 'live', cars: [],
  session: { ambientC: 20, trackC: 30, rain: Number.NaN, wetness },
  player: { wheels: [0, 1, 2, 3].map((i) => ({ coreC: temp + i, tempC: 0, optimalC: optimal })) },
}) as unknown as Frame;

test('Bedingungen: Mittel, Höchstwert, Kelvin, fehlende Werte bleiben leer', () => {
  const m = new CondMeter();
  m.add(frame(80, 358.15)); m.add(frame(100, 358.15, 0.3));
  const c = m.result();
  assert.deepEqual(c.tyre, { avg: [90, 91, 92, 93], max: [100, 101, 102, 103], optimal: [85, 85, 85, 85] });
  assert.equal(c.air, 20); assert.equal(c.rain, null); assert.equal(c.wetness, 0.3);
  assert.ok(isWet({ cond: c }) && !isWet({}));
  const ir = new CondMeter(); ir.add(frame(80, 85, 0, 'iracing'));
  assert.equal(ir.result().tyre, undefined);
});

test('Auswertung: heiß ab 15 °C über dem Optimum, ohne Optimum keine Aussage', () => {
  const lap = (temp: number, optimal: number) => { const m = new CondMeter(); m.add(frame(temp, optimal)); return { cond: m.result() }; };
  assert.equal(condReport([lap(110, 85)]).wheels[0].state, 'hot');
  assert.equal(condReport([lap(60, 85)]).wheels[0].state, 'cold');
  assert.equal(condReport([lap(110, Number.NaN)]).wheels[0].state, 'unknown');
  assert.equal(condReport([{}]).last, false);
});

test('nasse und trockene Runden werden nicht gemischt; Speichern und Lesen', () => {
  const s = Array.from({ length: 60 }, (_, i) => ({ d: i * 5, t: i, v: 100, th: 1, br: 0, st: 0, g: 3, rpm: 1, x: 0, z: 0 }));
  const lap = (id: number, wetness: number | null): IntelLap => ({ id, started: '', track: 'a', className: 'b', vehicle: 'c', sessionId: 1, time: 100, samples: s, cond: wetness === null ? null : { air: 20, track: 30, rain: 0, wetness } } as IntelLap);
  assert.deepEqual(groups([lap(1, null), lap(2, 0.5), lap(3, 0)])[0].map((l) => l.id), [1, 3]);
  assert.deepEqual(groups([lap(1, null), lap(2, 0.5), lap(3, 0.6)])[0].map((l) => l.id), [2, 3]);

  const db = new Storage(join(mkdtempSync(join(tmpdir(), 'telemu-')), 't.sqlite'));
  const id = db.createSession({ track: 'a', type: 'practice', vehicle: 'c', className: 'b', source: 'live' });
  db.addLap(id, { lap: 1, time: 100, s1: null, s2: null, s3: null, valid: true, pit: false, stint: 1, fuelUsed: null, veUsed: null, treadLeft: null, samples: s, cond: lap(1, 0.5).cond! });
  assert.equal(db.intelLaps()[0].cond!.wetness, 0.5);
  db.close();
});
