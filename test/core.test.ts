import { noteText } from '../src/ui/widgets';
import { chain, ownBrakePoints } from '../src/core/engine/coach';
import { encodeTga24 } from '../src/core/livery/iracing';
import { SpeedWatch, StoppedWatch } from '../src/core/engine/race';
import { FieldMemory } from '../src/core/engine/field';
import { setupView } from '../src/core/engine/setupView';
import { stamped } from '../src/core/engine/setupNames';
import { photoWheel, fitItem } from '../src/core/dash';
import { idealLap } from '../src/core/engine/ideal';
import { addBoard, fitBoards, removeBoard } from '../src/core/boards';
import { crc32, simhubPackage } from '../src/core/simhub';
import { radio } from '../src/core/engine/radio';
import { autoDesign, classOf } from '../src/core/dash';
import { MFD_DEFAULT, fitPages, pageAt } from '../src/core/mfd';
import { coach, dueNote, nextTip, paceNotes, parseReference } from '../src/core/engine/coach.ts';
import { hexToHsv, hsvToHex } from '../src/core/livery/color';
import { FrameHold } from '../src/core/sources/hold';
import { DASH_PRESETS, fitDesign } from '../src/core/dash.ts';
import { arrange, clamp, flow } from '../src/core/layout.ts';
import { findParts, grow, twins } from '../src/core/livery/parts.ts';
import { decode } from '../src/core/shm/parser';
import { gapSeconds } from '../src/core/engine/insights';
import { parseTrackLine } from '../src/core/sources/lmuRest';
import { parseSetup, diffSetups } from '../src/core/engine/setup.ts';
import { training } from '../src/core/engine/training.ts';
import { encodeTga, decodeTga } from '../src/core/livery/tga.ts';
import { Spotter } from '../src/core/engine/spotter.ts';
import { segmentTimes } from '../src/core/engine/segments.ts';
import { saving, trendPoint, coastMetres } from '../src/core/engine/insights.ts';
import { TyreMonitor } from '../src/core/engine/tyres.ts';
import { boxCall } from '../src/core/engine/boxCall.ts';
import { parseForecast, parsePitSeconds } from '../src/core/sources/lmuRest.ts';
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
import { DatabaseSync } from 'node:sqlite';
import { planTeam } from '../src/core/engine/teamPlan';
import { buildProfile } from '../src/core/engine/profile';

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

test('Teamplan: Rennen abgedeckt, Fahrzeit verteilt, Regeln eingehalten', () => {
  const p = planTeam({ raceMin: 360, lapTime: 210, lapsPerStint: 12, pitSec: 60, maxInRow: 2, minDriveMin: 60, maxDriveMin: 0, drivers: [{ name: 'A', offset: 0 }, { name: 'B', offset: 1 }, { name: 'C', offset: 2 }] })!;
  const last = p.stints.at(-1)!;
  assert.ok(last.startAt + last.duration >= 360 * 60);
  assert.ok(last.startAt < 360 * 60);
  const t = p.totals.map((d) => d.driveSec);
  assert.ok(Math.max(...t) - Math.min(...t) <= 13 * 212);
  assert.equal(p.warnings.length, 0);
  for (let i = 2; i < p.stints.length; i++) assert.ok(new Set(p.stints.slice(i - 2, i + 1).map((s) => s.driver)).size > 1);
  const solo = planTeam({ raceMin: 120, lapTime: 100, lapsPerStint: 20, pitSec: 30, maxInRow: 1, minDriveMin: 0, maxDriveMin: 60, drivers: [{ name: 'A', offset: 0 }] })!;
  assert.deepEqual(solo.warnings.map((w) => w.id), ['overMax']);
  assert.equal(planTeam({ raceMin: 60, lapTime: 0, lapsPerStint: 10, pitSec: 0, maxInRow: 1, minDriveMin: 0, maxDriveMin: 0, drivers: [] }), null);
});

test('Profil: Bewertung nur mit genug Daten, Ausreißer zählen nicht', () => {
  const lap = (time: number | null, valid = true) => ({ sessionId: 1, started: '2026-12-01T00:00:00Z', track: 'T', className: 'GT3', vehicle: 'V', trackLength: 5000, time, valid, pit: false });
  const few = buildProfile([lap(100), lap(101)]);
  assert.equal(few.scores.total, null);
  assert.equal(few.km, 10);
  const p = buildProfile([lap(100), lap(100), lap(100), lap(100), lap(100), lap(160), lap(null, false)]);
  assert.equal(p.scores.consistency, 100);
  assert.equal(p.scores.pace, 100);
  assert.equal(p.scores.clean, 86);
  assert.equal(p.records[0].best, 100);
  assert.equal(typeof p.records[0].date, 'string');
});

