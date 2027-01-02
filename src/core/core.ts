import { Traffic, type Faster } from './engine/traffic';
import { ShiftLearner, type ShiftTarget } from './engine/shift';
import { WearTrend } from './engine/wearTrend';
import { LapStatsCollector, type LapStats } from './engine/setupCoach';
import type { CoachInfo } from './engine/coach';
/** Zentrale Datenpipeline: Quelle -> Rundenerkennung -> Speicher -> Strategie/Ingenieur -> Anzeigen. */
import type { Frame, LapRecord, TelemetrySource, LinkInfo } from './types';
import { LapRecorder } from './engine/laps';
import { DistanceClock } from './engine/distance';
import { fuelPlan, type FuelPlan } from './engine/strategy';
import { advise, type Advice } from './engine/engineer';
import { at } from './engine/analysis';
import { TyreMonitor, type TyreReport, type TyreTargets } from './engine/tyres';
import { boxCall, type BoxCall } from './engine/boxCall';
import { saving, trendPoint, type Saving, type TrendPoint } from './engine/insights';
import { History, type HistoryPoint } from './engine/history';
import { Spotter, type SpotterState } from './engine/spotter';
import { FieldMemory, type FieldInfo } from './engine/field';
import type { LmuData, TrackLine } from './sources/lmuRest';
import type { Storage } from './storage';

export interface Snapshot {
  /** schnellere Klasse kommt von hinten */
  faster?: Faster | null;
  /** Schaltpunkt für den eingelegten Gang; learned=false ist nur eine Schätzung */
  shift?: ShiftTarget | null;
  /** Hinweise des Runden-Coachs, vom Hauptprozess ergänzt */
  coach?: CoachInfo | null;
  /** Ideallinie voraus, nur wenn das Overlay an ist */
  line?: import('./engine/line').LineView | null;
  /** Abstand zur Linie auch in Coach und Bremspunkt zeigen */
  lineHint?: boolean;
  /** zuletzt per Sprache gestellte Frage */
  asked?: { id: import('./engine/ask').AskId | 'wake' | 'ai'; at: number; text?: string; note?: string } | null;
  wearPerLap?: number[] | null;
  /** vom Hauptprozess ergänzt */
  rejoin?: import('./engine/rejoin').Rejoin | null;
  cornerFb?: import('./engine/cornerFeedback').CornerFeedback | null;
  /** Zeitpunkt, seit dem Reifen und Bremsen warm sind (0 = noch nicht gemeldet) */
  warmAt?: number;
  /** Zeitpunkt des Tastendrucks „Clip speichern“ */
  clipAt?: number;
  /** Boxen-Helfer, vom Hauptprozess ergänzt */
  pit?: import('./engine/pitHelper').PitView | null;
  frame: Frame; plan: FuelPlan | null; advice: Advice[]; laps: Omit<LapRecord, 'samples'>[];
  delta: number | null; personalBest: number | null; stint: number;
  spotter: SpotterState;
  field?: FieldInfo;
  /** vom Hauptprozess ergänzt */
  race?: import('./engine/race').RaceView | null;
  saving: Saving[]; trend: TrendPoint[]; history: HistoryPoint[];
  tyres: TyreReport; inputs?: import('./rig').InputState | null; box: BoxCall | null; link?: LinkInfo | null; lmu?: LmuData | null;
  trackLine?: TrackLine | null;
  /** Profilgrenze aus den Einstellungen, 0..1 */
  treadLimit?: number;
  /** Spielprozess läuft, auch wenn noch keine Daten kommen */
  gameRunning?: boolean;
  /** Fahrernamen an der Karte zeigen */
  mapNames?: boolean;
  /** Karte mit der Fahrtrichtung drehen */
  mapRotate?: boolean;
  /** iRacing läuft, das Restrisiko wurde aber noch nicht akzeptiert */
  iracingAsk?: boolean;
  /** Telemu-Setup hat etwas Neues (neue Datei oder fertig) */
  learn?: { at: number; event: string; name: string };
}

/** Meter ohne Gas und ohne Bremse ("Segeln") in einer Runde. */
export function coasted(samples: LapRecord['samples']): number {
  let metres = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i], step = b.d - a.d;
    if (step > 0 && step < 100 && b.th < 0.05 && b.br < 0.05) metres += step;
  }
  return metres;
}

export class Core {
  private stats = new LapStatsCollector();
  /** nach jeder Runde im Spiel LMU: Werte fürs Setup-Lernen */
  onLapStats?: (track: string, className: string, stats: LapStats, session: string, car: string) => void;
  /** Auto in die Garage gerollt oder sie verlassen */
  onGarage?: (inGarage: boolean) => void;
  private inGarage = false;
  private outLap: number | null = null;
  private history = new History();
  private field = new FieldMemory();
  private recorder = new LapRecorder();
  private distance = new DistanceClock();
  private laps: LapRecord[] = [];
  private key = ''; private sessionId: number | null = null; private lastET = 0;
  private best: LapRecord | null = null; private pb: number | null = null;
  reserveLaps = 1;
  readonly shiftPoints = new ShiftLearner();
  private traffic = new Traffic();
  treadLimit = 0.3;
  tyreTargets: TyreTargets = { front: 0, rear: 0 };
  private tyres = new TyreMonitor(); private wearTrend = new WearTrend();
  readonly spotter = new Spotter();
  private trend: TrendPoint[] = [];
  private storage: Storage;
  constructor(storage: Storage) { this.storage = storage; }

