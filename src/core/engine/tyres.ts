/** Reifendruck-Empfehlung (geschätzt) aus den Messwerten des laufenden bzw. letzten Stints. */
import type { Frame } from '../types';

export interface TyreTargets { front: number; rear: number } // gewünschter Warmdruck in kPa, 0 = keiner
export interface TyreAdvice {
  hotKPa: number; tempC: number; middleDiff: number; // Mitte minus Mittel der beiden Ränder
  changeKPa: number; basis: 'target' | 'temps';       // positiv = Kaltdruck erhöhen
}
export interface TyreReport { seconds: number; wheels: TyreAdvice[] }

export const MIN_SECONDS = 60; // schnelle Fahrt, vorher ist der Reifen nicht auf Temperatur
const MIN_SPEED = 120;
const SPREAD = 3;              // °C: Faustregel, ab hier wird eine Änderung vorgeschlagen
const STEP = 2;                // kPa je Vorschlag ohne Zielwert

export class TyreMonitor {
  private n = 0; private sum: number[][] = []; private lastET = 0; private seconds = 0; private wasPit = false;

  reset() { this.n = 0; this.sum = []; this.seconds = 0; this.lastET = 0; this.wasPit = false; }

  /** In der Box bleiben die Werte stehen; erst bei der Ausfahrt beginnt ein neuer Stint. */
  update(f: Frame) {
    const p = f.player;
    if (!p) return;
    const dt = Math.min(0.5, Math.max(0, p.elapsed - this.lastET));
    this.lastET = p.elapsed;
    if (this.wasPit && !p.inPits) { this.n = 0; this.sum = []; this.seconds = 0; }
    this.wasPit = p.inPits;
    if (p.inPits || p.speedKmh < MIN_SPEED) return;
    this.n++; this.seconds += dt;
    p.wheels.forEach((w, i) => {
      const s = (this.sum[i] ??= [0, 0, 0]);
      s[0] += w.pressureKPa; s[1] += w.tempC; s[2] += w.tempsC[1] - (w.tempsC[0] + w.tempsC[2]) / 2;
    });
  }

  report(targets: TyreTargets): TyreReport {
    if (this.seconds < MIN_SECONDS) return { seconds: this.seconds, wheels: [] };
    return {
      seconds: this.seconds,
      wheels: this.sum.map((s, i) => {
        const [hotKPa, tempC, middleDiff] = s.map((x) => x / this.n);
        const target = i < 2 ? targets.front : targets.rear;
        const changeKPa = target > 0 ? Math.round(target - hotKPa)
          : middleDiff > SPREAD ? -STEP : middleDiff < -SPREAD ? STEP : 0;
        return { hotKPa, tempC, middleDiff, changeKPa, basis: target > 0 ? 'target' as const : 'temps' as const };
      }),
    };
  }
}
