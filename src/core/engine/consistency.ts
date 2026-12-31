/** Wie gleichmäßig wird je Kurve gebremst? Grundlage sind die letzten sauberen Runden. */
import type { Sample } from '../types';
import { corners } from './analysis';

export interface Steady { n: number; d: number; laps: number; spread: number; loss: number }

export function consistency(ref: Sample[], laps: Sample[][]): Steady[] {
  const all = laps.map((l) => corners(ref, l));
  return corners(ref, ref).map((c, i) => {
    // Ausreißer (Dreher, verpasste Bremszone) zählen nicht
    const hits = all.map((l) => l[i]).filter((x) => x && x.brakeDiff !== null && Math.abs(x.brakeDiff) < 150);
    const diffs = hits.map((x) => x.brakeDiff!), mean = diffs.reduce((a, b) => a + b, 0) / (diffs.length || 1);
    const spread = Math.sqrt(diffs.reduce((a, b) => a + (b - mean) ** 2, 0) / (diffs.length || 1));
    return { n: c.n, d: Math.round(c.at), laps: diffs.length, spread: Math.round(spread), loss: Math.max(0, hits.reduce((a, x) => a + x.loss, 0) / (hits.length || 1)) };
  }).filter((x) => x.laps >= 3).sort((a, b) => b.spread - a.spread);
}
