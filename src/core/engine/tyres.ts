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

export const WINDOW = 120; // s: ältere Werte zählen nicht mehr, sonst bleiben die kalten ersten Runden stehen

export class TyreMonitor {
  private sum: number[][] = []; private queue: { dt: number; v: number[][] }[] = []; private head = 0;
  private lastET = 0; private seconds = 0; private wasPit = false;

  reset() { this.clear(); this.lastET = 0; this.wasPit = false; }
  private clear() { this.sum = []; this.queue = []; this.head = 0; this.seconds = 0; }

  /** In der Box bleiben die Werte stehen; erst bei der Ausfahrt beginnt ein neuer Stint. */
  update(f: Frame) {
    const p = f.player;
    if (!p) return;
    const dt = Math.min(0.5, Math.max(0, p.elapsed - this.lastET));
    this.lastET = p.elapsed;
    if (this.wasPit && !p.inPits) this.clear();
    this.wasPit = p.inPits;
    if (p.inPits || p.speedKmh < MIN_SPEED || !dt) return;
    const v = p.wheels.map((w) => [w.pressureKPa, w.coreC ?? w.tempC, w.tempsC[1] - (w.tempsC[0] + w.tempsC[2]) / 2]);
    this.add(v, dt, 1);
    this.queue.push({ dt, v });
    while (this.seconds > WINDOW) { const old = this.queue[this.head++]; this.add(old.v, old.dt, -1); }
    if (this.head > 4000) { this.queue = this.queue.slice(this.head); this.head = 0; }
  }

  private add(v: number[][], dt: number, sign: 1 | -1) {
    this.seconds += sign * dt;
    v.forEach((x, i) => { const s = (this.sum[i] ??= [0, 0, 0]); x.forEach((y, k) => { s[k] += sign * y * dt; }); });
  }

  report(targets: TyreTargets): TyreReport {
    if (this.seconds < MIN_SECONDS) return { seconds: this.seconds, wheels: [] };
    return {
      seconds: this.seconds,
      wheels: this.sum.map((s, i) => {
        const [hotKPa, tempC, middleDiff] = s.map((x) => x / this.seconds);
        const target = i < 2 ? targets.front : targets.rear;
        const changeKPa = target > 0 ? Math.round(target - hotKPa)
          : middleDiff > SPREAD ? -STEP : middleDiff < -SPREAD ? STEP : 0;
        return { hotKPa, tempC, middleDiff, changeKPa, basis: target > 0 ? 'target' as const : 'temps' as const };
      }),
    };
  }
}
