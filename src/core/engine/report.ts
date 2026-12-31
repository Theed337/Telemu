/** Fahrbericht zur letzten Session: was lief besser, wo liegt noch Zeit. */
import type { Sample } from '../types';
import { corners } from './analysis';
import { coach, type Tip } from './coach';

export interface Report {
  track: string; className: string; vehicle: string; started: string; laps: number; clean: number;
  best: number | null; before: number | null; scatter: number | null;
  tips: Tip[]; better: { n: number; gain: number }[];
}

/** Streuung der Rundenzeiten; Runden über 107 % der besten (Verkehr, Fehler) zählen nicht. */
export function scatter(times: number[]): number | null {
  const min = Math.min(...times), ok = times.filter((t) => t <= min * 1.07);
  if (ok.length < 3) return null;
  const mean = ok.reduce((a, b) => a + b, 0) / ok.length;
  return Math.sqrt(ok.reduce((a, b) => a + (b - mean) ** 2, 0) / ok.length);
}

/** ref: beste je gefahrene Runde, mine: beste Runde dieser Session, old: beste Runde davor. */
export function compareLaps(ref: Sample[], mine: Sample[], old: Sample[]) {
  return {
    tips: coach(ref, mine).slice(0, 3),
    better: old.length ? corners(old, mine).filter((c) => c.loss < -0.05).sort((a, b) => a.loss - b.loss).slice(0, 3).map((c) => ({ n: c.n, gain: -c.loss })) : [],
  };
}
