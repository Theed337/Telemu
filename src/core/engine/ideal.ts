/**
 * Ideal-Runde: für jeden Streckenabschnitt die schnellste eigene Durchfahrt aus allen Runden.
 * Geschnitten wird nur auf Vollgas-Stücken, und ein Abschnitt zählt nur, wenn Ein- und
 * Ausfahrtstempo zur Basisrunde passen. Sonst entstünden Zeiten, die so nicht fahrbar sind.
 * Abschnitte aus ungültigen Runden zählen nur, wenn die Linie dort einer gültigen Runde folgt:
 * so fließt keine Abkürzung ein.
 */
import type { Sample } from '../types';
import { at } from './analysis';

export interface Ideal { samples: Sample[]; time: number; gain: number; sections: number; laps: number;
  /** je Abschnitt: aus welcher Runde er stammt (Index in `[...laps, ...extra]`) */
  parts: { from: number; to: number; lap: number }[] }
const SEAM_KMH = 8, LINE_M = 4;

/** Schnittstellen: etwa 150 m vor jeder Bremszone, sofern dort Vollgas gefahren wird. */
function cuts(base: Sample[]): number[] {
  const out: number[] = [];
  let zone = -1e9;
  for (let i = 1; i < base.length; i++) {
    if (!(base[i].br > 0.2 && base[i - 1].br <= 0.2) || base[i].d - zone < 120) continue;
    zone = base[i].d;
    const d = zone - 150;
    if (d > (out.at(-1) ?? base[0].d) + 200 && at(base, d, 'th') > 0.9) out.push(d);
  }
  return out;
}

/** `laps`: gültige Runden, die schnellste zuerst. `extra`: alle übrigen (ungültig, Box, abgebrochen). */
export function idealLap(laps: Sample[][], official?: number, extra: Sample[][] = []): Ideal | null {
  const base = laps[0];
  if (!base || base.length < 50) return null;
  const start = base[0].d, end = base[base.length - 1].d;
  const all = [...laps, ...extra];
  const usable = all.filter((l) => l.length > 50);
  if (usable.length < 2) return null;
  const valid = laps.filter((l) => l.length > 50 && l[0].d < start + 100 && l[l.length - 1].d > end - 100).slice(0, 20);
  const onLine = (l: Sample[], from: number, to: number) => l.every((s) => s.d < from || s.d > to
    || valid.some((v) => Math.hypot(at(v, s.d, 'x') - s.x, at(v, s.d, 'z') - s.z) <= LINE_M));
  const edges = [start, ...cuts(base), end];
  const samples: Sample[] = [];
  const parts: Ideal['parts'] = [];
  let time = at(base, start, 't');
  for (let i = 0; i + 1 < edges.length; i++) {
    const from = edges[i], to = edges[i + 1], last = i + 2 === edges.length;
    const dur = (l: Sample[]) => at(l, to, 't') - at(l, from, 't');
    const fits = (l: Sample[]) => l[0].d <= Math.max(from, start + 100) && l[l.length - 1].d >= Math.min(to, end - 100)
      && (i === 0 || Math.abs(at(l, from, 'v') - at(base, from, 'v')) <= SEAM_KMH)
      && (last || Math.abs(at(l, to, 'v') - at(base, to, 'v')) <= SEAM_KMH)
      && !l.some((s, n) => n > 0 && s.d > from && s.d <= to && s.d - l[n - 1].d > 100); // Lücke: zurückgesetzt
    const faster = usable.filter((l) => l !== base && dur(l) > 0 && dur(l) < dur(base) && fits(l)).sort((a, b) => dur(a) - dur(b));
    const best = faster.find((l) => laps.includes(l) || onLine(l, from, to)) ?? base;
    const t0 = at(best, from, 't');
    for (const s of best) if (s.d >= from && (last ? s.d <= to : s.d < to)) samples.push({ ...s, t: time + s.t - t0 });
    time += dur(best);
    parts.push({ from, to, lap: all.indexOf(best) });
  }
  const gain = at(base, end, 't') - time;
  return { samples, time: official ? official - gain : time, gain, sections: edges.length - 1, laps: usable.length, parts };
}
