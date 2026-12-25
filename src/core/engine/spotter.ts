/** Spotter (Auto links/rechts) und Warnung vor langsamen Fahrzeugen voraus. */
import type { Frame } from '../types';

export type Side = 'left' | 'right' | 'both';
export interface SpotterState { side: Side | null; clear: boolean; hazard: number | null } // hazard = Meter voraus

const LENGTH = 4.8, WIDTH_MAX = 6, HOLD = 0.6, AHEAD = 250, SLOW = 70;

export class Spotter {
  private side: Side | null = null; private seen = 0; private clearedAt = -10;
  private track = new Map<number, { d: number; t: number; kmh: number | null }>();
  /** Falls sich links/rechts im Spiel als vertauscht zeigt. */
  swap = false;

  reset() { this.side = null; this.track.clear(); this.clearedAt = -10; }

  update(f: Frame): SpotterState {
    const p = f.player, s = f.session;
    if (!p || !s) { this.reset(); return { side: null, clear: false, hazard: null }; }
    const now = s.currentET, len = s.trackLength;
    // Tempo der anderen aus der Streckenposition, über mindestens 0,5 s
    for (const c of f.cars) {
      const old = this.track.get(c.id);
      if (!old || now < old.t) { this.track.set(c.id, { d: c.lapDist, t: now, kmh: null }); continue; }
      if (now - old.t < 0.5) continue;
      let moved = c.lapDist - old.d;
      if (moved < -len / 2) moved += len;
      this.track.set(c.id, { d: c.lapDist, t: now, kmh: (moved / (now - old.t)) * 3.6 });
    }

    const sin = Math.sin(p.heading), cos = Math.cos(p.heading);
    let left = false, right = false, hazard: number | null = null;
    for (const c of f.cars) {
      if (c.isPlayer || c.inPits || p.inPits) continue;
      const dx = c.x - p.x, dz = c.z - p.z;
      const fwd = dx * sin - dz * cos, side = (-dx * cos - dz * sin) * (this.swap ? -1 : 1);
      if (Math.abs(fwd) < LENGTH && Math.abs(side) > 0.8 && Math.abs(side) < WIDTH_MAX) side > 0 ? (right = true) : (left = true);
      const kmh = this.track.get(c.id)?.kmh;
      const ahead = len ? ((c.lapDist - p.lapDist) % len + len) % len : 0;
      if (kmh != null && kmh < SLOW && p.speedKmh > 100 && ahead > 5 && ahead < AHEAD && (hazard === null || ahead < hazard)) hazard = ahead;
    }

    // Meldet das Spiel selbst, ob jemand daneben ist, gilt das (ohne Positionsdaten)
    if (p.sides) { left = !p.inPits && (this.swap ? p.sides.right : p.sides.left); right = !p.inPits && (this.swap ? p.sides.left : p.sides.right); }

    const current: Side | null = left && right ? 'both' : left ? 'left' : right ? 'right' : null;
    if (current) { this.side = current; this.seen = now; }
    else if (this.side && now - this.seen > HOLD) { this.side = null; this.clearedAt = now; }
    return { side: this.side, clear: !this.side && now - this.clearedAt < 1.5, hazard };
  }
}
