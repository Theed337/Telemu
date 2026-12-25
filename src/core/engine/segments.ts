/** Segmentzeiten: die Runde in gleich lange Abschnitte teilen. */
import type { Sample } from '../types';
import { at } from './analysis';

export function segmentTimes(s: Sample[], from: number, to: number, n = 12): number[] {
  if (s.length < 2 || to <= from) return [];
  const step = (to - from) / n;
  return Array.from({ length: n }, (_, i) => at(s, from + (i + 1) * step, 't') - at(s, from + i * step, 't'));
}