  reset() { this.key = ''; this.sessionId = null; this.laps = []; this.best = null; this.pb = null; this.recorder.reset(); this.distance.reset(); this.tyres.reset(); this.wearTrend.reset(); this.trend = []; this.spotter.reset(); this.traffic.reset(); this.history.reset(); this.stats = new LapStatsCollector(); }

  /** Nach dem Löschen im Archiv: die nächste Runde legt eine neue Session an. */
  forget(sessionId: number) { if (this.sessionId === sessionId) this.sessionId = null; }

  private shift(frame: Frame) {
    const p = frame.player!, car = `${frame.game ?? 'lmu'}|${p.model || p.vehicle}`;
    // aus erfundenen Demo-Werten wird nichts gelernt
    if (frame.source !== 'demo') this.shiftPoints.add({ car, gear: p.gear, rpm: p.rpm, speedKmh: p.speedKmh, throttle: p.throttle, brake: p.brake, steering: p.steering, elapsed: p.elapsed, inPits: p.inPits });
    return this.shiftPoints.target(car, p.gear, p.maxRpm);
  }

  tick(source: TelemetrySource | null): Snapshot {
    let frame: Frame = source?.read() ?? { source: 'none', session: null, player: null, cars: [] };
    frame = this.distance.apply(frame);
    const { session: s, player: p } = frame;
    let delta: number | null = null;
    if (s && p) {
      const key = `${frame.source}|${s.track}|${s.type}|${p.vehicle}`;
      if (key !== this.key || s.currentET < this.lastET - 5) {
        this.reset(); this.key = key;
        this.pb = this.storage.personalBest(s.track, p.className);
        // Delta gegen die beste Runde, die je auf dieser Strecke gefahren wurde, nicht nur gegen die von heute
        const ref = frame.source === 'demo' ? undefined : this.storage.coachLaps(s.track, p.className, false)?.ref;
        const samples = ref ? this.storage.trace(ref.id) : [];
        if (ref && samples.length > 50) this.best = { time: ref.time, samples } as LapRecord;
      }
      this.lastET = s.currentET;
      // iRacing gibt Reifenwerte nur in der Box frei: daraus lässt sich nichts empfehlen
      if (frame.game !== 'iracing') this.tyres.update(frame);
      this.history.update(frame);
      const inGarage = !!p.inGarage;
      if (inGarage !== this.inGarage) { this.inGarage = inGarage; if (frame.source === 'live') this.onGarage?.(inGarage); }
      const lap = this.recorder.update(frame);
      if (lap) { const st = this.stats.take(lap); if (st && frame.source === 'live' && frame.game === 'lmu') this.onLapStats?.(s.track, p.className, st, s.type, p.model || p.vehicle); }
      this.stats.add(frame);
      if (lap) {
        this.sessionId ??= this.storage.createSession({ track: s.track, type: s.type, vehicle: p.vehicle, className: p.className, source: frame.source, trackLength: s.trackLength });
        this.storage.addLap(this.sessionId, lap);
        this.laps.push({ ...lap, coastM: coasted(lap.samples) });
        const point = trendPoint(frame, lap.lap);
        if (point) this.trend = [...this.trend.slice(-29), point];
        if (lap.valid && !lap.pit && lap.time && (!this.best || lap.time < this.best.time!)) this.best = lap;
        if (frame.source !== 'demo') this.pb = this.storage.personalBest(s.track, p.className);
      }
      if (this.sessionId !== null && lap) this.storage.setPlace(this.sessionId, p.place, p.classPlace);
      // Runde aus Box oder Garage: die Rundenzeit läuft schon länger, ein Delta wäre sinnlos
      if (p.inPits) this.outLap = p.lap; else if (p.lap !== this.outLap) this.outLap = null;
      if (this.best && this.outLap === null && !p.inPits && p.lapDist > 20) delta = p.elapsed - p.lapStartET - at(this.best.samples, p.lapDist, 't');
    }
    const plan = s && p ? fuelPlan(frame, this.laps, this.reserveLaps) : null;
    const box = plan ? boxCall(frame, plan, this.laps, this.reserveLaps, this.treadLimit) : null;
    const advice = plan ? advise(frame, plan, this.laps) : [];
    if (box?.reason === 'tyres' && box.lapsLeft <= 2) advice.unshift({ id: 'boxTyres', level: box.lapsLeft ? 'warn' : 'alert', values: [box.lap] });
    return {
      link: source?.link ?? null,
      wearPerLap: this.wearTrend.update(frame), history: this.history.points, field: this.field.update(frame), treadLimit: this.treadLimit,
      frame, plan, advice, box, shift: p ? this.shift(frame) : null, faster: this.traffic.update(frame), spotter: this.spotter.update(frame), trend: this.trend, saving: plan ? saving(frame, plan, this.reserveLaps) : [], tyres: this.tyres.report(this.tyreTargets),
      laps: this.laps.slice(-30).map(({ samples, ...l }) => l), delta, personalBest: this.pb, stint: this.recorder.stint,
    };
  }
}
