/**
 * Ideal-Runde: für jeden Streckenabschnitt die schnellste eigene Durchfahrt, aneinandergesetzt.
 * Geschnitten wird nur auf Vollgas-Stücken, und ein Abschnitt zählt nur, wenn Ein- und
 * Ausfahrtstempo zur Basisrunde passen. Sonst entstünden Zeiten, die so nicht fahrbar sind.
 */
import type { Sample } from '../types';
import { at } from './analysis';

export interface Ideal { samples: Sample[]; time: number; gain: number; sections: number; laps: number }
const SEAM_KMH = 8;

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

/** `laps`: gültige Runden derselben Strecke und desselben Autos, die schnellste zuerst. */
export function idealLap(laps: Sample[][], official?: number): Ideal | null {
  const base = laps[0];
  if (!base || base.length < 50) return null;
  const start = base[0].d, end = base[base.length - 1].d;
  const full = laps.filter((l) => l.length > 50 && l[0].d < start + 100 && l[l.length - 1].d > end - 100);
  if (full.length < 2) return null;
  const edges = [start, ...cuts(base), end];
  const samples: Sample[] = [];
  let time = at(base, start, 't'), sections = 0;
  for (let i = 0; i + 1 < edges.length; i++) {
    const from = edges[i], to = edges[i + 1], last = i + 2 === edges.length;
    const dur = (l: Sample[]) => at(l, to, 't') - at(l, from, 't');
    const fits = (l: Sample[]) => (i === 0 || Math.abs(at(l, from, 'v') - at(base, from, 'v')) <= SEAM_KMH)
      && (last || Math.abs(at(l, to, 'v') - at(base, to, 'v')) <= SEAM_KMH)
      && !l.some((s, n) => n > 0 && s.d > from && s.d <= to && s.d - l[n - 1].d > 100); // Lücke: zurückgesetzt
    const best = full.filter(fits).reduce((a, b) => (dur(b) < dur(a) ? b : a), base);
    if (best !== base) sections++;
    const t0 = at(best, from, 't');
    for (const s of best) if (s.d >= from && (last ? s.d <= to : s.d < to)) samples.push({ ...s, t: time + s.t - t0 });
    time += dur(best);
  }
  const gain = at(base, end, 't') - time;
  return { samples, time: official ? official - gain : time, gain, sections: edges.length - 1, laps: full.length };
}
