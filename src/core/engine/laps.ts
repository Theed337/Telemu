import type { Frame, LapRecord, Sample } from '../types';
import { CondMeter } from './conditions';

const STEP = 5; // Meter zwischen Messpunkten

/** Erkennt Runden und Stints und sammelt den Verlauf nach Streckenposition. */
export class LapRecorder {
  private lap: number | null = null;
  private samples: Sample[] = [];
  private cond = new CondMeter();
  private fuelStart = 0; private veStart: number | null = null;
  private sawPit = false; private invalid = false; private complete = false;
  private s1: number | null = null; private s2: number | null = null;
  private pending: { rec: LapRecord; since: number; oldLast: number | null } | null = null;
  stint = 1;
  private wasPit = false; private prevFuel: number | null = null; private stops = 0;
  private baseLast: number | null = null;

  reset() { this.lap = null; this.samples = []; this.pending = null; this.stint = 1; this.wasPit = false; this.stops = 0; this.prevFuel = null; this.prevLast = null; this.baseLast = null; }

  /** Liefert eine abgeschlossene Runde, sobald das Spiel die Rundenzeit gemeldet hat. */
  update(f: Frame): LapRecord | null {
    const p = f.player;
    if (!p) return null;
    let done: LapRecord | null = null;

    if (this.pending) {
      const fresh = p.lastLap !== this.pending.oldLast;
      if (fresh || p.elapsed - this.pending.since > 2) {
        const r = this.pending.rec;
        // ungültige Runden meldet das Spiel ohne Zeit
        r.time = fresh ? p.lastLap : null;
        r.s1 = fresh ? p.lastS1 : null;
        r.s2 = fresh && p.lastS1 && p.lastS2 ? p.lastS2 - p.lastS1 : null;
        r.s3 = fresh && p.lastS2 && p.lastLap ? p.lastLap - p.lastS2 : null;
        if (r.time === null) r.valid = false;
        done = r;
        this.pending = null;
      }
    }

    if (this.lap !== null && p.lap !== this.lap) {
      if (p.lap === this.lap + 1 && this.complete && this.samples.length > 10) {
        const tread = Math.min(...p.wheels.map((w) => w.treadLeft));
        const used = this.fuelStart - p.fuel;
        const ve = this.veStart !== null && p.virtualEnergy !== null ? this.veStart - p.virtualEnergy : null;
        this.pending = {
          since: p.elapsed, oldLast: this.baseLast,
          rec: {
            lap: this.lap, time: null, s1: this.s1, s2: this.s2, s3: null, valid: !this.invalid, pit: this.sawPit, stint: this.stint,
            fuelUsed: used > 0 && !this.sawPit ? used : null, veUsed: ve !== null && ve > 0 && !this.sawPit ? ve : null,
            treadLeft: Number.isFinite(tread) ? tread : null, samples: this.samples, cond: this.cond.result(),
          },
        };
      }
      this.start(f);
    } else if (this.lap === null) {
      this.start(f);
      this.complete = p.lapDist < 50;
    }

    // Stintwechsel: Boxenstopp beendet (Zähler steigt oder Tank wird in der Box voller)
    // Beim ersten Bild gibt es noch keinen Vergleich, also auch keinen Stopp
    if (this.prevFuel !== null && p.inPits && (p.pitstops > this.stops || p.fuel > this.prevFuel + 1)) this.wasPit = true;
    if (!p.inPits && this.wasPit) { this.stint++; this.wasPit = false; }
    this.stops = p.pitstops; this.prevFuel = p.fuel; this.prevLast = p.lastLap;

    // Zuletzt gemeldete Rundenzeit, solange die laufende Runde jung ist: daran wird die neue erkannt
    const age = p.elapsed - p.lapStartET;
    if (age > 3 && age < 15) this.baseLast = p.lastLap;

    // Position springt zurück (Zurücksetzen, Teleport): neu sammeln
    if (this.samples.length && this.samples[this.samples.length - 1].d - p.lapDist > 500) { this.samples = []; this.cond = new CondMeter(); }

    this.sawPit ||= p.inPits;
    this.invalid ||= p.lapInvalid;
    const prev = this.samples[this.samples.length - 1];
    const t = p.elapsed - p.lapStartET;
    if (t >= 0 && (!prev || p.lapDist - prev.d >= STEP)) {
      this.samples.push({ d: p.lapDist, t, v: p.speedKmh, th: p.throttle, br: p.brake, st: p.steering, g: p.gear, rpm: p.rpm, x: p.x, z: p.z });
      this.cond.add(f);
    }
    return done;
  }
  private prevLast: number | null = null;

  private start(f: Frame) {
    const p = f.player!;
    this.lap = p.lap; this.samples = []; this.cond = new CondMeter(); this.baseLast = this.prevLast; this.fuelStart = p.fuel; this.veStart = p.virtualEnergy;
    this.sawPit = p.inPits; this.invalid = p.lapInvalid; this.complete = true; this.s1 = null; this.s2 = null;
  }
  get currentSamples(): Sample[] { return this.samples; }
}
