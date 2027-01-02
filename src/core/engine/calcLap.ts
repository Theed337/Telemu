/**
 * Rechen-Runde: die schnellste Runde, die sich aus wirklich gefahrenen Stücken deiner gültigen Runden zusammensetzen lässt.
 * Alle 150 m darf die Rechnung die Runde wechseln, aber nur wenn Tempo (±4 km/h) und Linie (±2 m) dort passen.
 * Nichts wird hochgerechnet: ein erster Versuch mit angenommenen Grip-Reserven lag an echten Runden um Sekunden zu schnell.
 */
import type { Sample } from '../types';
import { at } from './analysis';

const PIECE = 150, SEAM_KMH = 4, SEAM_M = 2;
export interface CalcZone { d: number; gain: number; kind: 'brake' | 'corner' | 'exit'; kmh: number; yours: number; sure: boolean }
export interface CalcLap {
  time: number; best: number; gain: number; laps: number; zones: CalcZone[];
  /** Anteil des Gewinns, den mindestens zwei Runden an der Stelle belegen (s) */
  confirmed: number; trust: 'high' | 'medium' | 'low';
  /** Rechenzeit nach den ersten n Runden (in Fahr-Reihenfolge) */
  history: { laps: number; time: number }[];
}
export interface InLap { time: number; samples: Sample[] }

/** schnellste Kette von Stücken; `path[i]` = Runde für Stück i */
function chain(laps: InLap[], cuts: number[], base: number) {
  const n = cuts.length - 1;
  const t = laps.map((l) => cuts.map((d) => at(l.samples, d, 't')));
  const state = laps.map((l) => cuts.map((d) => ({ v: at(l.samples, d, 'v'), x: at(l.samples, d, 'x'), z: at(l.samples, d, 'z') })));
  const fits = (a: number, b: number, c: number) => a === b || (Math.abs(state[a][c].v - state[b][c].v) <= SEAM_KMH && Math.hypot(state[a][c].x - state[b][c].x, state[a][c].z - state[b][c].z) <= SEAM_M);
  let cost = laps.map((_, j) => t[j][1] - t[j][0]);
  const from: number[][] = [];
  for (let i = 1; i < n; i++) {
    const back: number[] = [];
    cost = laps.map((_, j) => {
      let pick = j;
      for (let k = 0; k < laps.length; k++) if (cost[k] < cost[pick] && fits(k, j, i)) pick = k;
      back[j] = pick;
      return cost[pick] + t[j][i + 1] - t[j][i];
    });
    from.push(back);
  }
  // die Runde endet wie die beste Runde: sonst zählte ein überzogenes letztes Stück
  let j = base;
  for (let k = 0; k < laps.length; k++) if (cost[k] < cost[j] && fits(k, base, n)) j = k;
  const total = cost[j];
  const path = [j];
  for (let i = from.length - 1; i >= 0; i--) path.unshift(from[i][path[0]]);
  return { total, path, dur: (lap: number, i: number) => t[lap][i + 1] - t[lap][i] };
}

const slowest = (s: Sample[], from: number, to: number) => Math.min(...s.filter((x) => x.d >= from && x.d <= to).map((x) => x.v), at(s, from, 'v'));
const brakeAt = (s: Sample[], from: number, to: number) => s.find((x) => x.d >= from && x.d <= to && x.br > 0.2)?.d;

/** `laps`: gültige Runden ohne Box, in Fahr-Reihenfolge. Runden über 107 % der Bestzeit (Regen, Verkehr) zählen nicht. */
export function calcLap(input: InLap[]): CalcLap | null {
  const full = input.filter((l) => l.time > 0 && l.samples.length > 50 && !l.samples.some((s, i) => i > 0 && s.d - l.samples[i - 1].d > 100));
  if (full.length < 3) return null;
  const record = full.reduce((a, b) => (b.time < a.time ? b : a));
  const start = record.samples[0].d, end = record.samples[record.samples.length - 1].d;
  const usable = full.filter((l) => l.time <= record.time * 1.07 && l.samples[0].d < start + 60 && l.samples[l.samples.length - 1].d > end - 60).slice(-80);
  if (!usable.includes(record)) usable.unshift(record);
  const count = Math.floor((end - start) / PIECE);
  if (usable.length < 3 || count < 4) return null;
  const cuts = Array.from({ length: count }, (_, i) => start + i * PIECE).concat(end);
  const run = (laps: InLap[]) => {
    const top = laps.reduce((a, b) => (b.time < a.time ? b : a)), base = laps.indexOf(top);
    const c = chain(laps, cuts, base);
    const gain = Math.max(0, at(top.samples, end, 't') - at(top.samples, start, 't') - c.total);
    return { ...c, base, top, gain, time: top.time - gain };
  };
  const all = run(usable);
  const zones: CalcZone[] = [];
  let confirmed = 0;
  all.path.forEach((j, i) => {
    const gain = all.dur(all.base, i) - all.dur(j, i);
    if (gain < 0.03) return;
    // belegt: eine zweite Runde war dort ähnlich schnell
    const sure = usable.some((_, k) => k !== j && all.dur(k, i) - all.dur(j, i) < 0.08);
    if (sure) confirmed += gain;
    const a = cuts[i], b = cuts[i + 1], own = all.top.samples, other = usable[j].samples;
    const mine = slowest(own, a, b), theirs = slowest(other, a, b), ob = brakeAt(own, a, b), tb = brakeAt(other, a, b);
    const kind = ob !== undefined && (tb === undefined || tb > ob + 8) ? 'brake' : theirs > mine + 2 ? 'corner' : 'exit';
    zones.push({ d: Math.round(a), gain, kind, kmh: Math.round(theirs), yours: Math.round(mine), sure });
  });
  const history = [...new Set([3, 5, 10, 20, 40, usable.length])].filter((c) => c <= usable.length).sort((a, b) => a - b).map((c) => ({ laps: c, time: run(usable.slice(0, c)).time }));
  confirmed = Math.min(confirmed, all.gain);
  const share = all.gain > 0 ? confirmed / all.gain : 1;
  return {
    time: all.time, best: all.top.time, gain: all.gain, confirmed, laps: usable.length, history,
    trust: usable.length >= 20 && share >= 0.6 ? 'high' : usable.length >= 8 && share >= 0.4 ? 'medium' : 'low',
    zones: zones.sort((a, b) => b.gain - a.gain).slice(0, 5),
  };
}
