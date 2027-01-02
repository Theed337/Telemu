/** Bester Schaltpunkt je Auto und Gang, gelernt aus Vollgas-Fahrt: dort schalten, wo der nächste Gang mehr Leistung bringt. */
export interface ShiftTarget { rpm: number; learned: boolean }
export interface ShiftSample { car: string; gear: number; rpm: number; speedKmh: number; throttle: number; brake: number; steering: number; elapsed: number; inPits: boolean }
type Bin = [accel: number, speed: number, n: number]; // Summen
interface Gear { ratio: [sum: number, n: number]; bins: Record<string, Bin> } // ratio = km/h je 1000 U/min
export type ShiftData = Record<string, Record<string, Gear>>;

const BIN = 100, MIN = 5;
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

/** Leistung je Drehzahl (bis auf einen Faktor). Der Luftwiderstand folgt daraus, dass alle Gänge denselben Motor zeigen. */
function power(gears: Record<string, Gear>): Map<number, number> {
  const seen = new Map<number, { a: number; v: number; n: number }[]>();
  for (const g of Object.values(gears)) for (const [rpm, [a, v, n]] of Object.entries(g.bins)) {
    if (n < MIN) continue;
    const list = seen.get(+rpm) ?? [];
    list.push({ a: a / n, v: v / n, n });
    seen.set(+rpm, list);
  }
  const drag: number[] = [];
  for (const list of seen.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const x = list[i], y = list[j], below = y.v ** 3 - x.v ** 3;
    if (Math.abs(y.v - x.v) > 8) drag.push((x.a * x.v - y.a * y.v) / below);
  }
  const c = drag.length ? Math.min(0.002, Math.max(0, median(drag))) : 0.0007;
  return new Map([...seen].map(([rpm, list]) => [rpm, list.reduce((s, x) => s + (x.a + c * x.v * x.v) * x.v * x.n, 0) / list.reduce((s, x) => s + x.n, 0)]));
}

export class ShiftLearner {
  data: ShiftData = {};
  dirty = false;
  private last: ShiftSample | null = null;
  private cache = new Map<string, number | null>();
  private cachedAt = 0; private seen = 0;

  load(data: ShiftData) { this.data = data && typeof data === 'object' ? data : {}; this.cache.clear(); }

  add(x: ShiftSample) {
    const p = this.last;
    const clean = x.gear > 0 && x.throttle > 0.97 && x.brake < 0.02 && Math.abs(x.steering) < 0.12 && !x.inPits && x.speedKmh > 30 && x.rpm > 1000;
    if (!clean || !p || p.car !== x.car || p.gear !== x.gear || x.elapsed <= p.elapsed || x.elapsed - p.elapsed > 0.5) { this.last = clean ? x : null; return; }
    const dt = x.elapsed - p.elapsed;
    if (dt < 0.1) return;
    this.last = x;
    const accel = (x.speedKmh - p.speedKmh) / 3.6 / dt;
    // durchdrehende Räder, Unfälle und Sprünge nicht lernen
    if (!(accel > -1 && accel < 25)) return;
    const rpm = (x.rpm + p.rpm) / 2, v = (x.speedKmh + p.speedKmh) / 7.2;
    const g = ((this.data[x.car] ??= {})[x.gear] ??= { ratio: [0, 0], bins: {} });
    g.ratio[0] += (v * 3.6 * 1000) / rpm; g.ratio[1]++;
    const b = (g.bins[Math.round(rpm / BIN) * BIN] ??= [0, 0, 0]);
    b[0] += accel; b[1] += v; b[2]++;
    this.dirty = true; this.seen++;
  }

  private solve(car: string, gear: number, maxRpm: number): number | null {
    const gears = this.data[car], now = gears?.[gear], next = gears?.[gear + 1];
    if (!now || !next || now.ratio[1] < 20 || next.ratio[1] < 20) return null;
    const ratio = (now.ratio[0] / now.ratio[1]) / (next.ratio[0] / next.ratio[1]);
    if (!(ratio > 0.5 && ratio < 0.99)) return null;
    const p = power(gears), at = (rpm: number) => { const k = Math.round(rpm / BIN) * BIN; return p.get(k) ?? p.get(k - BIN) ?? p.get(k + BIN) ?? null; };
    const rpms = [...p.keys()].filter((r) => r <= maxRpm + BIN).sort((a, b) => a - b), top = rpms.at(-1) ?? 0;
    // ohne Daten bis nahe an den Begrenzer wäre jede Antwort geraten
    if (top < maxRpm * 0.94) return null;
    const peak = rpms.reduce((best, r) => (p.get(r)! > p.get(best)! ? r : best), rpms[0]);
    for (const r of rpms) {
      if (r <= peak) continue;
      const after = at(r * ratio);
      if (after === null) return null;
      if (after >= p.get(r)!) return r;
    }
    return Math.min(top, maxRpm * 0.99);
  }

  /** null = in diesem Gang nichts zu schalten */
  target(car: string, gear: number, maxRpm: number): ShiftTarget | null {
    if (gear < 1 || !maxRpm) return null;
    const known = Object.keys(this.data[car] ?? {}).map(Number), highest = known.length ? Math.max(...known) : 0;
    if (gear >= 8 || (highest >= 6 && gear >= highest)) return null;
    if (this.seen - this.cachedAt > 50) { this.cache.clear(); this.cachedAt = this.seen; }
    const key = `${car}|${gear}|${maxRpm}`;
    let rpm = this.cache.get(key);
    if (rpm === undefined) { rpm = this.solve(car, gear, maxRpm); this.cache.set(key, rpm); }
    return rpm === null ? { rpm: maxRpm * 0.965, learned: false } : { rpm, learned: true };
  }
}
