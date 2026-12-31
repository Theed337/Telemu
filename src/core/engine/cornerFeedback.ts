/** Rückmeldung nach jeder Kurve: eigene Werte der laufenden Runde gegen die Vergleichsrunde. */
import type { Frame, Sample } from '../types';
import { corners, type Corner } from './analysis';

export interface CornerFeedback {
  n: number; at: number;
  entry: number; entryDiff: number; apex: number; apexDiff: number;
  /** Meter; positiv = später als in der Vergleichsrunde */
  brakeDiff: number | null; throttleDiff: number | null;
}

export class CornerCoach {
  private ref: Sample[] | null = null; private zones: Corner[] = [];
  private cur: Sample[] = []; private lap = -1; private next = 0;
  private last: { fb: CornerFeedback; at: number } | null = null;

  update(f: Frame, ref: Sample[], now: number): CornerFeedback | null {
    const p = f.player;
    if (!p || ref.length < 50) { this.last = null; this.cur = []; this.lap = -1; return null; }
    if (ref !== this.ref) { this.ref = ref; this.zones = corners(ref, ref); this.lap = -1; this.last = null; }
    if (p.lap !== this.lap || p.inPits) { this.lap = p.lap; this.cur = []; this.next = 0; }
    if (p.inPits) return null;
    const d = p.lapDist, prev = this.cur.at(-1);
    if (!prev) {
      // mitten in der Runde eingestiegen: erst ab der nächsten vollständigen Kurve
      while (this.next < this.zones.length && this.zones[this.next].from < d - 30) this.next++;
    }
    if (!prev || d > prev.d) this.cur.push({ d, t: p.elapsed - p.lapStartET, v: p.speedKmh, th: p.throttle, br: p.brake, st: p.steering, g: p.gear, rpm: p.rpm, x: p.x, z: p.z });
    const z = this.zones[this.next];
    if (z && d >= Math.min(z.to, z.at + 300)) {
      const fb = this.judge(this.next);
      if (fb) this.last = { fb, at: now };
      this.next++;
    }
    return this.last && now - this.last.at < 6000 ? this.last.fb : null;
  }

  private judge(i: number): CornerFeedback | null {
    const ref = this.ref!, z = this.zones[i], end = Math.min(z.to, z.at + 300);
    const own = this.cur.filter((x) => x.d >= z.from && x.d <= end), base = ref.filter((x) => x.d >= z.from && x.d <= end);
    if (own.length < 5 || !base.length) return null;
    const c = corners(ref, this.cur)[i];
    const min = (s: Sample[]) => Math.min(...s.map((x) => x.v));
    // Einfahrt = Höchsttempo vor dem Scheitel
    const entry = (s: Sample[]) => { const low = s.findIndex((x) => x.v === min(s)); return Math.max(...s.slice(0, low + 1).map((x) => x.v)); };
    return { n: c.n, at: Math.round(z.at), entry: Math.round(entry(own)), entryDiff: Math.round(entry(own) - entry(base)), apex: Math.round(min(own)), apexDiff: Math.round(min(own) - min(base)),
      brakeDiff: c.brakeDiff === null ? null : Math.round(c.brakeDiff), throttleDiff: c.throttleDiff === null ? null : Math.round(c.throttleDiff) };
  }
}

/** Der eine wichtigste Satz zur Kurve. */
export function cornerVerdict(f: CornerFeedback): { key: string; value: number; good: boolean } {
  if (f.throttleDiff !== null && f.throttleDiff > 15) return { key: 'cf_throttleLate', value: f.throttleDiff, good: false };
  if (f.brakeDiff !== null && f.brakeDiff < -12) return { key: 'cf_brakeEarly', value: -f.brakeDiff, good: false };
  if (f.brakeDiff !== null && f.brakeDiff > 12 && f.apexDiff < -3) return { key: 'cf_brakeLate', value: f.brakeDiff, good: false };
  if (f.apexDiff < -4) return { key: 'cf_slowApex', value: -f.apexDiff, good: false };
  return { key: 'cf_good', value: 0, good: true };
}