test('Datenbank aus 0.1.x wird ohne Verlust erweitert', () => {
  const file = join(dir, 'alt.sqlite');
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE sessions(id INTEGER PRIMARY KEY, started TEXT, track TEXT, type TEXT, vehicle TEXT, className TEXT, source TEXT, place INTEGER, classPlace INTEGER);
    INSERT INTO sessions(started,track,type,vehicle,className,source) VALUES('2026-12-24','Alt','race','V','GT3','live'); PRAGMA user_version=1`);
  old.close();
  const s = new Storage(file);
  assert.equal(s.sessions()[0].track, 'Alt');
  s.createSession({ track: 'Neu', type: 'race', vehicle: 'V', className: 'GT3', source: 'live', trackLength: 4000 });
  assert.equal(s.sessions().length, 2);
  s.close();
  new Storage(file).close();
});

test('Reifendruck: Vorschlag aus Zielwert oder Temperatur, Stintwechsel setzt zurück', () => {
  const src = new DemoSource(0.5), m = new TyreMonitor();
  for (let i = 0; i < 400; i++) m.update(src.read());
  const free = m.report({ front: 0, rear: 0 }).wheels;
  assert.deepEqual(free.map((w) => w.changeKPa), [-2, -2, 2, 2]);
  assert.equal(m.report({ front: 180, rear: 0 }).wheels[0].changeKPa, 8);
  const f = src.read();
  f.player!.inPits = true; m.update(f);
  assert.equal(m.report({ front: 0, rear: 0 }).wheels.length, 4);
  f.player!.inPits = false; m.update(f);
  assert.equal(m.report({ front: 0, rear: 0 }).wheels.length, 0);
});

test('Boxenansage: Kraftstoff und Reifen, reicht bis ins Ziel', () => {
  const f = new DemoSource().read();
  f.player!.lap = 5; f.player!.lapDist = 0;
  const plan = { lapsOnFuel: 3, lapsOnVe: null, lapsToGo: 20 } as any;
  assert.deepEqual(boxCall(f, plan, [], 1, 0.3), { lapsLeft: 1, lap: 6, reason: 'fuel' });
  assert.equal(boxCall(f, { ...plan, lapsToGo: 2 }, [], 1, 0.3), null);
  const laps = [0.6, 0.5, 0.4].map((treadLeft) => ({ stint: 1, treadLeft })) as any;
  f.player!.wheels.forEach((w) => (w.treadLeft = 0.4));
  assert.equal(boxCall(f, plan, laps, 1, 0.3)!.reason, 'tyres');
});

test('LMU-Schnittstelle: Wetter lesen, kaputte Antworten ignorieren', () => {
  const node = { WNV_SKY: { currentValue: 2 }, WNV_TEMPERATURE: { currentValue: 21 }, WNV_RAIN_CHANCE: { currentValue: 40 } };
  assert.deepEqual(parseForecast({ RACE: { NODE_50: node } }, 'race'), [{ at: 0.5, sky: 2, tempC: 21, rain: 0.4 }]);
  assert.deepEqual(parseForecast(null, 'race'), []);
  assert.equal(parsePitSeconds({ total: 0 }), null);
  assert.equal(parsePitSeconds({ total: 34.5 }), 34.5);
});

test('Spritsparen, Abstände und Rollanteil', () => {
  const f = new DemoSource().read();
  f.player!.fuel = 40; f.player!.fuelCapacity = 90; f.player!.virtualEnergy = null;
  const plan = { lapsToGo: 49, stopsNeeded: 2, fuel: { avg5: 3 } } as any;
  const [x] = saving(f, plan, 1);
  assert.equal(x.target, 2.6);
  assert.ok(Math.abs(x.save - 0.4) < 1e-9 && !x.realistic);
  assert.deepEqual(saving(f, { ...plan, stopsNeeded: 0 }, 1), []);
  assert.equal(trendPoint(f, 1)!.classPlace, 3);
  const s = (d: number, th: number) => ({ d, th, br: 0, v: 200 }) as any;
  assert.equal(coastMetres([s(0, 1), s(5, 0), s(10, 0), s(15, 1)]), 10);
});

test('Spotter: Seite, Freimeldung, langsames Auto voraus; Segmente', () => {
  const f = new DemoSource().read(), me = f.player!, other = f.cars[1];
  me.heading = 0; me.x = 0; me.z = 0; me.speedKmh = 200; me.lapDist = 1000;
  f.cars = [f.cars[0], other];
  const sp = new Spotter();
  // Blickrichtung -z: rechts ist -x
  other.x = -2.5; other.z = 0; other.lapDist = 1100; f.session!.currentET = 10;
  assert.equal(sp.update(f).side, 'right');
  other.x = 2.5; f.session!.currentET = 10.1;
  assert.equal(sp.update(f).side, 'left');
  other.x = 0; other.z = -100; f.session!.currentET = 11;
  const s = sp.update(f);
  assert.equal(s.side, null); assert.ok(s.clear); assert.equal(Math.round(s.hazard!), 100);
  const samples = [0, 100, 200].map((d, i) => ({ d, t: i * 2 })) as any;
  assert.deepEqual(segmentTimes(samples, 0, 200, 2), [2, 2]);
});

test('TGA: schreiben und lesen ergibt dasselbe Bild, auch RLE', () => {
  const img = { width: 2, height: 2, data: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 255, 9, 8, 7, 6]) };
  const file = encodeTga(img);
  assert.equal(file.length, 18 + 16);
  assert.equal(file[16], 32);
  assert.deepEqual([...decodeTga(file).data], [...img.data]);
  const rle = new Uint8Array([0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 1, 0, 24, 32, 129, 30, 20, 10]);
  assert.deepEqual([...decodeTga(rle).data], [10, 20, 30, 255, 10, 20, 30, 255]);
  assert.throws(() => decodeTga(new Uint8Array(18)));
});

test('Setups vergleichen und Training auswerten', () => {
  const a = parseSetup('[FRONTLEFT]\r\nPressureSetting=10//150 kPa\r\n//Kommentar\r\nCamber=3');
  assert.deepEqual(a, [{ key: 'FRONTLEFT · PressureSetting', value: '150 kPa' }, { key: 'FRONTLEFT · Camber', value: '3' }]);
  const b = parseSetup('[FRONTLEFT]\nPressureSetting=12//154 kPa\nCamber=3');
  assert.deepEqual(diffSetups(a, b), [{ key: 'FRONTLEFT · PressureSetting', a: '150 kPa', b: '154 kPa' }]);
  const lap = (pace: number) => Array.from({ length: 13 }, (_, i) => ({ d: i * 100, t: i * pace })) as any;
  const t = training([lap(2), lap(2.5), lap(3)], 4)!;
  assert.equal(t.theoretical, 24); assert.equal(t.average, 30);
  assert.equal(training([lap(2)]), null);
});

test('Streckenlinie: nur passende Linien, Boxengasse getrennt', () => {
  const circle = Array.from({ length: 1200 }, (_, i) => ({ type: 0, x: 500 * Math.cos(i / 1200 * 2 * Math.PI), y: 0, z: 500 * Math.sin(i / 1200 * 2 * Math.PI) }));
  const line = parseTrackLine([...circle, { type: 1, x: 1, y: 0, z: 2 }, { type: 7, x: 9, y: 0, z: 9 }, { type: 0, x: 'a', z: 1 }], 'T', 3141);
  assert.ok(line);
  assert.equal(line.racing.length, 400);
  assert.deepEqual(line.pit, [[1, 2]]);
  assert.equal(parseTrackLine(circle, 'T', 5000), null);
  assert.equal(parseTrackLine(null, 'T', 3141), null);
});

test('Abstand: im Rennen über die Strecke, sonst über die Bestzeit', () => {
  const car = (laps: number, timeIntoLap: number, bestLap: number | null) => ({ laps, timeIntoLap, bestLap, estLap: 140 }) as never;
  const me = car(14, 30, 146.316), other = car(11, 40, 149.663);
  assert.equal(gapSeconds(true, me, other), -410);
  assert.ok(Math.abs(gapSeconds(false, me, other)! + 3.347) < 1e-9);
  assert.equal(gapSeconds(false, me, car(1, 0, null)), null);
});

test('Namen: UTF-8 und Latin-1', () => {
  assert.equal(decode(Buffer.from('José María López', 'utf8')), 'José María López');
  assert.equal(decode(Buffer.from('François', 'latin1')), 'François');
});

test('Kurze Aussetzer werden überbrückt, längere nicht', () => {
  const good = { source: 'live', session: {}, player: {}, cars: [] } as never;
  const empty = { source: 'live', session: null, player: null, cars: [] } as never;
  const h = new FrameHold(2000);
  assert.equal(h.pass(empty, 0), empty);
  h.pass(good, 1000);
  assert.equal(h.pass(empty, 2500), good);
  assert.equal(h.pass(null, 2900), good);
  assert.equal(h.pass(empty, 3100), empty);
});

test('Lackierung: Teile werden als zusammenhängende Flächen erkannt und wachsen am Rand', () => {
  const inside = Uint8Array.from([1, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0]);
  const map = findParts(inside, 5, 4, 2);
  assert.equal(map.parts.length, 2);
  assert.deepEqual([map.parts[0].w, map.parts[0].h, map.parts[0].size], [2, 2, 4]);
  assert.equal(grow(map, 1)[2], 1);
  assert.equal(findParts(inside, 5, 4, 4).parts.length, 1);
});

test('Dashboard-Layout: Zeilen füllen und Überlappungen nach unten schieben', () => {
  const boxes = flow([{ id: 'a', w: 8, h: 4 }, { id: 'b', w: 4, h: 6 }, { id: 'c', w: 6, h: 3 }]);
  assert.deepEqual(boxes.map((b) => [b.x, b.y, b.h]), [[0, 0, 6], [8, 0, 6], [0, 6, 3]]);
  const moved = arrange(boxes.map((b) => (b.id === 'c' ? { ...b, y: 0 } : b)), 'c');
  assert.deepEqual(moved.map((b) => [b.id, b.y]), [['a', 3], ['b', 0], ['c', 0]]);
  assert.equal(clamp({ id: 'x', x: 11, y: -2, w: 5, h: 1 }).x, 7);
});

test('Lenkrad-Dash: ungültige Werte werden auf das Raster begrenzt, Vorlagen sind gültig', () => {
  const d = fitDesign({ bg: 'red;x', items: [{ id: 1, field: 'gear', x: 20, y: -1, w: 30, h: 2, color: '"><img>' }] });
  const first = d.pages[0].items[0];
  assert.deepEqual([d.bg, first.x, first.y, first.w, first.color], ['', 0, 0, 12, '']);
  for (const p of Object.values(DASH_PRESETS)) assert.deepEqual(fitDesign(p), p);
  // alte, einseitige Designs bleiben erhalten; kaputte Daten ergeben die Vorlage
  assert.equal(d.pages.length, 1);
  assert.deepEqual(fitDesign(null), DASH_PRESETS.classic);
});

import { angleTo, handleAt, inside } from '../src/core/livery/hit.ts';
test('Editor: Treffer und Griffe berücksichtigen die Drehung', () => {
  const b = { x: 100, y: 100, w: 100, h: 20, rot: 90 };
  assert.ok(inside(b, 100, 145, 1));
  assert.ok(!inside(b, 145, 100, 1));
  assert.equal(handleAt({ ...b, rot: 0 }, 150, 110, 30, 5), 'scale');
  assert.equal(handleAt({ ...b, rot: 0 }, 100, 60, 30, 5), 'rotate');
  assert.equal(angleTo(b, 200, 100, false), 90);
  assert.equal(angleTo(b, 100, 0, true), 0);
});

import { cleanHost, makeCode, parsePairing, roomUrl } from '../src/core/relay/protocol.ts';
test('Zweitkamera: Kopplungscode', () => {
  const code = makeCode((b) => b.fill(1));
  assert.equal(code.length, 10);
  assert.equal(cleanHost('https://Telemu-Relay.Max.workers.dev/'), 'telemu-relay.max.workers.dev');
  const p = parsePairing(`${code.toLowerCase()}@telemu-relay.max.workers.dev`)!;
  assert.equal(roomUrl(p, 'cam'), `wss://telemu-relay.max.workers.dev/room/${code}?role=cam`);
  assert.equal(parsePairing('ABC@x.de'), null);
  assert.equal(parsePairing(`${code}@evil host`), null);
  assert.ok(roomUrl(parsePairing(`${code}@127.0.0.1:8799`)!, 'view').startsWith('ws://'));
});

