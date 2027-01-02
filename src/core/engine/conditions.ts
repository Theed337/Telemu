/** Reifentemperaturen und Wetter je Runde sammeln und auswerten. */
import type { Frame, LapCond } from '../types';

/** ab so viel über oder unter der vom Spiel genannten Wunschtemperatur (wie in den Anzeigen) */
export const TYRE_MARGIN = 15;
/** ab dieser Nässe zählt eine Runde als nass */
export const WET = 0.1;

const celsius = (x: number) => (x > 200 ? x - 273.15 : x);
const round = (x: number) => Math.round(x * 10) / 10;

class Mean {
  private sum = 0; private n = 0; max = -Infinity;
  add(x: number) { if (Number.isFinite(x)) { this.sum += x; this.n++; this.max = Math.max(this.max, x); } }
  get avg() { return this.n ? this.sum / this.n : null; }
}

export class CondMeter {
  private tyres = [new Mean(), new Mean(), new Mean(), new Mean()];
  private optimal: (number | null)[] = [null, null, null, null];
  private air = new Mean(); private track = new Mean(); private rain = new Mean(); private wet = new Mean();

  /** je Messpunkt (alle paar Meter), damit Stehen nicht mitzählt */
  add(f: Frame) {
    const p = f.player, s = f.session;
    // iRacing gibt Reifenwerte nur in der Box frei, auf der Strecke stehen sie still
    if (p && f.game !== 'iracing') p.wheels.slice(0, 4).forEach((w, i) => {
      const t = w.coreC ?? w.tempC;
      if (t > 0) this.tyres[i].add(t);
      if (w.optimalC > 0) this.optimal[i] = celsius(w.optimalC);
    });
    if (s) { this.air.add(s.ambientC); this.track.add(s.trackC); this.rain.add(s.rain); this.wet.add(s.wetness); }
  }

  result(): LapCond {
    const num = (x: number | null) => (x === null ? null : round(x));
    const top = (m: Mean) => (m.avg === null ? null : Math.round(m.max * 100) / 100);
    return {
      ...(this.tyres.every((m) => m.avg !== null) ? { tyre: { avg: this.tyres.map((m) => round(m.avg!)), max: this.tyres.map((m) => round(m.max)), optimal: this.optimal.map(num) } } : {}),
      air: num(this.air.avg), track: num(this.track.avg), rain: top(this.rain), wetness: top(this.wet),
    };
  }
}

export const isWet = (l: { cond?: LapCond | null }) => (l.cond?.wetness ?? 0) > WET || (l.cond?.rain ?? 0) > WET;

export interface TyreWheel { avg: number; max: number; optimal: number | null; state: 'hot' | 'cold' | 'ok' | 'unknown' }
export interface CondReport {
  /** Runden mit gespeicherten Reifenwerten, höchstens die letzten 10 */
  laps: number; wheels: TyreWheel[];
  air: number | null; track: number | null; wet: boolean;
  /** die letzte Runde mit Bedingungen */
  last: boolean;
}

export function condReport(laps: { cond?: LapCond | null }[]): CondReport {
  const last = [...laps].reverse().find((l) => l.cond);
  const withTyres = laps.filter((l) => l.cond?.tyre).slice(-10);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const wheels = withTyres.length ? [0, 1, 2, 3].map((i): TyreWheel => {
    const avg = round(mean(withTyres.map((l) => l.cond!.tyre!.avg[i])));
    const optimal = withTyres[withTyres.length - 1].cond!.tyre!.optimal[i];
    return { avg, max: Math.max(...withTyres.map((l) => l.cond!.tyre!.max[i])), optimal, state: optimal === null ? 'unknown' : avg > optimal + TYRE_MARGIN ? 'hot' : avg < optimal - TYRE_MARGIN ? 'cold' : 'ok' };
  }) : [];
  return { laps: withTyres.length, wheels, air: last?.cond?.air ?? null, track: last?.cond?.track ?? null, wet: !!last && isWet(last), last: !!last };
}
