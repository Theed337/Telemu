/** Regelbasierter Rundenvergleich nach Streckenposition. */
import type { Sample } from '../types';

export function at(s: Sample[], d: number, key: keyof Sample): number {
  if (!s.length) return 0;
  let lo = 0, hi = s.length - 1;
  if (d <= s[0].d) return s[0][key];
  if (d >= s[hi].d) return s[hi][key];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m].d <= d) lo = m; else hi = m; }
  const f = (d - s[lo].d) / (s[hi].d - s[lo].d || 1);
  return s[lo][key] + (s[hi][key] - s[lo][key]) * f;
}

export function deltaTrace(ref: Sample[], cmp: Sample[], step = 10): { d: number; dt: number }[] {
  if (ref.length < 2 || cmp.length < 2) return [];
  const from = Math.max(ref[0].d, cmp[0].d), to = Math.min(ref[ref.length - 1].d, cmp[cmp.length - 1].d);
  const out: { d: number; dt: number }[] = [];
  for (let d = from; d <= to; d += step) out.push({ d, dt: at(cmp, d, 't') - at(ref, d, 't') });
  return out;
}

export interface Corner {
  /** Meter, an denen gebremst wird */
  at: number;
  n: number; from: number; to: number; loss: number; brakeDiff: number | null; minSpeedDiff: number; throttleDiff: number | null;
  findings: ('brakeEarly' | 'brakeLate' | 'slowApex' | 'throttleLate')[];
}

function brakeZones(s: Sample[]): number[] {
  const zones: number[] = [];
  // eine neue Zone erst, wenn dazwischen wieder Gas gegeben wurde: kurz nachlassen und neu treten ist dieselbe Kurve
  let gas = true;
  for (let i = 1; i < s.length; i++) {
    if (s[i].th > 0.5) gas = true;
    if (s[i].br > 0.2 && s[i - 1].br <= 0.2 && gas && (!zones.length || s[i].d - zones[zones.length - 1] > 120)) { zones.push(s[i].d); gas = false; }
  }
  return zones;
}

/** Bremszonen der Referenzrunde; positive Werte = verglichene Runde später bzw. schneller. */
export function corners(ref: Sample[], cmp: Sample[]): Corner[] {
  const zones = brakeZones(ref);
  if (!zones.length || cmp.length < 2) return [];
  return zones.map((z, i) => {
    const from = Math.max(ref[0].d, z - 100);
    const to = i + 1 < zones.length ? zones[i + 1] - 100 : ref[ref.length - 1].d;
    const window = (s: Sample[]) => s.filter((x) => x.d >= from && x.d <= Math.min(to, z + 300));
    const cw = window(cmp), rw = window(ref);
    const brake = (w: Sample[]) => w.find((x) => x.br > 0.2)?.d ?? null;
    const throttle = (w: Sample[]) => {
      if (!w.length) return null;
      const apex = w.reduce((a, b) => (b.v < a.v ? b : a));
      return w.find((x) => x.d >= apex.d && x.th > 0.8)?.d ?? null;
    };
    const rb = brake(rw), cb = brake(cw), rt = throttle(rw), ct = throttle(cw);
    const min = (w: Sample[]) => (w.length ? Math.min(...w.map((x) => x.v)) : 0);
    const loss = at(cmp, to, 't') - at(cmp, from, 't') - (at(ref, to, 't') - at(ref, from, 't'));
    const brakeDiff = rb !== null && cb !== null ? cb - rb : null;
    const minSpeedDiff = min(cw) - min(rw);
    const throttleDiff = rt !== null && ct !== null ? ct - rt : null;
    const findings: Corner['findings'] = [];
    if (loss > 0.05) {
      if (brakeDiff !== null && brakeDiff < -12) findings.push('brakeEarly');
      if (brakeDiff !== null && brakeDiff > 12 && minSpeedDiff < -3) findings.push('brakeLate');
      if (minSpeedDiff < -4) findings.push('slowApex');
      if (throttleDiff !== null && throttleDiff > 15) findings.push('throttleLate');
    }
    return { n: i + 1, at: z, from, to, loss, brakeDiff, minSpeedDiff, throttleDiff, findings };
  });
}