test('Runden gehen nicht verloren, wenn die Streckenposition nur fünfmal je Sekunde kommt', () => {
  const L = 7000, v = 50, template = parseFrame(fixture)!;
  let tick = 0, lastLap: number | null = null, scored = 0;
  const source = {
    kind: 'demo' as const, close() {},
    read() {
      const t = tick++ / 30, lap = Math.floor((v * t) / L), lapStartET = (lap * L) / v;
      // Scoring (Position, letzte Rundenzeit) hinkt der Telemetrie hinterher
      if (tick % 6 === 2) { scored = (v * t) % L; lastLap = lap > 0 ? L / v + lap / 100 : null; }
      return {
        source: 'demo' as const, cars: [],
        session: { ...template.session!, currentET: t, trackLength: L },
        player: { ...template.player!, lap, lapStartET, elapsed: t, lapDist: scored, speedKmh: v * 3.6, lastLap, lapInvalid: false, inPits: false },
      };
    },
  };
  const storage = new Storage(join(dir, 'lag.sqlite'));
  const core = new Core(storage);
  let snap = core.tick(source);
  for (let i = 0; i < 30 * (L / v) * 6.5; i++) snap = core.tick(source);
  assert.deepEqual(snap.laps.map((l) => l.lap), [0, 1, 2, 3, 4, 5]);
  assert.ok(snap.laps.length >= 5, `nur ${snap.laps.length} Runden`);
  assert.ok(snap.laps.slice(1).every((l) => l.valid && Math.abs(l.time! - (L / v + (l.lap + 1) / 100)) < 1e-6), JSON.stringify(snap.laps.map((l) => l.time)));
  const trace = storage.trace(storage.laps(storage.sessions()[0].id)[2].id);
  assert.ok(trace.length > 600 && trace[0].d < 20, `${trace.length} Punkte, Start ${trace[0]?.d}`);
  assert.ok(snap.delta !== null && Math.abs(snap.delta) < 0.1, `Delta ${snap.delta}`);
});

test('Gegenstücke: gespiegelte Teile werden gefunden, Einzelteile nicht', () => {
  const w = 200, inside = new Uint8Array(w * w);
  const rect = (x: number, y: number, rw: number, rh: number) => { for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) inside[j * w + i] = 1; };
  rect(20, 20, 40, 20); rect(20, 160, 40, 20); // Seiten, oben/unten gespiegelt
  rect(100, 30, 20, 20); rect(100, 150, 20, 20);
  rect(90, 80, 70, 40); // Dach in der Mitte
  const map = findParts(inside, w, w, 10), pairs = twins(map);
  const at = (x: number, y: number) => map.labels[y * w + x];
  assert.equal(pairs[at(30, 25)], at(30, 165));
  assert.equal(pairs[at(105, 35)], at(105, 155));
  assert.equal(pairs[at(100, 90)], undefined);
});

test('Farbrad: Hex und HSV passen zueinander', () => {
  for (const hex of ['#ff0000', '#00ff00', '#0057b8', '#ffffff', '#000000', '#d4af37']) assert.equal(hsvToHex(hexToHsv(hex)), hex);
  assert.deepEqual(hexToHsv('#ff0000'), [0, 1, 1]);
});

test('Coach: zu frühes Bremsen und langsame Kurve werden benannt, nächster Hinweis stimmt', () => {
  const lap = (brakeAt: number, apex: number) => Array.from({ length: 201 }, (_, i) => {
    const d = i * 10, braking = d >= brakeAt && d < 1000;
    const v = braking ? apex : 200;
    return { d, t: 0, v, th: braking ? 0 : 1, br: braking ? 1 : 0, st: 0, g: 4, rpm: 7000, x: d, z: 0 };
  }).map((s, i, all) => ({ ...s, t: all.slice(1, i + 1).reduce((sum, x) => sum + 10 / (x.v / 3.6), 0) }));
  const tips = coach(lap(900, 100), lap(850, 90));
  assert.equal(tips[0].code, 'brakeEarly');
  assert.equal(tips[0].value, 50);
  assert.equal(nextTip(tips, 100, 2000)!.metres, 800);
  assert.equal(nextTip(tips, 1500, 2000)!.metres, 1400);
  assert.deepEqual(coach(lap(900, 100), lap(900, 100)), []);
});

test('Referenzrunde: nur saubere Dateien werden angenommen', () => {
  const samples = Array.from({ length: 60 }, (_, i) => ({ d: i, t: i, v: 1, th: 0, br: 0, st: 0, g: 1, rpm: 1, x: 0, z: 0 }));
  const good = { telemu: 'lap', version: 1, track: 'Spa', className: 'GT3', time: 130, samples };
  assert.equal(parseReference(JSON.stringify(good)).samples.length, 60);
  for (const bad of ['x', '{}', JSON.stringify({ ...good, time: -1 }), JSON.stringify({ ...good, samples: [{ d: 'a' }] })]) assert.throws(() => parseReference(bad), /err_lapfile/);
});

