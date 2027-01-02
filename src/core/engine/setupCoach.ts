/** Telemu-Setup: wertet Runden aus, schlägt kleine Änderungen vor, prüft sie beim Fahren und lernt daraus.
 *  Feste, nachvollziehbare Regeln – keine geratenen Idealwerte. */
import type { Frame } from '../types';

export interface LapStats {
  time: number; valid: boolean; pit: boolean;
  /** je Rad [links, Mitte, rechts] in °C, Mittel über die Runde */
  temps: number[][];
  abs: number | null; tc: number | null;
  /** Anteil der Kurvenzeit mit Gegenlenken (Heck kommt) */
  counter: number;
  wet: number; trackC: number; fuel: number;
}

/** Sammelt je Runde die Werte, die für das Setup zählen. */
export class LapStatsCollector {
  private n = 0; private temps = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  private brake = 0; private abs = 0; private gas = 0; private tc = 0; private turn = 0; private same = 0; private other = 0;
  private wet = 0; private trackC = 0; private fuel = 0;
  private last: { heading: number; et: number } | null = null;

  add(f: Frame) {
    const p = f.player, s = f.session;
    if (!p || !s || p.inPits) { this.last = null; return; }
    const was = this.last;
    this.last = { heading: p.heading, et: p.elapsed };
    this.n++; this.wet += s.wetness; this.trackC += s.trackC; this.fuel += p.fuel;
    p.wheels.forEach((w, i) => w.tempsC.forEach((t, k) => { this.temps[i][k] += t; }));
    if (p.brake > 0.2) { this.brake++; if (p.absActive) this.abs++; }
    if (p.throttle > 0.5) { this.gas++; if (p.tcActive) this.tc++; }
    const dt = was ? p.elapsed - was.et : 0;
    if (!was || dt <= 0 || dt > 0.5 || p.speedKmh < 60) return;
    let turn = p.heading - was.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)) / dt;
    if (Math.abs(turn) < 0.12 || Math.abs(p.steering) < 0.03) return;
    // welches Vorzeichen „in die Kurve“ lenken ist, ergibt sich aus der Mehrheit der Runde
    this.turn++; if (Math.sign(turn) === Math.sign(p.steering)) this.same++; else this.other++;
  }

  /** Runde abschließen und neu beginnen. */
  take(lap: { time: number | null; valid: boolean; pit: boolean }): LapStats | null {
    const n = this.n;
    const stats: LapStats | null = n > 50 && lap.time ? {
      time: lap.time, valid: lap.valid, pit: lap.pit,
      temps: this.temps.map((w) => w.map((t) => Math.round((t / n) * 10) / 10)),
      abs: this.brake ? this.abs / this.brake : null, tc: this.gas ? this.tc / this.gas : null,
      counter: this.turn ? Math.min(this.same, this.other) / this.turn : 0,
      wet: this.wet / n, trackC: this.trackC / n, fuel: this.fuel / n,
    } : null;
    Object.assign(this, new LapStatsCollector());
    return stats;
  }
}

// ---- Setup-Datei
export interface Param { index: number; note: string }
const LOCKED = /N\/A|N\/D|Non-adjustable|Fixed/i;

/** "ABSCHNITT.Name" → Wert, nur verstellbare Werte */
export function readParams(text: string): Record<string, Param> {
  const out: Record<string, Param> = {};
  let section = '';
  for (const line of text.split(/\r?\n/)) {
    const head = line.match(/^\[(.+)\]\s*$/);
    if (head) { section = head[1]; continue; }
    const m = line.match(/^([A-Za-z0-9_]+)=(-?\d+)\/\/(.*)$/);
    if (m && !LOCKED.test(m[3])) out[`${section}.${m[1]}`] = { index: Number(m[2]), note: m[3] };
  }
  return out;
}

