/** Warnung vor schnelleren Klassen, die von hinten kommen. Rein, aus Streckenpositionen. */
import type { Frame } from '../types';

export interface Faster { id: number; className: string; metres: number; seconds: number }

/** Höher = schneller. 0 = unbekannte Klasse, dann wird nie gewarnt. */
export function classRank(name: string): number {
  if (/hyper|lmh|lmdh|gtp/i.test(name)) return 4;
  if (/lmp2/i.test(name)) return 3;
  if (/lmp/i.test(name)) return 2;
  return /gt/i.test(name) ? 1 : 0;
}

const FAR = 400, NEAR = 40, SOON = 4;

export class Traffic {
  private seen = new Map<number, { behind: number; t: number; closing: number }>();
  reset() { this.seen.clear(); }

  update(f: Frame): Faster | null {
    const p = f.player, s = f.session;
    const mine = p ? classRank(p.className) : 0;
    if (!p || !s || !s.trackLength || !mine || p.inPits || p.speedKmh < 60) { this.reset(); return null; }
    const len = s.trackLength, now = s.currentET;
    let found: Faster | null = null;
    for (const c of f.cars) {
      if (c.isPlayer || c.inPits || classRank(c.className) <= mine) { this.seen.delete(c.id); continue; }
      const behind = (((p.lapDist - c.lapDist) % len) + len) % len;
      if (behind < 3 || behind > FAR) { this.seen.delete(c.id); continue; }
      const old = this.seen.get(c.id);
      if (!old || now < old.t) { this.seen.set(c.id, { behind, t: now, closing: 0 }); continue; }
      if (now - old.t >= 0.5) this.seen.set(c.id, { behind, t: now, closing: (old.behind - behind) / (now - old.t) });
      const closing = this.seen.get(c.id)!.closing;
      if (closing <= 1) continue;
      const seconds = behind / closing;
      if ((seconds <= SOON || behind < NEAR) && (!found || behind < found.metres)) found = { id: c.id, className: c.className, metres: Math.round(behind), seconds: Math.round(seconds * 10) / 10 };
    }
    return found;
  }
}
