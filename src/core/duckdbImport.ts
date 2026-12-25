/** Liest die offiziellen LMU-Aufzeichnungen (nur lesend).
 *  Zeitausrichtung nach lmu-telemetry-analyzer (MIT, Philipp Brunner). */
import { DuckDBInstance } from '@duckdb/node-api';
import type { LapRecord, Sample } from './types';

export interface Recording { trackLength: number; track: string; vehicle: string; className: string; type: string; laps: LapRecord[] }

const q = (n: string) => `"${n.replace(/"/g, '""')}"`;

export async function importRecording(file: string): Promise<Recording> {
  const inst = await DuckDBInstance.create(file, { access_mode: 'READ_ONLY', enable_external_access: 'false', autoload_known_extensions: 'false', autoinstall_known_extensions: 'false' });
  const con = await inst.connect();
  try {
    const rows = async (sql: string) => (await con.runAndReadAll(sql)).getRowObjectsJson() as Record<string, any>[];
    const tables = new Set((await rows('SELECT table_name AS n FROM information_schema.tables')).map((r) => r.n));
    const meta: Record<string, string> = {};
    if (tables.has('metadata')) for (const r of await rows('SELECT key, value FROM metadata')) meta[r.key] = r.value;
    const freq: Record<string, number> = {};
    if (tables.has('channelsList')) for (const r of await rows('SELECT channelName, frequency FROM channelsList')) freq[r.channelName] = Number(r.frequency);
    const channel = async (name: string) =>
      tables.has(name) && freq[name] ? { f: freq[name], v: (await rows(`SELECT value AS v FROM ${q(name)} ORDER BY rowid`)).map((r) => Number(r.v)) } : null;
    const events = async (name: string) =>
      tables.has(name) ? (await rows(`SELECT ts, value AS v FROM ${q(name)} ORDER BY ts`)).map((r) => ({ ts: Number(r.ts), v: Number(r.v) })) : [];

    const dist = await channel('Lap Dist');
    if (!dist || dist.v.length < 2) throw new Error('err_lapDist');
    const [speed, thr, brk, steer, rpm, lat, lon, fuel, ve] = await Promise.all(
      ['Ground Speed', 'Throttle Pos', 'Brake Pos', 'Steering Pos', 'Engine RPM', 'GPS Latitude', 'GPS Longitude', 'Fuel Level', 'Virtual Energy'].map(channel));
    const gear = await events('Gear'), lapEv = await events('Lap'), timeEv = await events('Lap Time');

    const len = dist.v.reduce((a, b) => (b > a ? b : a), 0);
    const resets: number[] = [];
    for (let i = 1; i < dist.v.length; i++) if (dist.v[i - 1] - dist.v[i] > 0.5 * len && dist.v[i - 1] > 0.6 * len) resets.push(i);
    let start = lapEv[0]?.ts ?? 0;
    if (resets.length && lapEv.length > 1) {
      const diffs = resets.slice(0, lapEv.length - 1).map((r, k) => lapEv[k + 1].ts - r / dist.f).sort((a, b) => a - b);
      start = diffs[diffs.length >> 1];
    }
    const value = (c: { f: number; v: number[] } | null, t: number) => (c && c.v.length ? c.v[Math.min(c.v.length - 1, Math.max(0, Math.round(t * c.f)))] : 0);
    const lat0 = ((lat?.v[0] ?? 0) * Math.PI) / 180;
    const bounds = [0, ...resets, dist.v.length - 1];
    const laps: LapRecord[] = [];
    let gi = 0, g = gear[0]?.v ?? 0;
    for (let b = 0; b < bounds.length - 1; b++) {
      const t0 = bounds[b] / dist.f, t1 = bounds[b + 1] / dist.f;
      const samples: Sample[] = [];
      let max = 0;
      for (let i = bounds[b]; i < bounds[b + 1]; i++) {
        const d = dist.v[i], t = i / dist.f;
        max = Math.max(max, d);
        if (samples.length && d - samples[samples.length - 1].d < 5) continue;
        while (gi < gear.length && gear[gi].ts <= start + t) g = gear[gi++].v;
        samples.push({
          d, t: t - t0, v: value(speed, t), th: value(thr, t) / 100, br: value(brk, t) / 100, st: value(steer, t) / 100, g, rpm: value(rpm, t),
          x: (value(lon, t) - (lon?.v[0] ?? 0)) * 111320 * Math.cos(lat0), z: (value(lat, t) - (lat?.v[0] ?? 0)) * 110540,
        });
      }
      const complete = max >= 0.9 * len && t1 - t0 > 20 && b > 0 && b < bounds.length - 2;
      if (!complete) continue;
      const official = timeEv.find((e) => Math.abs(e.ts - (start + t1)) < 2 && e.v > 10);
      const used = (c: typeof fuel) => { const u = value(c, t0) - value(c, t1); return c && u > 0 ? u : null; };
      const veUsed = used(ve);
      laps.push({
        lap: b + 1, time: official?.v ?? t1 - t0, s1: null, s2: null, s3: null, valid: !!official, pit: false, stint: 1,
        fuelUsed: used(fuel), veUsed: veUsed !== null && veUsed > 1 ? veUsed / 100 : veUsed, treadLeft: null, samples,
      });
    }
    // Einheiten der Pedale und Geschwindigkeit je nach Aufzeichnung angleichen
    const all = laps.flatMap((l) => l.samples);
    const peak = (k: 'th' | 'br') => all.reduce((m, s) => Math.max(m, s[k]), 0);
    for (const k of ['th', 'br'] as const) if (peak(k) > 0 && peak(k) <= 0.011) for (const s of all) { s[k] *= 100; }
    if (all.length && all.reduce((m, s) => Math.max(m, s.v), 0) < 120) for (const s of all) s.v *= 3.6;
    return { trackLength: len, track: meta.TrackName ?? '?', vehicle: meta.CarName ?? '?', className: meta.CarClass ?? '', type: meta.SessionType ?? '', laps };
  } finally {
    con.closeSync();
    inst.closeSync();
  }
}
