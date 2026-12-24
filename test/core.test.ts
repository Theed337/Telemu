import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { DuckDBInstance } from '@duckdb/node-api';
import { parseFrame, BUFFER_SIZE } from '../src/core/shm/parser';
import { DemoSource } from '../src/core/sources/demo';
import { Core } from '../src/core/core';
import { Storage } from '../src/core/storage';
import { simulate } from '../src/core/engine/strategy';
import { corners, deltaTrace } from '../src/core/engine/analysis';
import { importRecording } from '../src/core/duckdbImport';

const dir = mkdtempSync(join(tmpdir(), 'sw-'));
const fixture = readFileSync(new URL('./fixture.bin', import.meta.url));

test('Parser liest die Speicherstruktur feldgenau', () => {
  assert.equal(fixture.length, BUFFER_SIZE);
  const f = parseFrame(fixture)!;
  assert.equal(f.session!.track, 'Testkurs');
  assert.equal(f.session!.type, 'race');
  assert.equal(f.session!.remaining, 2999.5);
  assert.equal(f.session!.maxLaps, null);
  assert.equal(f.cars.length, 2);
  const p = f.player!;
  assert.equal(p.gear, 4);
  assert.equal(Math.round(p.speedKmh), 180);
  assert.equal(p.fuel, 42.5);
  assert.ok(Math.abs(p.virtualEnergy! - 0.55) < 1e-6);
  assert.equal(p.place, 2);
  assert.equal(p.classPlace, 2);
  assert.equal(p.lastLap, 102.5);
  assert.equal(p.steering, -0.25);
  assert.equal(Math.round(p.wheels[0].tempC), 80);
  assert.equal(p.wheels[3].pressureKPa, 173);
});

test('Parser: kurzer oder leerer Puffer', () => {
  assert.equal(parseFrame(Buffer.alloc(10)), null);
  assert.equal(parseFrame(Buffer.alloc(BUFFER_SIZE))!.player, null);
});

test('Pipeline: Demo-Runden werden erkannt, gespeichert, nie als Bestzeit gewertet', () => {
  const storage = new Storage(join(dir, 'a.sqlite'));
  const core = new Core(storage);
  const src = new DemoSource(1 / 10);
  let snap = core.tick(src);
  for (let i = 0; i < 6000; i++) snap = core.tick(src);
  assert.ok(snap.laps.length >= 5, `nur ${snap.laps.length} Runden`);
  const l = snap.laps.at(-1)!;
  assert.ok(l.time! > 50 && l.time! < 150);
  assert.ok(Math.abs(l.fuelUsed! - 3.1) < 0.15);
  assert.ok(snap.plan!.fuel.avg5! > 2.9);
  assert.ok(snap.delta !== null && Math.abs(snap.delta) < 5);
  const [s] = storage.sessions();
  assert.equal(s.source, 'demo');
  assert.equal(storage.personalBest(s.track, s.className), null);
  const rows = storage.laps(s.id);
  const a = storage.trace(rows[1].id), b = storage.trace(rows[2].id);
  assert.ok(a.length > 300);
  assert.ok(deltaTrace(a, b).length > 100);
  assert.ok(corners(a, b).length >= 4);
  assert.deepEqual(deltaTrace(a, a).map((x) => x.dt).filter((x) => x !== 0), []);
  storage.backup(join(dir, 'b.sqlite'));
  storage.deleteSession(s.id);
  assert.equal(storage.laps(s.id).length, 0);
});

test('Simulation: Tankgrenze, Stopps, Plausibilität', () => {
  const r = simulate({ durationMin: 60, lapTime: 100, fuelPerLap: 4, tank: 80, vePerLapPct: 0, pitLaneSec: 30, refuelPerSec: 2, tyreSec: 25, degPerLap: 0.05, reserveLaps: 1 });
  assert.ok(r.length > 0);
  assert.ok(r[0].stintLaps <= 20);
  assert.ok(r[0].stops >= 1);
  assert.ok(r[0].laps >= 33 && r[0].laps <= 37);
  assert.ok(r.every((x) => x.tyreChanges <= x.stops));
  assert.deepEqual(simulate({ durationMin: 60, lapTime: 100, fuelPerLap: 90, tank: 80, vePerLapPct: 0, pitLaneSec: 30, refuelPerSec: 2, tyreSec: 25, degPerLap: 0, reserveLaps: 0 }), []);
});

test('DuckDB-Import (nachgebildetes Schema)', async () => {
  const file = join(dir, 'rec.duckdb');
  const inst = await DuckDBInstance.create(file);
  const con = await inst.connect();
  await con.run(`CREATE TABLE metadata(key VARCHAR, value VARCHAR); INSERT INTO metadata VALUES ('TrackName','Testkurs'),('CarName','Auto'),('CarClass','GT3'),('SessionType','Race')`);
  await con.run(`CREATE TABLE channelsList(channelName VARCHAR, frequency INTEGER, unit VARCHAR); INSERT INTO channelsList VALUES ('Lap Dist',10,'m'),('Ground Speed',10,'km/h'),('Fuel Level',10,'l')`);
  // 4 Runden zu je 30 s, 3000 m
  await con.run(`CREATE TABLE "Lap Dist" AS SELECT ((i % 300) * 10.0) AS value FROM range(1200) t(i)`);
  await con.run(`CREATE TABLE "Ground Speed" AS SELECT 360.0 AS value FROM range(1200)`);
  await con.run(`CREATE TABLE "Fuel Level" AS SELECT 50 - i * 0.01 AS value FROM range(1200) t(i)`);
  await con.run(`CREATE TABLE "Lap" AS SELECT i * 30.0 AS ts, i + 1 AS value FROM range(4) t(i)`);
  con.closeSync(); inst.closeSync();
  const rec = await importRecording(file);
  assert.equal(rec.track, 'Testkurs');
  assert.equal(rec.laps.length, 2);
  assert.ok(Math.abs(rec.laps[0].time! - 30) < 0.2);
  assert.ok(Math.abs(rec.laps[0].fuelUsed! - 3) < 0.05);
});

test('Leistung: ein Parser-Durchlauf unter 2 ms', () => {
  const t = performance.now();
  for (let i = 0; i < 500; i++) parseFrame(fixture);
  assert.ok((performance.now() - t) / 500 < 2);
});
