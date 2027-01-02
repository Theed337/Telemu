/** Wünsche des Fahrers („was stört dich?“) → kleine, nachvollziehbare Änderungen. Richtungen nach dem offiziellen
 *  „LMP3 Quick Setup Guide“ (lemansultimate.com: Stabis, Federn, Dämpfer, Differenzial-Vorspannung, Reifenfenster), dem
 *  Coach-Dave-Guide (Bremsbalance) und den Videos von NeotraceMK2 (Fahrhöhe, Flügel) und HDeeRacing (TC). Keine Idealwerte.
 *  ABS-Stufen bewusst nicht: laut offiziellem Guide sind sie keine Skala von wenig nach viel. */
import type { LapStats, Param, Summary } from './setupCoach';
import { cleanLaps, summary } from './setupCoach';

export const WISH_GROUPS = [
  ['style', ['styleSafe', 'styleFast']],
  ['corner', ['pushEntry', 'pushExit', 'pushFast', 'looseFast']],
  ['ground', ['kerbs', 'curbs', 'traction', 'rain']],
  ['pedal', ['tcStart', 'looseExit', 'looseBrake', 'lockFront']],
  ['track', ['topSpeed']],
] as const;
export type WishId = (typeof WISH_GROUPS)[number][1][number];
/** eingetragener Wunsch mit genau dem, was er verschoben hat (damit er sich zurücknehmen lässt) */
export interface Wish { id: WishId; keys: Record<string, number> }

export const WISH_LIMIT = 5;
const TC = 'CONTROLS.TractionControlMapSetting', SLIP = 'CONTROLS.TCSlipAngleMapSetting', BIAS = 'CONTROLS.RearBrakeSetting';
const FRONT_BAR = 'SUSPENSION.FrontAntiSwaySetting', REAR_BAR = 'SUSPENSION.RearAntiSwaySetting', WING = 'REARWING.RWSetting';
const WHEELS = ['FRONTLEFT', 'FRONTRIGHT', 'REARLEFT', 'REARRIGHT'];
const HEIGHT = WHEELS.map((w) => `${w}.RideHeightSetting`);
const FAST_BUMP = WHEELS.map((w) => `${w}.FastBumpSetting`);
const REAR_SPRING = ['REARLEFT.SpringSetting', 'REARRIGHT.SpringSetting'];
const PRELOAD = 'DRIVELINE.DiffPreloadSetting';

export interface WishContext {
  /** Setup-Werte der Vorlage */
  params: Record<string, Param>;
  /** was schon verschoben ist */
  offsets: Record<string, number>;
  gt3: boolean;
  /** +1: höhere Stufe = mehr Bremsanteil vorn, -1: weniger, 0: aus den vorhandenen Dateien nicht ablesbar */
  biasDir: -1 | 0 | 1;
}

/** Bei TC ist die Stufe zugleich die Anzeige; nur dann darf gerechnet werden. */
const plainStep = (p: Param | undefined) => !!p && p.note.trim() === String(p.index);

export function wishKeys(id: WishId, c: WishContext): Record<string, number> {
  const out: Record<string, number> = {};
  const now = (k: string) => c.params[k].index + (c.offsets[k] ?? 0);
  const add = (k: string, by: number, max = Infinity) => {
    if (!c.params[k] || !by) return;
    const next = now(k) + by, total = (c.offsets[k] ?? 0) + by;
    // die TC-Startwerte dürfen weiter springen, alles andere nur wenige Stufen weit
    if (next < 0 || next > max || (id !== 'tcStart' && Math.abs(total) > WISH_LIMIT)) return;
    out[k] = by;
  };
  const tc = (by: number) => { if (plainStep(c.params[TC])) add(TC, by, 11); };
  if (id === 'styleSafe') { add(REAR_BAR, -1); add(WING, 1); }
  else if (id === 'styleFast') { add(REAR_BAR, 1); add(WING, -1); }
  else if (id === 'pushEntry') { add(FRONT_BAR, -1); add(PRELOAD, -1); }
  else if (id === 'traction') { add(REAR_BAR, -1); if (REAR_SPRING.every((k) => c.params[k])) REAR_SPRING.forEach((k) => add(k, -1)); }
  else if (id === 'curbs') { if (FAST_BUMP.every((k) => c.params[k])) FAST_BUMP.forEach((k) => add(k, -2)); }
  else if (id === 'rain') { tc(2); add(WING, 1); add(FRONT_BAR, -1); add(REAR_BAR, -1); }
  else if (id === 'pushExit') add(REAR_BAR, 1);
  else if (id === 'pushFast' || id === 'topSpeed') add(WING, -1);
  else if (id === 'looseFast') add(WING, 1);
  else if (id === 'looseExit') { tc(1); add(REAR_BAR, -1); }
  else if (id === 'looseBrake') add(BIAS, c.biasDir);
  else if (id === 'lockFront') add(BIAS, -c.biasDir);
  else if (id === 'kerbs') { if (HEIGHT.every((k) => c.params[k])) HEIGHT.forEach((k) => add(k, 2)); }
  else if (id === 'tcStart' && c.gt3) {
    // Methode aus dem Video: TC auf die Hälfte (aufgerundet), TC Cut lassen, TC Slip ganz hoch
    if (plainStep(c.params[TC])) add(TC, Math.ceil(c.params[TC].index / 2) - now(TC), 11);
    if (plainStep(c.params[SLIP])) add(SLIP, 11 - now(SLIP), 11);
  }
  return out;
}

/** Richtung der Bremsbalance aus zwei Dateien desselben Autos mit verschiedenen Stufen; geraten wird nicht. */
export function biasDirection(all: Record<string, Param>[]): -1 | 0 | 1 {
  const seen = all.map((p) => p[BIAS]).filter(Boolean).map((p) => [p.index, parseFloat(p.note)]).filter(([, v]) => Number.isFinite(v));
  for (const [i, v] of seen) if (i !== seen[0][0] && v !== seen[0][1]) return Math.sign((v - seen[0][1]) / (i - seen[0][0])) as -1 | 1;
  return 0;
}

/** Vorschläge aus den eigenen Runden: was die Daten nahelegen, entscheiden muss der Fahrer. */
export function tips(laps: LapStats[]): { id: WishId | 'tyreHot' | 'tyreCold'; value: number }[] {
  const ok = cleanLaps(laps);
  if (ok.length < 2) return [];
  const share = (k: 'tc' | 'abs') => ok.reduce((s, l) => s + (l[k] ?? 0), 0) / ok.length;
  const sum: Summary = summary(ok), out: { id: WishId | 'tyreHot' | 'tyreCold'; value: number }[] = [];
  // Reifenfenster: laut Guide 85–95 °C; gemeldet wird erst deutlich daneben, und nur im Trockenen
  const temp = ok.reduce((s, l) => s + l.temps.flat().reduce((a, b) => a + b, 0) / 12, 0) / ok.length;
  if (ok.every((l) => l.wet <= 0.15)) { if (temp > 102) out.push({ id: 'tyreHot', value: Math.round(temp) }); else if (temp < 72) out.push({ id: 'tyreCold', value: Math.round(temp) }); }
  if (sum.counter > 0.12) out.push({ id: 'looseExit', value: Math.round(sum.counter * 100) });
  else if (share('tc') > 0.3) out.push({ id: 'tcStart', value: Math.round(share('tc') * 100) });
  if (share('abs') > 0.5) out.push({ id: 'lockFront', value: Math.round(share('abs') * 100) });
  if (sum.frontRear > 8) out.push({ id: 'pushEntry', value: Math.round(sum.frontRear) });
  return out;
}