test('Ansagen: Richtung, Gang und Zeitpunkt', () => {
  const ref = Array.from({ length: 201 }, (_, i) => { const d = i * 10, zone = d >= 900 && d < 1100; return { d, t: i, v: zone ? 90 : 220, th: zone ? 0 : 1, br: zone ? 1 : 0, st: d >= 930 && d < 1100 ? -0.4 : 0, g: zone ? 2 : 5, rpm: 7000, x: d, z: 0 }; });
  const [note] = paceNotes(ref, ref, []);
  assert.equal(note.dir, 'left');
  assert.equal(note.gear, 2);
  assert.equal(dueNote([note], 100, 216, 2000), null);
  assert.equal(dueNote([note], 700, 216, 2000), note);
  assert.equal(dueNote([note], 950, 90, 2000), null);
});

import { coasted } from '../src/core/core.ts';

test('Segeln: nur Meter ohne Gas und Bremse zählen, Sprünge nicht', () => {
  const at = (d: number, th: number, br: number) => ({ t: 0, d, v: 0, th, br, st: 0, g: 3, rpm: 0, x: 0, z: 0 });
  assert.equal(coasted([at(0, 1, 0), at(10, 0, 0), at(30, 0, 0), at(40, 0, 1), at(5000, 0, 0)]), 30);
});

import { flagFor, rawDiag } from '../src/core/shm/parser.ts';

test('Flaggen: Abbruch und Full Course Yellow gehen vor, sonst Gelb oder Blau', () => {
  assert.deepEqual([flagFor(7, true, 6), flagFor(6, true, 6), flagFor(5, true, 6), flagFor(5, false, 6), flagFor(5, false, 0)], ['red', 'fcy', 'yellow', 'blue', null]);
});

test('Testfahrt-Protokoll: Rohwerte enthalten keine Namen', () => {
  const raw = rawDiag(readFileSync(new URL('./fixture.bin', import.meta.url)));
  assert.ok(raw && 'mSpeedLimiterActive' in raw && 'mFlag' in raw);
  assert.ok(Object.values(raw).every((v) => typeof v === 'number' || (Array.isArray(v) && v.every((n) => typeof n === 'number'))));
});

import { irDiag, irFlag, irInfo, IR_HEADER, IR_VAR, parseIracing } from '../src/core/shm/iracing.ts';
import { EVO_SIZE, GR, PH, ST, evoFlag, parseEvo } from '../src/core/shm/acevo.ts';

/** Baut einen iRacing-Speicherbereich mit den angegebenen Variablen nach. */
function irBuffer(vars: Record<string, number[]>, yaml: string) {
  const names = Object.keys(vars), list = IR_HEADER, info = list + names.length * IR_VAR, data = info + 4000;
  const b = Buffer.alloc(data + 4096);
  [2, 1, 60, 1, 4000, info, names.length, list, 1, 4096].forEach((v, i) => b.writeInt32LE(v, i * 4));
  b.writeInt32LE(5, 48); b.writeInt32LE(data, 52);
  b.write(yaml, info);
  let offset = 0;
  names.forEach((n, i) => {
    const o = list + i * IR_VAR, values = vars[n];
    b.writeInt32LE(4, o); b.writeInt32LE(offset, o + 4); b.writeInt32LE(values.length, o + 8); b.write(n, o + 16);
    for (const v of values) { b.writeFloatLE(v, data + offset); offset += 4; }
  });
  return b;
}
const YAML = `---
WeekendInfo:
 TrackDisplayName: Spa
 TrackLength: 7.00 km
SessionInfo:
 Sessions:
 - SessionNum: 0
   SessionLaps: unlimited
   SessionType: Race
DriverInfo:
 DriverCarIdx: 0
 DriverCarFuelMaxLtr: 100.0
 DriverCarMaxFuelPct: 0.5
 Drivers:
 - CarIdx: 0
   UserName: Ich
   CarNumber: "7"
   CarScreenName: Testauto
   CarClassShortName: GT3
 - CarIdx: 1
   UserName: Pace
   CarIsPaceCar: 1
`;

test('iRacing: Sitzung, eigenes Auto, Flaggen und Seitenwarnung', () => {
  assert.equal(irInfo(YAML).fuelMax, 50);
  const buf = irBuffer({ SessionNum: [0], IsOnTrack: [1], Speed: [50], Gear: [3], FuelLevel: [42], Lap: [4], LapDist: [1000], SessionTime: [600], LapCurrentLapTime: [20], CarIdxLapDistPct: [0.25, 0.3], CarIdxPosition: [2, 0], CarLeftRight: [3], SessionFlags: [0x20], Clutch: [1] }, YAML);
  const f = parseIracing(buf)!;
  assert.deepEqual([f.game, f.session!.track, f.session!.type, f.session!.trackLength], ['iracing', 'Spa · iRacing', 'race', 7000]);
  assert.equal(f.cars.length, 1);
  // keine Namen aus iRacing, nur die Startnummer
  assert.equal(f.cars[0].driver, '#7');
  assert.ok(!JSON.stringify(f).includes('Ich'));
  const p = f.player!;
  assert.deepEqual([p.speedKmh, p.gear, p.fuel, p.fuelCapacity, p.clutch, p.lapStartET, p.flag, p.sides], [180, 3, 42, 50, 0, 580, 'blue', { left: false, right: true }]);
  assert.ok(Number.isNaN(p.wheels[0].treadLeft) && Number.isNaN(p.x));
  assert.equal(irDiag(buf)!.Gear, 3);
  assert.equal(parseIracing(Buffer.alloc(IR_HEADER)), null);
  assert.deepEqual([irFlag(0x10), irFlag(0x4000), irFlag(0x8), irFlag(0x4)], ['red', 'fcy', 'yellow', null]);
});

test('AC EVO: nur im laufenden Spiel, Werte aus den berechneten Versätzen', () => {
  const ph = Buffer.alloc(EVO_SIZE.physics), gr = Buffer.alloc(EVO_SIZE.graphics), st = Buffer.alloc(EVO_SIZE.static);
  assert.equal(parseEvo(ph, gr, st, 100), null);
  gr.writeInt32LE(2, GR.status); st.write('Monza', ST.track); st.writeFloatLE(5000, ST.length); st.writeInt32LE(1, ST.session);
  ph.writeInt32LE(4, PH.gear); ph.writeFloatLE(200, PH.speedKmh); ph.writeFloatLE(27, PH.pressure); ph.writeFloatLE(0.6, PH.brakeBias);
  gr.writeFloatLE(0.5, GR.npos); gr.writeInt32LE(30000, GR.currentLapMs); gr.writeInt32LE(5, GR.flag); gr.write('Testwagen', GR.carModel);
  const f = parseEvo(ph, gr, st, 100)!, p = f.player!;
  assert.deepEqual([f.session!.track, f.session!.type, p.gear, p.speedKmh, p.lapDist, p.lapStartET, p.flag, p.vehicle], ['Monza · AC EVO', 'race', 3, 200, 2500, 70, 'yellow', 'Testwagen']);
  assert.ok(Math.abs(p.wheels[0].pressureKPa - 186.16) < 0.1 && Math.abs(p.brakeBiasRear - 0.4) < 1e-6);
  assert.equal(evoFlag(0, 3), 'red');
});

