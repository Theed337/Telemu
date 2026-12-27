/** Rennleitung: reine Logik. Telemu kann nichts im Spiel steuern, nur ansagen, messen und protokollieren. */
import type { Frame } from '../types';

export interface RaceNote { at: number; kind: 'fcy' | 'green' | 'penalty' | 'unlap' | 'info' | 'speed'; driver: string; text: string }
export interface RaceData { flag: 'green' | 'fcy'; at: number; speed: number; notes: RaceNote[] }
export interface RaceView { league: string; director: boolean; flag: 'green' | 'fcy'; /** Sekunden bis die Flagge gilt */ left: number; speed: number; notes: RaceNote[]; mine: RaceNote[]; over: boolean; error: string }

/** Meldet einmal je Gelbphase, wenn das Tempolimit länger als 2 s um mehr als 3 km/h überschritten wird. */
export class SpeedWatch {
  private since: number | null = null; private max = 0; private reported = 0;
  /** `now` und `at` in Millisekunden derselben Uhr. Ergebnis: Höchsttempo, wenn jetzt zu melden ist. */
  check(data: RaceData, now: number, kmh: number, inPits: boolean): number | null {
    // 3 s Nachlauf zum Abbremsen nach Beginn der Gelbphase
    if (data.flag !== 'fcy' || inPits || now < data.at + 3000 || kmh <= data.speed + 3) { this.since = null; this.max = 0; return null; }
    this.since ??= now; this.max = Math.max(this.max, kmh);
    if (this.reported === data.at || now - this.since < 2000) return null;
    this.reported = data.at;
    return Math.round(this.max);
  }
}

/** Erkennt im Rennen ein Auto, das 8 s lang auf der Strecke steht. */
export class StoppedWatch {
  private cars = new Map<string, { d: number; since: number; done: boolean }>();
  check(f: Frame): string | null {
    const s = f.session;
    // Start und Aufstellung ausnehmen
    if (s?.type !== 'race' || s.currentET < 120) { this.cars.clear(); return null; }
    let found: string | null = null;
    for (const c of f.cars) {
      const x = this.cars.get(c.driver);
      if (!x || c.inPits || c.inGarage || Math.abs(c.lapDist - x.d) > 8) { this.cars.set(c.driver, { d: c.lapDist, since: s.currentET, done: false }); continue; }
      if (!x.done && s.currentET - x.since >= 8) { x.done = true; found = c.driver; }
    }
    return found;
  }
}

/** Überrundete Fahrer, die sich zurückrunden dürfen. */
export function lapped(f: Frame): string[] {
  const lead = Math.max(0, ...f.cars.map((c) => c.laps));
  return f.cars.filter((c) => !c.inPits && lead - c.laps >= 1 && !(lead - c.laps === 1 && c.lapDist > (f.cars.find((x) => x.place === 1)?.lapDist ?? 0))).map((c) => c.driver);
}
