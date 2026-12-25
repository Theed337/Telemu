import type { Frame } from '../types';

/** LMU meldet die Streckenposition nur etwa fünfmal je Sekunde, Rundennummer und Tempo aber laufend.
 *  Dazwischen wird die Position aus dem Tempo fortgeschrieben. Kurz nach der Ziellinie kann noch der
 *  Wert vom Rundenende anstehen; der darf nicht in die neue Runde geraten. */
export class DistanceClock {
  private raw: number | null = null; private at = 0;

  reset() { this.raw = null; }

  apply(f: Frame): Frame {
    const p = f.player, length = f.session?.trackLength ?? 0;
    if (!p) return f;
    if (this.raw !== p.lapDist || p.elapsed < this.at) { this.raw = p.lapDist; this.at = p.elapsed; }
    const speed = p.speedKmh / 3.6, inLap = p.elapsed - p.lapStartET;
    const stale = !p.inPits && length > 0 && inLap >= 0 && inLap < 5 && p.lapDist > length / 2;
    const lapDist = stale ? speed * inLap : p.lapDist + speed * Math.min(0.4, Math.max(0, p.elapsed - this.at));
    return { ...f, player: { ...p, lapDist: length > 0 ? Math.min(lapDist, length) : lapDist } };
  }
}