/** Neue Datei: nur die genannten Werte verschoben, alles andere wie in der Vorlage. */
export function writeSetup(base: string, offsets: Record<string, number>): string {
  let section = '';
  return base.split(/\r?\n/).map((line) => {
    const head = line.match(/^\[(.+)\]\s*$/);
    if (head) { section = head[1]; return line; }
    if (/^Notes=/.test(line)) return 'Notes="Telemu"';
    const m = line.match(/^([A-Za-z0-9_]+)=(-?\d+)\/\//);
    const by = m ? offsets[`${section}.${m[1]}`] : 0;
    return m && by ? `${m[1]}=${Math.max(0, Number(m[2]) + by)}//Telemu` : line;
  }).join('\r\n');
}

/** Ob ein höherer Index mehr negativen Sturz bedeutet: aus vorn und hinten derselben Datei abgelesen; 0 = unbekannt. */
export function camberDirection(p: Record<string, Param>): -1 | 0 | 1 {
  const f = p['FRONTLEFT.CamberSetting'], r = p['REARLEFT.CamberSetting'];
  if (!f || !r || f.index === r.index) return 0;
  const deg = (x: Param) => parseFloat(x.note);
  const step = (deg(f) - deg(r)) / (f.index - r.index);
  return !Number.isFinite(step) || step === 0 ? 0 : step < 0 ? 1 : -1;
}

// ---- Vorschläge
export type Feeling = 'push' | 'loose' | 'ok';
export interface Change { id: string; why: string; value: number; keys: Record<string, number> }

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
/** gültige Runden ohne Box und ohne Ausreißer */
export function cleanLaps(laps: LapStats[]): LapStats[] {
  const ok = laps.filter((l) => l.valid && !l.pit && l.time > 0);
  const best = Math.min(...ok.map((l) => l.time));
  return ok.filter((l) => l.time <= best * 1.03);
}
export function summary(laps: LapStats[]) {
  const wheel = (i: number, k: number) => mean(laps.map((l) => l.temps[i][k]));
  const t = [0, 1, 2, 3].map((i) => [wheel(i, 0), wheel(i, 1), wheel(i, 2)]);
  // Mitte gegen Ränder: zeigt zu viel oder zu wenig Luft
  const bulge = (a: number, b: number) => mean([a, b].map((i) => t[i][1] - (t[i][0] + t[i][2]) / 2));
  // innen minus außen: links ist innen rechts, rechts ist innen links
  const spread = (l: number, r: number) => (t[l][2] - t[l][0] + (t[r][0] - t[r][2])) / 2;
  const axle = (a: number, b: number) => mean([...t[a], ...t[b]]);
  return {
    time: median(laps.map((l) => l.time)), bulgeF: bulge(0, 1), bulgeR: bulge(2, 3), spreadF: spread(0, 1), spreadR: spread(2, 3),
    frontRear: axle(0, 1) - axle(2, 3), counter: mean(laps.map((l) => l.counter)), fuel: mean(laps.map((l) => l.fuel)), trackC: mean(laps.map((l) => l.trackC)),
  };
}
export type Summary = ReturnType<typeof summary>;

export const MAX_STEPS = 5;

/** Die nächste sinnvolle Änderung – immer nur ein Thema, damit man sieht, was wirkt. */
export function propose(sum: Summary, params: Record<string, Param>, offsets: Record<string, number>, blocked: string[], feeling?: Feeling): Change | null {
  const camber = camberDirection(params);
  const make = (id: string, why: string, value: number, keys: string[], by: number): Change | null => {
    const usable = keys.filter((k) => params[k] && params[k].index + (offsets[k] ?? 0) + by >= 0 && Math.abs((offsets[k] ?? 0) + by) <= MAX_STEPS);
    return usable.length === keys.length && !blocked.includes(id) ? { id, why, value: Math.round(value * 10) / 10, keys: Object.fromEntries(usable.map((k) => [k, by])) } : null;
  };
  const tyres = (a: string, k: string) => (a === 'F' ? ['FRONTLEFT', 'FRONTRIGHT'] : ['REARLEFT', 'REARRIGHT']).map((w) => `${w}.${k}`);
  const list: (Change | null)[] = [];
  const balance = () => {
    const loose = feeling === 'loose' || (!feeling && sum.counter > 0.12);
    const push = feeling === 'push' || (!feeling && !loose && sum.frontRear > 8);
    if (loose) list.push(make('rearBar-', 'loose', sum.counter * 100, ['SUSPENSION.RearAntiSwaySetting'], -1), make('wing+', 'loose', sum.counter * 100, ['REARWING.RWSetting'], 1), make('frontBar+', 'loose', sum.counter * 100, ['SUSPENSION.FrontAntiSwaySetting'], 1));
    if (push) list.push(make('frontBar-', 'push', sum.frontRear, ['SUSPENSION.FrontAntiSwaySetting'], -1), make('rearBar+', 'push', sum.frontRear, ['SUSPENSION.RearAntiSwaySetting'], 1), make('wing-', 'push', sum.frontRear, ['REARWING.RWSetting'], -1));
  };
  // sagt der Fahrer etwas zum Fahrgefühl, geht das vor
  if (feeling && feeling !== 'ok') balance();
  for (const [a, bulge] of [['F', sum.bulgeF], ['R', sum.bulgeR]] as const) {
    if (bulge > 3) list.push(make(`press${a}-`, 'pressHigh' + a, bulge, tyres(a, 'PressureSetting'), -1));
    if (bulge < -3) list.push(make(`press${a}+`, 'pressLow' + a, -bulge, tyres(a, 'PressureSetting'), 1));
  }
  for (const [a, spread] of [['F', sum.spreadF], ['R', sum.spreadR]] as const) {
    if (camber && spread < 4) list.push(make(`camber${a}+`, 'camberMore' + a, spread, tyres(a, 'CamberSetting'), camber));
    if (camber && spread > 14) list.push(make(`camber${a}-`, 'camberLess' + a, spread, tyres(a, 'CamberSetting'), -camber));
  }
  if (!feeling || feeling === 'ok') balance();
  // nichts Auffälliges: ausprobieren, ob weniger Luftwiderstand hilft
  list.push(make('wingTry-', 'drag', 0, ['REARWING.RWSetting'], -1));
  return list.find((c) => c) ?? null;
}

// ---- Lernschleife
export const NEED_LAPS = 4;
export interface Step { id: string; delta: number; kept: boolean }
export interface Project {
  id: string; name: string; base: string; folder: string; out: string; purpose: 'race' | 'quali'; weather: 'dry' | 'wet';
  track: string; className: string;
  /** Auto laut Setup-Datei und so, wie das Spiel es nennt */
  car?: string; gameCar?: string;
  /** Session, in der das bestätigte Setup gefahren wird */
  session?: string;
  /** measure = Ausgangswerte fahren · ready = neue Datei laden · testing = Änderung fahren · done = nichts mehr offen · locked = eingefroren */
  status: 'measure' | 'ready' | 'testing' | 'done' | 'locked';
  offsets: Record<string, number>; change: Change | null; baseLaps: LapStats[]; testLaps: LapStats[];
  blocked: string[]; history: Step[]; feeling?: Feeling; note: '' | 'conditions';
  wishes?: import('./setupWishes').Wish[];
  /** wann die Datei zuletzt geändert wurde und was sich dabei geändert hat */
  log?: { at: string; why: string; value: number; changes: string[] }[];
}
export const weatherOf = (l: { wet: number }) => (l.wet > 0.15 ? 'wet' as const : 'dry' as const);

/** Alle Änderungen, die in der Datei stehen sollen: bewährte plus die gerade getestete. */
export const offsetsFor = (p: Project) => {
  const out = { ...p.offsets };
  for (const w of p.wishes ?? []) for (const [k, v] of Object.entries(w.keys)) out[k] = (out[k] ?? 0) + v;
  if (p.change && p.status !== 'locked') for (const [k, v] of Object.entries(p.change.keys)) out[k] = (out[k] ?? 0) + v;
  return out;
};

/** Eine gefahrene Runde verbuchen. Gibt true zurück, wenn eine neue Setup-Datei geschrieben werden muss. */
export function learn(p: Project, lap: LapStats, params: Record<string, Param>): boolean {
  if (p.status !== 'measure' && p.status !== 'testing') return false;
  if (weatherOf(lap) !== p.weather) return false;
  let reverted = false;
  const list = p.status === 'measure' ? p.baseLaps : p.testLaps;
  list.push(lap);
  if (list.length > 20) list.shift();
  if (cleanLaps(list).length < NEED_LAPS) return false;
  if (p.status === 'testing' && p.change) {
    const a = summary(cleanLaps(p.baseLaps)), b = summary(cleanLaps(p.testLaps));
    // anderes Gewicht oder andere Strecke: der Vergleich wäre nichts wert
    if (Math.abs(a.fuel - b.fuel) > 15 || Math.abs(a.trackC - b.trackC) > 6) { p.note = 'conditions'; p.baseLaps = p.testLaps; p.testLaps = []; p.change = null; p.status = 'ready'; return true; }
    p.note = '';
    const delta = b.time - a.time;
    const kept = delta < -0.1 || (delta <= 0.1 && better(p.change.id, a, b));
    p.history.push({ id: p.change.id, delta: Math.round(delta * 1000) / 1000, kept });
    if (kept) {
      for (const [k, v] of Object.entries(p.change.keys)) p.offsets[k] = (p.offsets[k] ?? 0) + v;
      p.baseLaps = p.testLaps;
    } else { p.blocked.push(p.change.id); reverted = true; }
  }
  next(p, params, reverted);
  return (p.status as Project['status']) === 'ready';
}

/** bei gleicher Rundenzeit: hat sich der Wert, um den es ging, gebessert? */
function better(id: string, a: Summary, b: Summary): boolean {
  if (id.startsWith('press')) return Math.abs(id[5] === 'F' ? b.bulgeF : b.bulgeR) < Math.abs(id[5] === 'F' ? a.bulgeF : a.bulgeR) - 0.5;
  if (id.startsWith('camber')) { const f = id[6] === 'F', off = (v: number) => Math.abs(v - 9); return off(f ? b.spreadF : b.spreadR) < off(f ? a.spreadF : a.spreadR) - 0.5; }
  if (id === 'rearBar-' || id === 'wing+' || id === 'frontBar+') return b.counter < a.counter - 0.02;
  return false;
}

export function next(p: Project, params: Record<string, Param>, reverted = false) {
  p.testLaps = [];
  p.change = propose(summary(cleanLaps(p.baseLaps)), params, offsetsFor({ ...p, change: null }), p.blocked, p.feeling);
  p.feeling = undefined;
  p.status = p.change ? 'ready' : 'measure';
  // gerade nichts zu tun: es wird weiter beobachtet, bis der Fahrer stoppt
  if (!p.change) { p.blocked = []; p.baseLaps = []; if (reverted) p.status = 'ready'; }
}
