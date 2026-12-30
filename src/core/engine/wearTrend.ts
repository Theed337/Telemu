/** Abrieb je Runde und Rad im laufenden Stint, gemessen am Profil des Spiels. */
import type { Frame } from '../types';

export class WearTrend {
  private start: { lap: number; tread: number[] } | null = null;
  private lapNow = 0;
  reset() { this.start = null; }
  /** Anteil Profil je Runde [VL, VR, HL, HR]; null, bis zwei Runden gemessen sind. */
  update(f: Frame): number[] | null {
    const p = f.player;
    if (!p || p.inPits) { this.start = null; return null; }
    const tread = p.wheels.map((w) => w.treadLeft);
    // neue Reifen oder neue Session: von vorn
    if (this.start && (p.lap < this.lapNow || tread.some((t, i) => t > this.start!.tread[i] + 0.005))) this.start = null;
    this.lapNow = p.lap;
    if (!this.start) { this.start = { lap: p.lap, tread }; return null; }
    const laps = p.lap - this.start.lap + (f.session?.trackLength ? p.lapDist / f.session.trackLength : 0);
    if (laps < 2) return null;
    return tread.map((t, i) => Math.max(0, (this.start!.tread[i] - t) / laps));
  }
}
