/** Erzeugt src/ui/sample.json: feste Beispielwerte fürs Dashboard ohne Spiel. Aufruf: npx tsx tools/sample.ts */
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../src/core/core';
import { Storage } from '../src/core/storage';
import { DemoSource } from '../src/core/sources/demo';

const storage = new Storage(join(mkdtempSync(join(tmpdir(), 'telemu-')), 's.sqlite'));
const core = new Core(storage), src = new DemoSource(1 / 10);
let snap = core.tick(src);
// sieben Runden fahren, dann an einer Stelle mit Gas anhalten
for (let i = 0; i < 6000 || (snap.frame.player!.throttle < 0.9 || snap.frame.player!.speedKmh < 200); i++) snap = core.tick(src);
const s = snap.frame.session!, p = snap.frame.player!;
s.track = 'Beispiel-Strecke'; p.vehicle = p.model = 'Beispiel-Fahrzeug';
for (const c of snap.frame.cars) { c.driver = c.driver.replace('Demo', 'Fahrer').replace(' (Fahrer)', ''); c.vehicle = 'Beispiel-Fahrzeug'; }
snap.lmu = { weather: [0, 0.25, 0.5, 0.75, 1].map((at, i) => ({ at, tempC: 21 + i % 3, rain: i / 20 })), pitSeconds: 38.5 } as typeof snap.lmu;
// Streckenlinie für die Karte: dieselbe Form, auf der die Demo-Autos fahren
const line = Array.from({ length: 120 }, (_, i) => { const a = (i / 120) * Math.PI * 2; return [Math.cos(a) * 700 + Math.cos(a * 3) * 110, Math.sin(a) * 420 + Math.sin(a * 2) * 90] as [number, number]; });
snap.trackLine = { track: s.track, racing: line, pit: [] };
snap.pit = { limit: 60, learned: true, speed: 142, meters: 180, inLane: false, state: 'approach' };
p.flag = null; p.impactAgo = 131; snap.wearPerLap = [0.006, 0.006, 0.005, 0.005];
snap.cornerFb = { n: 5, at: 1200, entry: 247, entryDiff: 1, apex: 56, apexDiff: -6, brakeDiff: 0, throttleDiff: 46 };
writeFileSync('src/ui/sample.json', JSON.stringify(snap, (_k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v)));
console.log(snap.laps.length, 'Runden');
