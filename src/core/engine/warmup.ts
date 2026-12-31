/** Aufwärmhilfe: meldet einmal je Ausfahrt, wenn Reifen und Bremsen auf Temperatur sind. */
import type { Player } from '../types';

/** Faustwert: ab hier gelten die Bremsen als warm; das Spiel liefert dafür keine Vorgabe. */
export const BRAKE_WARM_C = 200;

export class WarmUp {
  private out = 0; private armed = false; private readyAt = 0;
  update(p: Player | null | undefined, now: number): number {
    if (!p) { this.armed = false; return this.readyAt = 0; }
    if (p.inPits) { this.armed = true; this.out = 0; return this.readyAt = 0; }
    if (!this.armed) return this.readyAt;
    this.out ||= now;
    if (now - this.out < 20_000) return 0;
    const warm = p.wheels.length === 4 && p.wheels.every((w) => {
      const opt = w.optimalC > 200 ? w.optimalC - 273.15 : w.optimalC;
      return opt > 0 && (w.coreC ?? w.tempC) >= opt - 10 && !(w.brakeC < BRAKE_WARM_C);
    });
    if (warm) { this.armed = false; this.readyAt = now; }
    return this.readyAt;
  }
}
