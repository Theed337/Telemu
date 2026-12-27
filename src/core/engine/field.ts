/** Merkt sich das Feld: Rundenschnitt je Fahrer und wer die Sitzung schon verlassen hat. */
import type { Car, Frame } from '../types';

export interface Average { driver: string; className: string; avg: number; best: number; laps: number }
export interface FieldInfo { averages: Average[]; gone: Car[] }
interface Seen { car: Car; laps: number; times: number[] }

export class FieldMemory {
  private seen = new Map<string, Seen>();
  private key = ''; private lastET = 0;

  update(f: Frame): FieldInfo {
    const s = f.session;
    if (!s) return { averages: [], gone: [] };
    const key = `${s.track}|${s.type}`;
    if (key !== this.key || s.currentET < this.lastET - 5) { this.seen.clear(); this.key = key; }
    this.lastET = s.currentET;
    const here = new Set<string>();
    for (const car of f.cars) {
      here.add(car.driver);
      const x = this.seen.get(car.driver) ?? { car, laps: car.laps, times: [] };
      // nur die Runde, die gerade beendet wurde; Boxenrunden zählen nicht
      if (car.laps === x.laps + 1 && car.lastLap && !car.inPits && !x.car.inPits) x.times.push(car.lastLap);
      x.laps = car.laps; x.car = car;
      this.seen.set(car.driver, x);
    }
    const averages = [...this.seen.values()].flatMap((x) => {
      if (!x.times.length) return [];
      const best = Math.min(...x.times), clean = x.times.filter((t) => t <= best * 1.07);
      return [{ driver: x.car.driver, className: x.car.className, best, laps: clean.length, avg: clean.reduce((a, b) => a + b, 0) / clean.length }];
    }).sort((a, b) => a.className.localeCompare(b.className) || a.avg - b.avg);
    // im Rennen zählt die Position, dort bleibt niemand stehen
    const gone = s.type === 'race' ? [] : [...this.seen].filter(([d, x]) => !here.has(d) && x.car.bestLap).map(([, x]) => x.car);
    return { averages, gone };
  }
}