import { FovAdvisor, HeadFilter, TRACK_DEFAULTS, distanceFor, fovFor, poseFromMatrix, screenSize, udpPacket, ZERO } from '../src/core/tracking.ts';

test('FOV: Bildschirmmaße, Formel und Umkehrung', () => {
  const size = screenSize({ ...TRACK_DEFAULTS, inches: 27 });
  assert.ok(Math.abs(size.w - 59.8) < 0.1 && Math.abs(size.h - 33.6) < 0.1);
  assert.ok(Math.abs(fovFor(size.h, 70) - 26.99) < 0.1);
  assert.ok(Math.abs(distanceFor(size.h, fovFor(size.h, 55)) - 55) < 1e-9);
  assert.deepEqual(screenSize({ ...TRACK_DEFAULTS, aspect: 'res', resW: 1920, resH: 1080 }), screenSize(TRACK_DEFAULTS));
});

test('FOV-Empfehlung bleibt bei kleinen Bewegungen ruhig', () => {
  const s = { ...TRACK_DEFAULTS, fov: true, interval: 1, minChange: 2 }, a = new FovAdvisor();
  let t = 1000, r = a.update(70, s, t);
  for (let i = 0; i < 12; i++) r = a.update(70, s, (t += 100));
  const first = r.vertical;
  for (let i = 0; i < 30; i++) r = a.update(70 + (i % 2), s, (t += 100));
  assert.equal(r.vertical, first);
  for (let i = 0; i < 30; i++) r = a.update(50, s, (t += 100));
  assert.ok(r.vertical > first + 5);
  assert.equal(a.update(50, { ...s, fovManual: 40 }, t + 100).vertical, 40);
  assert.equal(a.update(null, { ...s, distMode: 'manual', manualCm: 20, fovMax: 60 }, t + 200).vertical, 60);
});

test('Kopf-Filter: Zentrum, Totzone, Grenze und sanfte Rückkehr ohne Gesicht', () => {
  const s = { ...TRACK_DEFAULTS, smooth: 0, deadzone: 2, sensYaw: 4, maxYaw: 60 }, f = new HeadFilter();
  let t = 1000;
  f.update({ ...ZERO, yaw: 5 }, s, t);
  let out = f.update({ ...ZERO, yaw: 6.5 }, s, (t += 33));
  assert.ok(Math.abs(out.yaw) < 0.01);
  for (let i = 0; i < 20; i++) out = f.update({ ...ZERO, yaw: 40 }, s, (t += 33));
  assert.ok(Math.abs(out.yaw - 60) < 0.1);
  out = f.update(null, s, (t += 33));
  assert.ok(Math.abs(out.yaw - 60) < 0.1, 'kurz halten');
  const before = out.yaw;
  for (let i = 0; i < 20; i++) out = f.update(null, s, (t += 33));
  assert.ok(out.yaw < before && out.yaw > 0, 'kein Sprung');
  for (let i = 0; i < 200; i++) out = f.update(null, s, (t += 33));
  assert.ok(Math.abs(out.yaw) < 0.5);
});

test('Kopflage aus der Matrix und UDP-Paket für OpenTrack', () => {
  const a = (20 * Math.PI) / 180;
  // Drehung um die Hochachse, spaltenweise, 60 cm vor der Kamera
  const p = poseFromMatrix([Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 1, 2, -60, 1]);
  assert.ok(Math.abs(p.yaw - 20) < 1e-6 && Math.abs(p.pitch) < 1e-6 && p.z === 60);
  const d = new DataView(udpPacket(p).buffer);
  assert.deepEqual([d.byteLength, d.getFloat64(0, true), d.getFloat64(16, true), Math.round(d.getFloat64(24, true))], [48, 1, 60, 20]);
});

import { phoneUrl } from '../src/core/tracking.ts';
test('Handy-Kamera: Code steht hinter # und geht nicht an den Server', () => {
  assert.equal(phoneUrl('telemu-relay.telemu.workers.dev', 'ABCDEFGH23'), 'https://telemu-relay.telemu.workers.dev/phone#ABCDEFGH23');
  assert.ok(phoneUrl('localhost:8787', 'X').startsWith('http://'));
});

import { RIG_MAP, detectAxis, readInputs } from '../src/core/rig.ts';
import { RIG_PRESETS } from '../src/core/dash.ts';

test('Virtuelles Lenkrad: Achsen anlernen und umrechnen, Vorlagen gültig', () => {
  const dev = (axes: number[], buttons = [false, false]) => [{ id: 'w', axes, buttons }];
  const gas = detectAxis(dev([0, 1]), dev([0.05, -1]))!;
  assert.deepEqual(gas, { dev: 'w', axis: 1, rest: 1, full: -1 });
  assert.equal(detectAxis(dev([0, 1]), dev([0.1, 0.9])), null);
  const s = readInputs(dev([-0.5, 0], [false, true]), { ...RIG_MAP, throttle: gas, steer: { dev: 'w', axis: 0, rest: 0, full: 1 } });
  assert.deepEqual([s.throttle, s.steer, s.brake, s.pressed], [0.5, -0.5, null, ['w|1']]);
  for (const p of Object.values(RIG_PRESETS)) assert.deepEqual(fitDesign(p, RIG_PRESETS.full), p);
});

test('Freie Elemente: Zusätze werden begrenzt, gefährliche Werte verworfen', () => {
  const i = fitDesign({ pages: [{ name: '1', items: [{ id: 1, field: 'image', x: 1.25, y: 2.5, w: 3, h: 3, color: '', rot: 999, opacity: 9, image: '../x', fill: 'url(x)' }] }] }).pages[0].items[0];
  assert.deepEqual(i, { id: 1, field: 'image', w: 3, h: 3, x: 1.25, y: 2.5, color: '', rot: 180 });
});

import { openTrackProfile } from '../src/core/opentrack.ts';

test('OpenTrack-Profil: nur Eingabe, Ausgabe und Port ändern, Rest behalten', () => {
  const out = openTrackProfile('[migrations]\r\nlast=1\r\n\r\n[modules]\r\nprotocol-dll=vjoystick\r\n\r\n[other]\r\nport=1\r\n', 4242);
  assert.equal(out, '[migrations]\r\nlast=1\r\n\r\n[modules]\r\nprotocol-dll=freetrack\r\ntracker-dll=udp\r\nfilter-dll=\r\n\r\n[other]\r\nport=1\r\n\r\n[udp-tracker]\r\nport=4242\r\n');
  assert.equal(openTrackProfile(out, 4242), out);
  assert.match(openTrackProfile('', 5000), /\[modules\]\r\ntracker-dll=udp\r\nprotocol-dll=freetrack\r\nfilter-dll=\r\n\r\n\[udp-tracker\]\r\nport=5000/);
});

import { parseLmuControls } from '../src/core/lmuControls.ts';
import { readReport } from '../src/core/hid.ts';
import { zeroMap, readInputs as rigRead, RIG_MAP as BASE_MAP } from '../src/core/rig.ts';
import { rigFromControls } from '../src/core/rigBuild.ts';

