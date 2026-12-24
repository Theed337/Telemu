import type { Frame, LapRecord, Sample } from '../types';

const STEP = 5; // Meter zwischen Messpunkten

/** Erkennt Runden und Stints und sammelt den Verlauf nach Streckenposition. */
export class LapRecorder {
  private lap: number | null = null;
  private samples: Sample[] = [];
  private fuelStart = 0; private veStart: number | null = null;
  private sawPit = false; private invalid = false; private complete = false;
  private s1: number | null = null; private s2: number | null = null;
  private pending: { rec: LapRecord; since: number; oldLast: number | null } | null = null;
  stint = 1;
  private wasPit = false; private prevFuel = 0; private stops = 0;

  reset() { this.lap = null; this.samples = []; this.pending = null; this.stint = 1; this.wasPit = false; this.stops = 0; }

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
          since: p.elapsed, oldLast: done ? done.time : this.prevLast,
          rec: {
            lap: this.lap, time: null, s1: this.s1, s2: this.s2, s3: null, valid: !this.invalid, pit: this.sawPit, stint: this.stint,
            fuelUsed: used > 0 && !this.sawPit ? used : null, veUsed: ve !== null && ve > 0 && !this.sawPit ? ve : null,
            treadLeft: tread, samples: this.samples,
          },
        };
      }
      this.start(f);
    } else if (this.lap === null) {
      this.start(f);
      this.complete = p.lapDist < 50;
    }

    // Stintwechsel: Boxenstopp beendet (Zähler steigt oder Tank wird in der Box voller)
    if (p.inPits && (p.pitstops > this.stops || p.fuel > this.prevFuel + 1)) this.wasPit = true;
    if (!p.inPits && this.wasPit) { this.stint++; this.wasPit = false; }
    this.stops = p.pitstops; this.prevFuel = p.fuel; this.prevLast = p.lastLap;

    this.sawPit ||= p.inPits;
    this.invalid ||= p.lapInvalid;
    const prev = this.samples[this.samples.length - 1];
    const t = p.elapsed - p.lapStartET;
    if (t >= 0 && (!prev || p.lapDist - prev.d >= STEP)) {
      this.samples.push({ d: p.lapDist, t, v: p.speedKmh, th: p.throttle, br: p.brake, st: p.steering, g: p.gear, rpm: p.rpm, x: p.x, z: p.z });
    }
    return done;
  }
  private prevLast: number | null = null;

  private start(f: Frame) {
    const p = f.player!;
    this.lap = p.lap; this.samples = []; this.fuelStart = p.fuel; this.veStart = p.virtualEnergy;
    this.sawPit = p.inPits; this.invalid = p.lapInvalid; this.complete = true; this.s1 = null; this.s2 = null;
  }
  get currentSamples(): Sample[] { return this.samples; }
}
