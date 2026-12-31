/** Erkennt Rennmomente für die Clips, nur aus Werten, die das Spiel wirklich liefert. */
import type { Car, Frame } from '../types';

export const MOMENTS = ['damage', 'impact', 'spin', 'cut', 'overtake', 'lost', 'lead', 'duel'] as const;
export type Moment = (typeof MOMENTS)[number];

interface Prev { damage: number; cuts: number; impact: number; place: number; lap: number }

export class Moments {
  private prev: Prev | null = null; private headings: [number, number][] = [];
  private close = 0; private duelAt = -Infinity; private quiet = 0;

  update(f: Frame, now: number): Moment | null {
    const p = f.player;
    if (!p || !f.session) { this.prev = null; this.headings = []; this.close = 0; return null; }
    const cur: Prev = { damage: p.damage, cuts: p.extra?.trackLimits[0] ?? 0, impact: p.impactAgo ?? Infinity, place: p.classPlace, lap: p.lap };
    const old = this.prev; this.prev = cur;
    if (!old || p.inPits || cur.lap < old.lap) { this.headings = []; this.close = 0; return null; }
    const me = f.cars.find((c) => c.isPlayer), race = f.session.type === 'race';
    const rivals = me ? f.cars.filter((c) => !c.isPlayer && !c.inPits && !c.inGarage && c.className === me.className) : [];
    const near = (c: Car, m: number) => !!me && Math.hypot(c.x - me.x, c.z - me.z) < m;
    // Dreher: mehr als 120° Richtungsänderung in anderthalb Sekunden
    let spin = false;
    if (Number.isFinite(p.heading) && p.speedKmh > 20) {
      this.headings = [...this.headings.filter(([t]) => now - t < 1500), [now, p.heading]];
      const turn = (a: number) => Math.abs(Math.atan2(Math.sin(p.heading - a), Math.cos(p.heading - a)));
      spin = this.headings.some(([, a]) => turn(a) > (2 * Math.PI) / 3);
    } else this.headings = [];
    let duel = false;
    if (race && p.speedKmh > 60 && rivals.some((c) => near(c, 12))) {
      this.close ||= now;
      if (now - this.close > 8000 && now - this.duelAt > 90_000) { duel = true; this.duelAt = now; }
    } else this.close = 0;

    const passed = (place: number) => rivals.some((c) => c.classPlace === place && near(c, 40));
    const found: Moment | null = cur.damage > old.damage ? 'damage'
      : cur.impact < 1 && old.impact >= 1 ? 'impact'
      : spin ? 'spin'
      : cur.cuts > old.cuts ? 'cut'
      // Platzwechsel zählt nur, wenn der andere auch wirklich in der Nähe ist (nicht durch Boxenstopps)
      : race && cur.place < old.place && passed(cur.place + 1) ? (cur.place === 1 ? 'lead' : 'overtake')
      : race && cur.place > old.place && passed(cur.place - 1) ? 'lost'
      : duel ? 'duel' : null;
    if (!found || now < this.quiet) return null;
    this.quiet = now + 15_000;
    return found;
  }
}