test('LMU-Belegung: Achsen, Wippen und Knöpfe werden übernommen', () => {
  const dev = 'MOZA R12 Base-B69D4DCF02755AD5';
  const c = parseLmuControls(JSON.stringify({
    Devices: { [dev]: { 'input axis properties': { 'X+': { center: 0.5, max: 1 }, 'RZ+': { center: 0, max: 1 } }, options: { 'Steering Wheel Maximum Rotation': 540 } } },
    Input: { 'Steer Right': { device: dev, id: 0 }, Brake: { device: dev, id: 10 }, 'Shift Down': { device: dev, id: 44 }, 'Traction Control Up': { device: dev, id: 85 } },
  }));
  assert.deepEqual(c.steer, { dev: 'MOZA R12 Base', axis: 0, rest: 0, full: 1 });
  assert.deepEqual(c.brake, { dev: 'MOZA R12 Base', axis: 5, rest: -1, full: 1 });
  assert.equal(c.range, 540);
  assert.deepEqual(c.buttons.map((b) => b.button), [12, 53]);
  const d = rigFromControls(c);
  assert.equal(d.pages[0].items.find((i) => i.field === 'paddleL')?.bind, 'MOZA R12 Base|12');
  assert.equal(d.pages[0].items.find((i) => i.text === 'TC+')?.spin, true);
});

test('HID-Bericht: Knöpfe über 32 und Achsen; Nullpunkt', () => {
  const state = { axes: [] as number[], buttons: [] as boolean[] };
  const bytes = new Uint8Array(2 + 8);
  bytes[0] = 0xff; bytes[1] = 0xff; // X = Vollausschlag
  bytes[2 + 6] = 1 << 5; // Knopf 54
  readReport({ items: [{ usages: [0x10030], reportSize: 16, reportCount: 1, logicalMinimum: 0, logicalMaximum: -1 }, { isRange: true, usageMinimum: 0x90001, usageMaximum: 0x90040, reportSize: 1, reportCount: 64 }] }, new DataView(bytes.buffer), state);
  assert.equal(state.axes[0], 1);
  assert.deepEqual(state.buttons.flatMap((on, i) => (on ? [i] : [])), [53]);
  const map = { ...BASE_MAP, steer: { dev: 'w', axis: 0, rest: 0, full: 1 }, brake: { dev: 'w', axis: 1, rest: -1, full: 1 } };
  const devices = [{ id: 'w', axes: [0.04, -0.9], buttons: [] }];
  assert.notEqual(rigRead(devices, map).brake, 0);
  const z = rigRead(devices, zeroMap(devices, map));
  assert.equal(z.steer, 0); assert.equal(z.brake, 0);
});

import { PitEntryFinder, pitStage } from '../src/core/engine/pitReminder.ts';

test('Box-Erinnerung: Einfahrt merken und zweimal davor erinnern', () => {
  const f = new PitEntryFinder();
  assert.equal(f.update(6500, false, 200, 1000), null);
  assert.equal(f.update(6505, true, 180, 1033), 6505);
  assert.equal(f.update(100, false, 0, 9000), null);
  assert.equal(f.update(6600, true, 0, 9033), null, 'Sprung in die Box zählt nicht');
  const notes = [1000, 3000, 5400, 6100];
  assert.equal(pitStage(4000, 7000, 6500, notes), 0);
  assert.equal(pitStage(5450, 7000, 6500, notes), 1);
  assert.equal(pitStage(6150, 7000, 6500, notes), 2);
  assert.equal(pitStage(6600, 7000, 6500, notes), 0);
  assert.equal(pitStage(6700, 7000, undefined, []), 2);
  assert.equal(pitStage(6950, 7000, 100, []), 2, 'Einfahrt hinter Start/Ziel');
});

import { LapStatsCollector, camberDirection, learn, propose, readParams, summary, writeSetup, type LapStats, type Project } from '../src/core/engine/setupCoach.ts';

const SVM = ['[REARWING]', 'RWSetting=5//0.8 deg', '[SUSPENSION]', 'FrontAntiSwaySetting=2//P2', 'RearAntiSwaySetting=1//P1', 'FrontWheelTrackSetting=0//Non-adjustable', '[FRONTLEFT]', 'CamberSetting=32//-1.80 deg', 'PressureSetting=5//141 kPa', '[FRONTRIGHT]', 'CamberSetting=32//-1.80 deg', 'PressureSetting=5//141 kPa', '[REARLEFT]', 'CamberSetting=28//-1.20 deg', 'PressureSetting=5//141 kPa', '[REARRIGHT]', 'CamberSetting=28//-1.20 deg', 'PressureSetting=5//141 kPa', '[GENERAL]', 'Notes=""'].join('\r\n');
const lapOf = (time: number, mid = 90, more: Partial<LapStats> = {}): LapStats => ({ time, valid: true, pit: false, temps: [[80, mid, 89], [89, mid, 80], [80, 84, 89], [89, 84, 80]], abs: 0.1, tc: 0.1, counter: 0.02, wet: 0, trackC: 25, fuel: 50, ...more });
const project = (): Project => ({ id: '1', name: 'b', base: 'b.svm', folder: 'Spa', out: 'Telemu b Rennen.svm', purpose: 'race', weather: 'dry', track: '', className: '', status: 'measure', offsets: {}, change: null, baseLaps: [], testLaps: [], blocked: [], history: [], note: '' });

test('Setup-Datei: nur verstellbare Werte, Rest bleibt', () => {
  const p = readParams(SVM);
  assert.equal(p['SUSPENSION.FrontWheelTrackSetting'], undefined);
  assert.equal(camberDirection(p), 1);
  const out = writeSetup(SVM, { 'FRONTLEFT.PressureSetting': -1 });
  assert.match(out, /\[FRONTLEFT\]\r\nCamberSetting=32\/\/-1.80 deg\r\nPressureSetting=4\/\/Telemu/);
  assert.match(out, /\[FRONTRIGHT\]\r\nCamberSetting=32\/\/-1.80 deg\r\nPressureSetting=5\/\/141 kPa/);
  assert.match(out, /Notes="Telemu"/);
});

test('Setup lernt: messen, ändern, vergleichen, behalten oder zurück', () => {
  const params = readParams(SVM), p = project();
  for (let i = 0; i < 3; i++) assert.equal(learn(p, lapOf(140, 92), params), false);
  assert.equal(learn(p, lapOf(140, 92), params), true);
  assert.equal(p.status, 'ready');
  assert.equal(p.change?.id, 'pressF-');
  assert.equal(learn(p, lapOf(139, 92), params), false, 'vor dem Laden zählt nichts');
  p.status = 'testing';
  for (let i = 0; i < 4; i++) learn(p, lapOf(139.5, 88), params);
  assert.equal(p.history[0].kept, true);
  assert.equal(p.offsets['FRONTLEFT.PressureSetting'], -1);
  const tried = p.change!.id;
  p.status = 'testing';
  for (let i = 0; i < 4; i++) learn(p, lapOf(141, 88), params);
  assert.equal(p.history[1].kept, false);
  assert.ok(p.blocked.includes(tried));
  assert.notEqual(p.change?.id, tried);
});

