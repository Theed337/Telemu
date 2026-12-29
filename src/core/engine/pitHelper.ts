/** Boxen-Helfer: Tempolimit, Meter bis Anfang und Ende der Boxengasse, Limiter. */

export interface PitView {
  limit: number; learned: boolean; speed: number;
  /** Meter bis zum Anfang der Boxengasse (vorher) bzw. bis zum Ende (drin); null = noch nicht bekannt */
  meters: number | null; inLane: boolean;
  state: 'brake' | 'limiterOn' | 'tooFast' | 'ok' | 'approach';
}

export const PIT_LIMIT_DEFAULT = 60;
const AHEAD = 600; // ab so vielen Metern vor der Einfahrt erscheint die Anzeige
const DECEL = 10;  // m/s², bewusst vorsichtig gerechnet
const REACT = 20;  // m Reserve

/** Merkt sich das Limit: Tempo, bei dem der Limiter in der Boxengasse eine Sekunde lang gleichmäßig regelt. */
export class PitLimitLearner {
  private since = 0; private min = 0; private max = 0;
  update(kmh: number, regulating: boolean, now: number): number | null {
    if (!regulating || kmh < 40 || kmh > 100) { this.since = 0; return null; }
    if (!this.since || Math.max(this.max, kmh) - Math.min(this.min, kmh) > 1.5) { this.since = now; this.min = this.max = kmh; return null; }
    this.min = Math.min(this.min, kmh); this.max = Math.max(this.max, kmh);
    return now - this.since >= 1000 ? Math.round((this.min + this.max) / 10) * 5 : null;
  }
}

export interface PitInput {
  lapDist: number; trackLength: number; speedKmh: number; inPits: boolean; inGarage?: boolean;
  limiter?: boolean; wanted: boolean; // wanted: Stopp angefordert oder laut Rechnung diese Runde
  entry?: number; exit?: number; limit?: number;
}

export function pitView(i: PitInput): PitView | null {
  if (i.inGarage || !(i.trackLength > 500)) return null;
  const limit = i.limit ?? PIT_LIMIT_DEFAULT, learned = i.limit !== undefined;
  const ahead = (to: number) => (((to - i.lapDist) % i.trackLength) + i.trackLength) % i.trackLength;
  const base = { limit, learned, speed: Math.round(i.speedKmh), inLane: i.inPits };
  if (i.inPits) {
    const left = i.exit === undefined ? null : ahead(i.exit);
    const state = i.speedKmh > limit + 1.5 ? 'tooFast' : i.limiter === false && i.speedKmh > 5 ? 'limiterOn' : 'ok';
    return { ...base, meters: left !== null && left < 1000 ? Math.round(left) : null, state };
  }
  if (i.entry === undefined || !(i.wanted || i.limiter)) return null;
  const to = ahead(i.entry);
  if (to > AHEAD) return null;
  const v = i.speedKmh / 3.6, vl = limit / 3.6;
  const brakeAt = v > vl ? (v * v - vl * vl) / (2 * DECEL) + REACT : 0;
  const state = brakeAt && to <= brakeAt ? 'brake' : to <= 100 && i.limiter === false && i.speedKmh <= limit + 15 ? 'limiterOn' : 'approach';
  return { ...base, meters: Math.round(to), state };
}
