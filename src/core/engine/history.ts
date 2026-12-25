/** Verlauf für die Diagramme: alle 5 s ein Punkt, die letzten 15 Minuten. */
import type { Frame } from '../types';

export interface HistoryPoint { t: number; core: number[]; kPa: number[]; brake: number[]; air: number; track: number }
const EVERY = 5, MAX = 180;
const r = (v: number) => Math.round(v * 10) / 10;

export class History {
  points: HistoryPoint[] = [];
  reset() { this.points = []; }
  update(f: Frame) {
    const p = f.player, s = f.session;
    if (!p || !s || p.inPits) return;
    const last = this.points[this.points.length - 1];
    if (last && s.currentET - last.t < EVERY) return;
    const point = {
      t: s.currentET, core: p.wheels.map((w) => r(w.coreC ?? w.tempC)), kPa: p.wheels.map((w) => r(w.pressureKPa)),
      brake: p.wheels.map((w) => r(w.brakeC)), air: r(s.ambientC), track: r(s.trackC),
    };
    // neues Array, damit Anzeigen die Änderung bemerken
    this.points = [...this.points.slice(-(MAX - 1)), point];
  }
}