test('Setup: Fahrgefühl geht vor, Regenrunden zählen nicht fürs trockene Setup', () => {
  const sum = summary([lapOf(140)]);
  assert.equal(propose(sum, readParams(SVM), {}, [], 'push')?.id, 'frontBar-');
  assert.equal(propose(sum, readParams(SVM), {}, [], 'loose')?.id, 'rearBar-');
  const p = project();
  learn(p, lapOf(150, 90, { wet: 0.5 }), readParams(SVM));
  assert.equal(p.baseLaps.length, 0);
});

test('Rundenwerte: Temperaturen und ABS-Anteil', () => {
  const c = new LapStatsCollector();
  for (let i = 0; i < 100; i++) c.add({ source: 'live', session: { wetness: 0, trackC: 20 } as any, cars: [], player: { inPits: false, heading: i * 0.02, elapsed: i * 0.1, speedKmh: 150, steering: 0.2, brake: 0.5, throttle: 0, absActive: i < 25, fuel: 40, wheels: [0, 1, 2, 3].map(() => ({ tempsC: [80, 85, 90] })) } as any });
  const s = c.take({ time: 100, valid: true, pit: false })!;
  assert.deepEqual(s.temps[0], [80, 85, 90]);
  assert.equal(s.abs, 0.25);
  assert.equal(s.counter, 0);
  assert.equal(c.take({ time: 100, valid: true, pit: false }), null);
});

test('MFD: Seitenauswahl bereinigen und im Kreis blättern', () => {
  assert.deepEqual(fitPages(['car', 'car', 'gibtsnicht']), ['car']);
  assert.deepEqual(fitPages(null), MFD_DEFAULT);
  assert.equal(pageAt(-1, 3), 2);
  assert.equal(pageAt(7, 3), 1);
});

test('Dash: Klassenwahl und neue Schalter bleiben erhalten', () => {
  assert.equal(classOf('Hyper'), 'hyper');
  assert.equal(classOf('LMP2_ELMS'), 'lmp2');
  assert.equal(classOf('GT3'), 'gt3');
  assert.equal(classOf('DEMO'), null);
  const d = fitDesign({ ...DASH_PRESETS.classic, classDash: true, popupFields: ['abs', 'unsinn'], flagBanner: false, ratio: '16:9' });
  assert.deepEqual(d.popupFields, ['abs']);
  assert.equal(d.flagBanner, false);
  assert.equal(d.ratio, '16:9');
  assert.equal(autoDesign(d, 'GT3').pages[0].name, 'GT3');
  assert.equal(autoDesign(d, 'DEMO'), d);
});

test('Renningenieur: meldet neue Runde, Schaden und gehaltene Positionswechsel', () => {
  const player = (o: object) => ({ lap: 1, lastLap: null, bestLap: null, classPlace: 3, damage: 0, penalties: 0, ...o });
  const frame = (p: object, et: number) => ({ source: 'live', session: { track: 'Spa', type: 'race', currentET: et }, player: player(p), cars: [] }) as any;
  const on = ['lap', 'best', 'position', 'damage'];
  let r = radio(null, frame({}, 0), on);
  assert.deepEqual(r.calls, []);
  r = radio(r.state, frame({ classPlace: 2 }, 1), on);
  assert.deepEqual(r.calls, []);
  r = radio(r.state, frame({ classPlace: 2 }, 6), on);
  assert.deepEqual(r.calls, [{ key: 'r_gained', values: [2] }]);
  r = radio(r.state, frame({ classPlace: 2, lap: 2, lastLap: 138.24, bestLap: 138.24, damage: 1 }, 140), on);
  assert.deepEqual(r.calls.map((c) => c.key), ['r_damage', 'r_best']);
  assert.equal(r.calls[1].values[0], '2:18.2');
  assert.deepEqual(radio(r.state, frame({ lap: 3, lastLap: 140, bestLap: 138.24, classPlace: 2 }, 280), []).calls, []);
});

test('SimHub-Export: gültiges ZIP, nur bekannte Werte, fehlende Felder gemeldet', () => {
  const out = simhubPackage(DASH_PRESETS.classic, 'Telemu Dash', (f) => f);
  assert.equal(out.pages, DASH_PRESETS.classic.pages.length);
  assert.ok(out.skipped.includes('ve'));
  const zip = out.data;
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  const nameLen = zip.readUInt16LE(26), size = zip.readUInt32LE(18);
  assert.equal(zip.subarray(30, 30 + nameLen).toString(), 'Telemu Dash\\Telemu Dash.djson');
  const body = zip.subarray(30 + nameLen, 30 + nameLen + size);
  assert.equal(crc32(body), zip.readUInt32LE(14));
  const dash = JSON.parse(body.toString());
  assert.equal(dash.Screens.length, out.pages);
  assert.ok(dash.Screens[0].Items.length > 20);
  assert.ok(dash.Screens[0].Items.every((i: any) => Object.keys(i)[0] === '$type' && i.Left >= 0 && i.Left + i.Width <= dash.BaseWidth && i.Top + i.Height <= dash.BaseHeight));
  assert.match(JSON.stringify(dash), /DataCorePlugin\.GameData\.SpeedKmh/);
});

test('Mehrere Dashboards: anlegen, löschen, kaputte Daten', () => {
  const known = (id: string) => id !== 'weg';
  assert.equal(fitBoards({ list: [] }, known), null);
  const b = fitBoards({ active: 'x', list: [{ id: 'race', name: 'Rennen', tiles: [{ id: 'fuel', x: 0, y: 0, w: 4, h: 5 }, { id: 'weg', x: 0, y: 0, w: 4, h: 5 }] }] }, known)!;
  assert.equal(b.active, 'race');
  assert.equal(b.list[0].tiles.length, 1);
  const two = addBoard(b, 'Meins', []);
  assert.equal(two.active, 'own1');
  assert.equal(addBoard(two, 'Noch eins', []).active, 'own2');
  assert.equal(removeBoard(two, 'own1').active, 'race');
  assert.equal(removeBoard(b, 'race'), b);
});

test('Ideal-Runde: beste Abschnitte zusammensetzen, unpassende Übergänge verwerfen', () => {
  // 2 km, Bremszone bei 1000 m; Zeit je Abschnitt = Länge / Tempo
  const lap = (v1: number, v2: number, seamV = 200) => Array.from({ length: 401 }, (_, i) => {
    const d = i * 5, v = Math.abs(d - 850) < 10 ? seamV : 200;
    const t = d <= 850 ? d / v1 : 850 / v1 + (d - 850) / v2;
    return { d, t, v, th: d >= 1000 && d < 1100 ? 0 : 1, br: d >= 1000 && d < 1100 ? 1 : 0, st: 0, g: 4, rpm: 7000, x: 0, z: 0 };
  });
  const out = idealLap([lap(50, 50), lap(55, 45)])!;
  assert.equal(out.sections, 2);
  assert.ok(Math.abs(out.time - (850 / 55 + 1150 / 50)) < 0.01);
  assert.ok(out.samples.every((s, i) => !i || s.t > out.samples[i - 1].t));
  assert.equal(idealLap([lap(50, 50), lap(55, 45, 150)])!.gain, 0);
  assert.equal(idealLap([lap(50, 50)]), null);
});

test('Lenkrad-Foto: Bild und Knöpfe überstehen das Speichern', () => {
  const d = photoWheel('abc123def456');
  d.pages[0].items.push(fitItem({ id: 2, field: 'hot', x: 3, y: 3, w: 0.6, h: 0.67, color: '', spin: true, bind: 'Rad|4' }));
  const back = fitDesign(JSON.parse(JSON.stringify(d)));
  assert.equal(back.ratio, '5:3');
  assert.equal(back.pages[0].items[0].image, 'abc123def456');
  assert.equal(back.pages[0].items[1].bind, 'Rad|4');
});

