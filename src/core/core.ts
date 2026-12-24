/** Zentrale Datenpipeline: Quelle -> Rundenerkennung -> Speicher -> Strategie/Ingenieur -> Anzeigen. */
import type { Frame, LapRecord, TelemetrySource } from './types';
import { LapRecorder } from './engine/laps';
import { fuelPlan, type FuelPlan } from './engine/strategy';
import { advise, type Advice } from './engine/engineer';
import { at } from './engine/analysis';
import type { Storage } from './storage';

export interface Snapshot {
  frame: Frame; plan: FuelPlan | null; advice: Advice[]; laps: Omit<LapRecord, 'samples'>[];
  delta: number | null; personalBest: number | null; stint: number;
}

export class Core {
  private recorder = new LapRecorder();
  private laps: LapRecord[] = [];
  private key = ''; private sessionId: number | null = null; private lastET = 0;
  private best: LapRecord | null = null; private pb: number | null = null;
  reserveLaps = 1;
  private storage: Storage;
  constructor(storage: Storage) { this.storage = storage; }

  reset() { this.key = ''; this.sessionId = null; this.laps = []; this.best = null; this.pb = null; this.recorder.reset(); }

  tick(source: TelemetrySource | null): Snapshot {
    const frame: Frame = source?.read() ?? { source: 'none', session: null, player: null, cars: [] };
    const { session: s, player: p } = frame;
    let delta: number | null = null;
    if (s && p) {
      const key = `${frame.source}|${s.track}|${s.type}|${p.vehicle}`;
      if (key !== this.key || s.currentET < this.lastET - 5) {
        this.reset(); this.key = key;
        this.pb = this.storage.personalBest(s.track, p.className);
      }
      this.lastET = s.currentET;
      const lap = this.recorder.update(frame);
      if (lap) {
        this.sessionId ??= this.storage.createSession({ track: s.track, type: s.type, vehicle: p.vehicle, className: p.className, source: frame.source, trackLength: s.trackLength });
        this.storage.addLap(this.sessionId, lap);
        this.laps.push(lap);
        if (lap.valid && !lap.pit && lap.time && (!this.best || lap.time < this.best.time!)) this.best = lap;
        if (frame.source !== 'demo') this.pb = this.storage.personalBest(s.track, p.className);
      }
      if (this.sessionId !== null && lap) this.storage.setPlace(this.sessionId, p.place, p.classPlace);
      if (this.best && !p.inPits && p.lapDist > 20) delta = p.elapsed - p.lapStartET - at(this.best.samples, p.lapDist, 't');
    }
    const plan = s && p ? fuelPlan(frame, this.laps, this.reserveLaps) : null;
    return {
      frame, plan, advice: plan ? advise(frame, plan, this.laps) : [],
      laps: this.laps.slice(-30).map(({ samples, ...l }) => l), delta, personalBest: this.pb, stint: this.recorder.stint,
    };
  }
}
