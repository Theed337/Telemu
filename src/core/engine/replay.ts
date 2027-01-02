/** Runden-Film: Werte einer gespeicherten Runde zu jedem Zeitpunkt. */
import type { Sample } from '../types';

/** Wert an der Stelle `at` der Spalte `key`, zwischen zwei Messpunkten gemittelt. `key` muss aufsteigen. */
export function sampleAt(s: Sample[], at: number, key: 't' | 'd' = 't'): Sample {
  if (at <= s[0][key]) return s[0];
  const last = s[s.length - 1];
  if (at >= last[key]) return last;
  let lo = 0, hi = s.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; s[mid][key] <= at ? (lo = mid) : (hi = mid); }
  const a = s[lo], b = s[hi], k = (at - a[key]) / (b[key] - a[key] || 1);
  const mix = (f: keyof Sample) => a[f] + (b[f] - a[f]) * k;
  return { d: mix('d'), t: mix('t'), v: mix('v'), th: mix('th'), br: mix('br'), st: mix('st'), g: a.g, rpm: mix('rpm'), x: mix('x'), z: mix('z') };
}

/** Fahrtrichtung auf der Karte in Grad (0 = nach rechts, Karte zeichnet −z). */
export function heading(s: Sample[], t: number): number {
  const a = sampleAt(s, t - 0.3), b = sampleAt(s, t + 0.3);
  return (Math.atan2(a.z - b.z, b.x - a.x) * 180) / Math.PI;
}