test('Ideal-Runde: Abschnitt aus ungültiger Runde nur auf sauberer Linie', () => {
  const lap = (v1: number, side = 0) => Array.from({ length: 401 }, (_, i) => {
    const d = i * 5, t = d <= 850 ? d / v1 : 850 / v1 + (d - 850) / 50, brake = d >= 1000 && d < 1100;
    return { d, t, v: 200, th: brake ? 0 : 1, br: brake ? 1 : 0, st: 0, g: 4, rpm: 7000, x: d, z: d > 100 && d < 600 ? side : 0 };
  });
  assert.ok(idealLap([lap(50)], undefined, [lap(55)])!.gain > 1);
  assert.equal(idealLap([lap(50)], undefined, [lap(55, 20)])!.gain, 0);
});

test('Telemu-Setup: Dateiname trägt Datum und Uhrzeit, ein alter Stempel wird ersetzt', () => {
  const at = new Date(2026, 11, 27, 15, 4);
  assert.equal(stamped('Telemu_SPA_BMW_Sonnig.svm', at), 'Telemu_SPA_BMW_Sonnig_2026-12-27_15-04.svm');
  assert.equal(stamped('Telemu_SPA_BMW_Sonnig_2026-01-02_03-04.svm', at), 'Telemu_SPA_BMW_Sonnig_2026-12-27_15-04.svm');
});

test('Setup-Ansicht: Anpassung mit Klartext aus anderem Setup, sonst nur Stufen', () => {
  const base = '[FRONTLEFT]\nPressureSetting=5//135 kPa\nCamberSetting=3//-3.0 deg\n[FRONTRIGHT]\nPressureSetting=6//138 kPa\n';
  const rows = setupView(base, { 'FRONTLEFT.PressureSetting': 1, 'FRONTLEFT.CamberSetting': -1 });
  assert.deepEqual(rows[0], { section: 'FRONTLEFT', key: 'PressureSetting', base: '135 kPa', steps: 1, now: '138 kPa' });
  assert.deepEqual([rows[1].steps, rows[1].now], [-1, null]);
  assert.equal(rows[2].steps, 0);
});

test('Feld: Rundenschnitt ohne Ausreißer, Gegangene bleiben außerhalb des Rennens stehen', () => {
  const car = (driver: string, laps: number, lastLap: number, inPits = false) => ({ driver, className: 'GT3', laps, lastLap, bestLap: lastLap, inPits } as never);
  const frame = (et: number, cars: never[]) => ({ source: 'live' as const, player: null, cars, session: { track: 'Spa', type: 'practice' as const, currentET: et } as never });
  const m = new FieldMemory();
  m.update(frame(1, [car('A', 0, 0), car('B', 0, 0)]));
  m.update(frame(2, [car('A', 1, 100), car('B', 1, 101)]));
  m.update(frame(3, [car('A', 2, 102), car('B', 1, 101)]));
  const out = m.update(frame(4, [car('A', 3, 200)]));
  assert.equal(out.averages.find((a) => a.driver === 'A')!.avg, 101);
  assert.deepEqual(out.gone.map((c) => c.driver), ['B']);
});

test('Rennleitung: Tempo erst nach Nachlauf und einmal je Gelbphase, stehendes Auto erkannt', () => {
  const data = { flag: 'fcy' as const, at: 10_000, speed: 80, notes: [] };
  const w = new SpeedWatch();
  assert.equal(w.check(data, 11_000, 150, false), null);
  assert.equal(w.check(data, 13_000, 120, false), null);
  assert.equal(w.check(data, 15_100, 100, false), 120);
  assert.equal(w.check(data, 18_000, 130, false), null);
  const s = new StoppedWatch();
  const f = (et: number, d: number) => ({ source: 'live' as const, player: null, session: { type: 'race', currentET: et } as never, cars: [{ driver: 'A', lapDist: d, inPits: false } as never] });
  assert.equal(s.check(f(130, 500)), null);
  assert.equal(s.check(f(135, 502)), null);
  assert.equal(s.check(f(139, 503)), 'A');
  assert.equal(s.check(f(150, 503)), null);
});

test('iRacing-Lackierung: 24 Bit mit RLE, Farben bleiben gleich', () => {
  const width = 300, height = 3, data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([i % 300 < 200 ? 10 : i % 251, 20, 30 + (i % 2) * (i % 300 > 250 ? 1 : 0), 255], i * 4);
  const out = encodeTga24({ width, height, data });
  assert.equal(out[2], 10); assert.equal(out[16], 24);
  assert.deepEqual(decodeTga(out).data, data);
});

test('Kurvenansagen: eigener Bremspunkt, Folgekurve im selben Satz, Lupfen wird erkannt', () => {
  const lap = (brakeAt: number) => Array.from({ length: 400 }, (_, i) => { const d = i * 5;
    const br = d >= brakeAt && d < brakeAt + 60 ? 0.8 : 0;
    const lift = d >= 1200 && d < 1260;
    return { d, t: d / 50, v: br || lift ? 150 : 250, th: br || lift ? 0.3 : 1, br, st: (d >= 560 && d < 640) || (d >= 1220 && d < 1300) ? -0.2 : 0, g: 3, rpm: 0, x: 0, z: 0 };
  });
  const notes = paceNotes(lap(500), lap(500), []);
  assert.deepEqual(notes.map((n) => [n.d, !!n.lift]), [[500, false], [1200, true]]);
  assert.equal(ownBrakePoints(notes, [lap(470), lap(470), lap(480)])[0].d, 470);
  assert.equal(ownBrakePoints(notes, [lap(530), lap(530), lap(530)])[0].d, 500);
  const two = [{ n: 1, d: 500, dir: 'left' as const, gear: 2 }, { n: 2, d: 640, dir: 'left' as const, gear: 2 }];
  assert.equal(ownBrakePoints(two, [lap(500), lap(500), lap(500)])[1].d, 640);
  const chained = chain([{ n: 1, d: 100, dir: 'left', gear: 2 }, { n: 2, d: 200, dir: 'right', gear: 3 }]);
  assert.deepEqual([chained[0].then, chained[1].chained], [{ dir: 'right', gear: 3 }, true]);
});

test('Kurvenansagen: Schikane nennt alle Richtungen, nur einmal', () => {
  const lap = Array.from({ length: 400 }, (_, i) => { const d = i * 5;
    const br = d >= 500 && d < 560 ? 0.8 : 0;
    const st = d >= 600 && d < 660 ? -0.3 : d >= 675 && d < 750 ? 0.2 : d >= 765 && d < 870 ? -0.2 : 0;
    return { d, t: d / 50, v: d >= 500 && d < 870 ? 100 : 250, th: d >= 500 && d < 870 ? 0.3 : 1, br, st, g: 2, rpm: 0, x: 0, z: 0 };
  });
  const notes = paceNotes(lap, lap, []);
  assert.deepEqual(notes.map((n) => [n.d, n.dir, n.more]), [[500, 'left', ['right', 'left']]]);
  assert.match(noteText('de', notes[0]), /^links rechts links, Gang 2/);
});
