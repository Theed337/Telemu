/** Wo liegt die meiste Zeit? Abschnittsweise Durchschnitt gegen die eigene Bestleistung. */
import type { Sample } from '../types';
import { segmentTimes } from './segments';

export interface Training { laps: number; theoretical: number; average: number; segments: { n: number; fromM: number; best: number; avg: number; loss: number }[] }

export function training(traces: Sample[][], n = 12): Training | null {
  const usable = traces.filter((t) => t.length > 10);
  if (usable.length < 3) return null;
  const from = Math.max(...usable.map((t) => t[0].d)), to = Math.min(...usable.map((t) => t[t.length - 1].d));
  const times = usable.map((t) => segmentTimes(t, from, to, n));
  const segments = Array.from({ length: n }, (_, i) => {
    const column = times.map((t) => t[i]);
    const best = Math.min(...column), avg = column.reduce((a, b) => a + b, 0) / column.length;
    return { n: i + 1, fromM: from + (i * (to - from)) / n, best, avg, loss: avg - best };
  });
  return { laps: usable.length, theoretical: segments.reduce((s, x) => s + x.best, 0), average: segments.reduce((s, x) => s + x.avg, 0), segments };
}
